import type { SerializableValue } from '@ankhorage/contracts';
import type { WebsiteComputedCss, WebsiteObservedNode } from '@ankhorage/contracts/website';

import { websiteStructureGapProps } from './websiteStructureGapProps.js';
import { websiteStructureSpansContentWidth } from './websiteStructureSpansContentWidth.js';

const ALIGN_ITEMS = new Map([
  ['baseline', 'baseline'],
  ['center', 'center'],
  ['end', 'flex-end'],
  ['flex-end', 'flex-end'],
  ['flex-start', 'flex-start'],
  ['start', 'flex-start'],
  ['stretch', 'stretch'],
]);
const JUSTIFY_CONTENT = new Map([
  ['center', 'center'],
  ['end', 'flex-end'],
  ['flex-end', 'flex-end'],
  ['flex-start', 'flex-start'],
  ['space-around', 'space-around'],
  ['space-between', 'space-between'],
  ['space-evenly', 'space-evenly'],
  ['start', 'flex-start'],
]);
const GRID_TRACK = /^\d+(?:\.\d+)?px$/u;
const ZERO_BASIS = /^0(?:px|%)?$/u;

/*** Projects directly compatible measured layout evidence without translating it into design tokens. */
export function websiteStructureLayoutProps(
  node: WebsiteObservedNode,
  descendants: readonly WebsiteObservedNode[] = [],
  parent: null | WebsiteObservedNode = null,
): Readonly<Record<string, SerializableValue>> {
  const observation = node.observations.find(
    (item) => item.availability.status === 'available' && item.css !== null && item.rect !== null,
  );
  if (observation === undefined || observation.css === null || observation.rect === null) return {};
  const { css, rect } = observation;
  return {
    ...boxProps(css, hasMeasuredMedia(node) ? rect : null),
    ...flexProps(css, () => websiteStructureSpansContentWidth(node, descendants, 'column')),
    ...flexItemProps(css),
    ...surfaceProps(css, parentObservation(parent, observation)),
  };
}

/*** Recognizes replaced media, whose measured box is its rendered size rather than a flow-layout result. */
function hasMeasuredMedia(node: WebsiteObservedNode): boolean {
  return node.media.some((media) => media.kind === 'image' || media.kind === 'video');
}

/*** Maps uniform spacing and, only when supplied for replaced media, its measured dimensions. */
function boxProps(
  css: WebsiteComputedCss,
  rect: null | { readonly height: number; readonly width: number },
): Readonly<Record<string, SerializableValue>> {
  const padding = uniformEdge(css.padding);
  const margin = uniformEdge(css.margin);
  return {
    ...(padding === null ? {} : { p: padding }),
    ...(margin === null ? {} : { m: margin }),
    ...(rect !== null && rect.width > 0 ? { width: rect.width } : {}),
    ...(rect !== null && rect.height > 0 ? { height: rect.height } : {}),
  };
}

/*** Maps alignment, axis-specific gaps, wrapping and grid columns of genuine flex and grid containers; a cross-axis alignment that every child's full width makes inert is not projected. */
function flexProps(
  css: WebsiteComputedCss,
  fillsCrossAxis: () => boolean,
): Readonly<Record<string, SerializableValue>> {
  // Computed flex-direction is `row` (the CSS initial value) on every non-flex box, so it is
  // evidence only when the node is itself a flex container.
  const isFlex = css.display === 'flex' || css.display === 'inline-flex';
  const isGrid = css.display === 'grid' || css.display === 'inline-grid';
  if (!isFlex && !isGrid) return {};
  // A column whose children all span its full width gains nothing from cross-axis alignment, but a
  // projected `center` would shrink those children to their content in any renderer without that fill.
  const align =
    isFlex && css.flexDirection === 'column' && fillsCrossAxis()
      ? undefined
      : ALIGN_ITEMS.get(css.alignItems);
  const justify = JUSTIFY_CONTENT.get(css.justifyContent);
  return {
    ...websiteStructureGapProps(css.gap, isFlex ? 'flex' : 'grid'),
    ...(align === undefined ? {} : { align }),
    ...(justify === undefined ? {} : { justify }),
    ...(isFlex ? flexContainerProps(css) : gridContainerProps(css)),
  };
}

/*** Maps the direction and wrapping that only flex containers define. */
function flexContainerProps(css: WebsiteComputedCss): Readonly<Record<string, SerializableValue>> {
  return {
    ...(css.flexDirection === 'row' || css.flexDirection === 'column'
      ? { direction: css.flexDirection }
      : {}),
    // `wrap-reverse` reverses the cross axis and has no canonical representation.
    ...(css.flexWrap === 'wrap' || css.flexWrap === 'nowrap' ? { wrap: css.flexWrap } : {}),
  };
}

/*** Counts the explicit column tracks the browser resolved for a grid container. */
function gridContainerProps(css: WebsiteComputedCss): Readonly<Record<string, SerializableValue>> {
  const tracks = css.gridTemplateColumns.trim().split(/\s+/u);
  return tracks.length > 0 && tracks.every((track) => GRID_TRACK.test(track))
    ? { cols: tracks.length }
    : {};
}

/*** Maps the flex-item share that `flex: <n>` represents exactly: grow n, shrink 1, zero basis. */
function flexItemProps(css: WebsiteComputedCss): Readonly<Record<string, SerializableValue>> {
  const grow = Number(css.flexGrow);
  return Number.isFinite(grow) &&
    grow > 0 &&
    Number(css.flexShrink) === 1 &&
    ZERO_BASIS.test(css.flexBasis)
    ? { flex: grow }
    : {};
}

/*** Retains measured surface literals only where the ZORA schema accepts the raw value. */
function surfaceProps(
  css: WebsiteComputedCss,
  parent: null | WebsiteComputedCss,
): Readonly<Record<string, SerializableValue>> {
  const borderWidth = cssPixelNumber(css.borderWidth);
  return {
    ...(ownsBackground(css.backgroundColor, parent) ? { bg: css.backgroundColor } : {}),
    ...(borderWidth === null || isTransparent(css.borderColor)
      ? {}
      : { borderColor: css.borderColor, borderWidth }),
  };
}

/*** Finds the parent observation from the same viewport and state as the retained source evidence. */
function parentObservation(
  parent: null | WebsiteObservedNode,
  observation: WebsiteObservedNode['observations'][number],
): null | WebsiteComputedCss {
  return (
    parent?.observations.find(
      (candidate) =>
        candidate.viewportId === observation.viewportId &&
        candidate.stateId === observation.stateId &&
        candidate.availability.status === 'available',
    )?.css ?? null
  );
}

/*** Retains a background only when it is visible and differs from the matching inherited surface. */
function ownsBackground(background: string, parent: null | WebsiteComputedCss): boolean {
  return !isTransparent(background) && background !== parent?.backgroundColor;
}

/*** Retains a CSS edge value only when every observed side is identical. */
function uniformEdge(edges: WebsiteComputedCss['padding']): null | string {
  const values = [edges.top, edges.right, edges.bottom, edges.left];
  return values.every((value) => value === values[0]) ? (values[0] ?? null) : null;
}

/*** Parses a measured pixel border only when the browser supplied one exact numeric value. */
function cssPixelNumber(value: string): null | number {
  const match = /^(\d+(?:\.\d+)?)px$/u.exec(value);
  return match === null ? null : Number(match[1]);
}

/*** Recognizes the browser's transparent color literals without tokenizing colors. */
function isTransparent(value: string): boolean {
  return value === 'transparent' || /^rgba\([^)]*,\s*0\s*\)$/u.test(value);
}
