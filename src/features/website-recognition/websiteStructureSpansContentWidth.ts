import type { WebsiteNodeObservation, WebsiteObservedNode } from '@ankhorage/contracts/website';

const FILL_TOLERANCE_PX = 1;

/*** Proves that every in-flow child of a flex container of the given direction spans its full content width in every paired observation. */
export function websiteStructureSpansContentWidth(
  node: WebsiteObservedNode,
  descendants: readonly WebsiteObservedNode[],
  direction: 'column' | 'row',
): boolean {
  const children = descendants.filter((child) => child.parentSourceRef === node.sourceRef);
  return (
    node.observations.length > 0 &&
    node.observations.every((observation) => spansObservation(observation, children, direction))
  );
}

/*** Requires a measurable parent observation whose paired children are all comparable and full width; anything missing, unpaired or contradictory is no proof. */
function spansObservation(
  observation: WebsiteNodeObservation,
  children: readonly WebsiteObservedNode[],
  direction: 'column' | 'row',
): boolean {
  const contentWidth = measuredContentWidth(observation, direction);
  if (contentWidth === null) return false;
  const widths = children.map((child) => flowWidth(child, observation));
  const inFlow = widths.filter((width) => width !== 'out-of-flow');
  return (
    inFlow.length > 0 &&
    inFlow.every((width) => width !== null && Math.abs(width - contentWidth) <= FILL_TOLERANCE_PX)
  );
}

/*** Returns the width of a child's observation from the same viewport and state, `out-of-flow` when it takes no part in layout, or null when it cannot be compared. */
function flowWidth(
  child: WebsiteObservedNode,
  parent: WebsiteNodeObservation,
): 'out-of-flow' | null | number {
  const observation = child.observations.find(
    (item) => item.viewportId === parent.viewportId && item.stateId === parent.stateId,
  );
  if (observation === undefined) return null;
  if (observation.availability.status !== 'available') return null;
  const { css, rect } = observation;
  if (css === null || rect === null) return null;
  if (css.position === 'absolute' || css.position === 'fixed' || css.display === 'none') {
    return 'out-of-flow';
  }
  return rect.width > 0 ? rect.width : null;
}

/*** Derives the content-box width from the measured border box and its px padding and border, only for a flex container of the given direction. */
function measuredContentWidth(
  observation: WebsiteNodeObservation,
  direction: 'column' | 'row',
): null | number {
  if (observation.availability.status !== 'available') return null;
  const { css, rect } = observation;
  if (css === null || rect === null || !css.display.includes('flex')) return null;
  if (css.flexDirection !== direction) return null;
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
