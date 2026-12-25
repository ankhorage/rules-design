import type { SerializableValue } from '@ankhorage/contracts';
import type {
  WebsiteAuthoredStyle,
  WebsiteAuthoredValue,
  WebsiteComputedCss,
  WebsiteNodeObservation,
  WebsiteObservedNode,
} from '@ankhorage/contracts/website';

import { websiteAuthoredLiteral } from './websiteAuthoredLiteral.js';
import { websiteContainerKind } from './websiteContainerKind.js';
import type { SurfaceBreakpoint } from './websiteResponsiveCondition.js';
import { websiteStructureAuthoredMargin } from './websiteStructureAuthoredMargin.js';
import { websiteStructureAuthoredProps } from './websiteStructureAuthoredProps.js';
import { websiteStructureColorObservations } from './websiteStructureColorObservations.js';
import { websiteStructureResponsiveProps } from './websiteStructureResponsiveProps.js';
import { websiteStructureSchemeBoundColor } from './websiteStructureSchemeBoundColor.js';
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
const COMPUTED_CSS_BASES = new Map<string, (css: WebsiteComputedCss) => unknown>([
  ['align', (css) => [websiteContainerKind(css), css.alignItems]],
  ['borderWidth', (css) => css.borderWidth],
  ['columnGap', (css) => css.gap],
  ['cols', (css) => css.gridTemplateColumns],
  ['direction', (css) => [websiteContainerKind(css), css.flexDirection]],
  ['gap', (css) => css.gap],
  ['justify', (css) => [websiteContainerKind(css), css.justifyContent]],
  ['m', (css) => css.margin],
  ['p', (css) => css.padding],
  ['padding', (css) => css.padding],
  ['radius', (css) => css.borderRadius],
  ['rowGap', (css) => css.gap],
  ['wrap', (css) => [websiteContainerKind(css), css.flexWrap]],
]);

/*** Projects directly compatible measured layout evidence without translating it into design tokens.
 *
 * Width bounds, flex share and gaps are authored evidence of every observed viewport of the primary
 * state, placed on the Surface breakpoint of that viewport's width. Colors have no per-viewport or
 * per-scheme form: `bg` and `borderColor` are projected only when every viewport and color scheme of
 * that state proves the same one.
 */
export function websiteStructureLayoutProps(
  node: WebsiteObservedNode,
  descendants: readonly WebsiteObservedNode[] = [],
  breakpoints: ReadonlyMap<string, SurfaceBreakpoint> = new Map(),
): Readonly<Record<string, SerializableValue>> {
  const observation = node.observations.find(
    (item) => item.availability.status === 'available' && item.css !== null && item.rect !== null,
  );
  if (observation === undefined || observation.css === null || observation.rect === null) return {};
  const { authored, css, rect } = observation;
  const colorObservations = websiteStructureColorObservations(node, observation);
  const authoredProps = stableAuthoredProps(authored, colorObservations);
  const measuredRect = hasMeasuredMedia(node) ? rect : null;
  const proportion = intrinsicProportion(authored, css, measuredRect);
  const responsiveObservations = node.observations.flatMap((item) =>
    item.availability.status === 'available' &&
    item.css !== null &&
    item.rect !== null &&
    item.stateId === observation.stateId
      ? [
          {
            authored: item.authored,
            breakpoint: breakpoints.get(item.viewportId) ?? null,
            css: item.css,
            rect: item.rect,
          },
        ]
      : [],
  );
  const responsiveProps = websiteStructureResponsiveProps(responsiveObservations);
  // An authored or intrinsic proportion determines the height that the measured box would freeze.
  const keepsMeasuredHeight = !Object.hasOwn(authoredProps, 'aspectRatio') && proportion === null;
  const computedProps: Record<string, SerializableValue> = stableComputedProps(
    {
      ...boxProps(css, measuredRect, keepsMeasuredHeight),
      ...flexProps(css, () => websiteStructureSpansContentWidth(node, descendants, 'column')),
      ...surfaceProps(css),
    },
    responsiveObservations,
    colorObservations,
  );
  if (declaresOtherMargin(css, responsiveObservations)) delete computedProps.m;
  return {
    ...computedProps,
    ...(Object.hasOwn(authoredProps, 'aspectRatio') || proportion === null
      ? {}
      : { aspectRatio: proportion }),
    ...authoredProps,
    ...responsiveProps,
  };
}

/*** Detects authored placement, such as `auto`, that an inline computed margin would override. */
function declaresOtherMargin(
  css: WebsiteComputedCss,
  observations: readonly { readonly authored: undefined | WebsiteAuthoredStyle }[],
): boolean {
  const computed = new Map(Object.entries(css.margin));
  return observations.some(({ authored }) =>
    Object.entries(websiteStructureAuthoredMargin(authored)).some(
      ([side, value]) => computed.get(side) !== value,
    ),
  );
}

/*** Keeps an authored background only when every comparable viewport proves that exact color. */
function stableAuthoredProps(
  authored: undefined | WebsiteAuthoredStyle,
  observations: readonly WebsiteNodeObservation[],
): Readonly<Record<string, SerializableValue>> {
  const props = websiteStructureAuthoredProps(authored);
  const { bg, ...rest } = props;
  return observations.every((item) => websiteStructureAuthoredProps(item.authored).bg === bg)
    ? props
    : rest;
}

