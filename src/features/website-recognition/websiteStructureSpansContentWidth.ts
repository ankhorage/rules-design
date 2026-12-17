import type { WebsiteNodeObservation, WebsiteObservedNode } from '@ankhorage/contracts/website';

const FILL_TOLERANCE_PX = 1;

/*** Proves that every measured in-flow direct child of a flex container spans its full content width. */
export function websiteStructureSpansContentWidth(
  node: WebsiteObservedNode,
  descendants: readonly WebsiteObservedNode[],
): boolean {
  const children = descendants.filter((child) => child.parentSourceRef === node.sourceRef);
  const comparisons = node.observations.flatMap((observation) => {
    const contentWidth = measuredContentWidth(observation);
    return contentWidth === null
      ? []
      : children.flatMap((child) => childComparison(child, observation.viewportId, contentWidth));
  });
  return (
    comparisons.length > 0 &&
    comparisons.every((difference) => Math.abs(difference) <= FILL_TOLERANCE_PX)
  );
}

/*** Returns the difference between a flow child's width and the parent's content width, when comparable. */
function childComparison(
  child: WebsiteObservedNode,
  viewportId: string,
  contentWidth: number,
): readonly number[] {
  const observation = child.observations.find(
    (item) =>
      item.viewportId === viewportId &&
      item.availability.status === 'available' &&
      item.rect !== null &&
      item.css !== null,
  );
  if (observation?.rect == null || observation.css === null) return [];
  const outOfFlow = observation.css.position === 'absolute' || observation.css.position === 'fixed';
  return outOfFlow || observation.rect.width <= 0 ? [] : [observation.rect.width - contentWidth];
}

/*** Derives the content-box width from the measured border box and its px padding and border. */
function measuredContentWidth(observation: WebsiteNodeObservation): null | number {
  if (observation.availability.status !== 'available') return null;
  const { css, rect } = observation;
  if (css === null || rect === null || !css.display.includes('flex')) return null;
  const left = pixels(css.padding.left);
  const right = pixels(css.padding.right);
  const border = css.borderWidth === '' ? 0 : pixels(css.borderWidth);
  return left === null || right === null || border === null
    ? null
    : rect.width - left - right - border * 2;
}

/*** Parses an exact computed pixel length. */
function pixels(value: string): null | number {
  const match = /^(\d+(?:\.\d+)?)px$/u.exec(value);
  return match === null ? null : Number(match[1]);
}