/*** Drops a first-capture computed value when the same source state changes between captured viewports.
 *
 * A responsive authored projection may replace such a value. When it cannot, retaining the first
 * measured value would turn a responsive source rule into an invented scalar.
 */
function stableComputedProps(
  props: Readonly<Record<string, SerializableValue>>,
  observations: readonly {
    readonly authored: undefined | WebsiteAuthoredStyle;
    readonly breakpoint: null | SurfaceBreakpoint;
    readonly css: WebsiteComputedCss;
    readonly rect: { readonly height: number; readonly width: number };
  }[],
  colorObservations: readonly WebsiteNodeObservation[],
): Readonly<Record<string, SerializableValue>> {
  return Object.fromEntries(
    Object.entries(props).filter(([name]) =>
      name === 'borderColor'
        ? sharesBorderColor(colorObservations)
        : hasStableComputedValue(name, observations),
    ),
  );
}

/*** Checks that no comparable viewport paints the border differently or binds it to a scheme. */
function sharesBorderColor(observations: readonly WebsiteNodeObservation[]): boolean {
  return (
    new Set(observations.map((item) => item.css?.borderColor)).size < 2 &&
    !websiteStructureSchemeBoundColor(observations, ({ divider }) => [
      divider.color,
      ...Object.values(divider.sides ?? {}).map((side) => side.color),
    ])
  );
}

/*** Checks whether every captured viewport reports the same CSS basis for one computed projection. */
function hasStableComputedValue(
  name: string,
  observations: readonly {
    readonly authored: undefined | WebsiteAuthoredStyle;
    readonly breakpoint: null | SurfaceBreakpoint;
    readonly css: WebsiteComputedCss;
    readonly rect: { readonly height: number; readonly width: number };
  }[],
): boolean {
  const values = observations.map(({ css, rect }) => computedBasis(name, css, rect));
  const [first] = values;
  return (
    first === undefined || values.every((value) => JSON.stringify(value) === JSON.stringify(first))
  );
}

/*** Selects the captured CSS field that owns each scalar layout projection. */
function computedBasis(
  name: string,
  css: WebsiteComputedCss,
  rect: { readonly height: number; readonly width: number },
): unknown {
  if (name === 'width') return rect.width;
  if (name === 'height') return rect.height;
  return COMPUTED_CSS_BASES.get(name)?.(css);
}

/*** Recognizes replaced media, whose measured box is its rendered size rather than a flow-layout result. */
function hasMeasuredMedia(node: WebsiteObservedNode): boolean {
  return node.media.some((media) => media.kind === 'image' || media.kind === 'video');
}

/*** Reads the proportion a replaced box keeps when its height is authored as `auto` and no aspect ratio overrides it.
 *
 * CSS defines that box's height as its width divided by the intrinsic ratio, so the measured
 * width-to-height quotient is the intrinsic proportion. It is only evidence while the box was not
 * constrained otherwise: an authored pixel width must match the measured width, and a cross-axis
 * stretch would size the height independently of the width.
 */
function intrinsicProportion(
  authored: undefined | WebsiteAuthoredStyle,
  css: WebsiteComputedCss,
  rect: null | { readonly height: number; readonly width: number },
): null | number {
  const { aspectRatio, height, width } = authored?.layout ?? {};
  const isAutoHeight = websiteAuthoredLiteral(height) === 'auto';
  if (!isAutoHeight || aspectRatio?.status !== 'unknown' || rect === null || rect.height <= 0)
    return null;
  const authoredPixels = width === undefined ? null : pixelsOf(width);
  const isConsistent =
    css.alignSelf !== 'stretch' &&
    (authoredPixels === null || Math.abs(authoredPixels - rect.width) < 0.5);
  return isConsistent ? rect.width / rect.height : null;
}

/*** Reads an unconditional authored pixel length. */
function pixelsOf(value: WebsiteAuthoredValue): null | number {
  const match = /^(\d+(?:\.\d+)?)px$/u.exec(websiteAuthoredLiteral(value) ?? '');
  return match?.[1] === undefined ? null : Number(match[1]);
}

/*** Maps uniform spacing and, only when supplied for replaced media, its measured dimensions. */
function boxProps(
  css: WebsiteComputedCss,
  rect: null | { readonly height: number; readonly width: number },
  keepMeasuredHeight: boolean,
): Readonly<Record<string, SerializableValue>> {
  const padding = uniformEdge(css.padding);
  const margin = uniformEdge(css.margin);
  return {
    ...(padding === null ? {} : { p: padding }),
    ...(padding === null ? {} : { padding }),
    ...(margin === null ? {} : { m: margin }),
    ...(isZeroLength(css.borderRadius) ? {} : { radius: css.borderRadius }),
    ...(rect !== null && rect.width > 0 ? { width: rect.width } : {}),
    ...(keepMeasuredHeight && rect !== null && rect.height > 0 ? { height: rect.height } : {}),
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

/*** Retains measured border literals only where the ZORA schema accepts the raw value; backgrounds come from authored origin only. */
function surfaceProps(css: WebsiteComputedCss): Readonly<Record<string, SerializableValue>> {
  const borderWidth = cssPixelNumber(css.borderWidth);
  return {
    ...(borderWidth === null || isTransparent(css.borderColor)
      ? {}
      : { borderColor: css.borderColor, borderWidth }),
  };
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

/*** Omits the browser's initial corner radius because it carries no source design distinction. */
function isZeroLength(value: string): boolean {
  return value === '' || value === '0' || value === '0px';
}
