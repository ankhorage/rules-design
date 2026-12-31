import type { WebsiteViewport } from '@ankhorage/contracts/website';

/** Inclusive CSS pixel width interval in which an authored declaration applies. */
export interface WidthRange {
  readonly max: number;
  readonly min: number;
}

// Surface breakpoints are all min-width: base 0, sm 480, md 768, lg 1024, xl 1280.
const STARTS = [
  ['base', 0],
  ['sm', 480],
  ['md', 768],
  ['lg', 1024],
  ['xl', 1280],
] as const;

export type SurfaceBreakpoint = (typeof STARTS)[number][0];

/** The first and last whole pixel width of one Surface breakpoint. */
interface BreakpointSpan extends WidthRange {
  readonly name: SurfaceBreakpoint;
}

const SPANS: readonly BreakpointSpan[] = STARTS.map(([name, min], index) => ({
  max: (STARTS.at(index + 1)?.[1] ?? Number.POSITIVE_INFINITY) - 1,
  min,
  name,
}));
const LG_START = 1024;

/** The canonical Surface breakpoints in ascending order. */
export const SURFACE_BREAKPOINTS = STARTS.map(([name]) => name);

const UNCONDITIONAL: WidthRange = { max: Number.POSITIVE_INFINITY, min: 0 };
const WIDTH_FEATURE = /^\(\s*(min|max)-width\s*:\s*(\d+(?:\.\d+)?)px\s*\)$/iu;
// Elementor splits at `max-width: 1024px` / `min-width: 1025px`, one pixel from Surface `lg`.
const ELEMENTOR_MAX = 1024;
const ELEMENTOR_MIN = 1025;

/*** Indexes the observed viewports by the Surface breakpoint their width falls into. */
export function websiteViewportBreakpoints(
  viewports: readonly WebsiteViewport[],
): ReadonlyMap<string, SurfaceBreakpoint> {
  return new Map(
    viewports.flatMap((viewport) => {
      const span = SPANS.findLast((item) => viewport.width >= item.min);
      return span === undefined ? [] : [[viewport.id, span.name] as const];
    }),
  );
}

/*** Parses an authored condition into the width range it states, or null when Surface cannot express it.
 *
 * Only `@media` conditions made of pixel `min-width` and `max-width` features, optionally preceded by
 * the `screen` or `all` media type (with the standard `only` modifier), are representable. The documented Elementor 1025px/1024px split is
 * aligned to Surface `lg`; every other condition, such as container queries, `@supports`, other media
 * features or non-pixel units, stays unrepresentable instead of being reinterpreted.
 */
export function parseWidthCondition(condition: null | string): null | WidthRange {
  if (condition === null) return UNCONDITIONAL;
  const rules = condition
    .split(/(?=@)/u)
    .map((rule) => rule.trim())
    .filter((rule) => rule !== '');
  const ranges = rules.map(parseMediaRule);
  return rules.length === 0 ? null : mergeRanges(ranges);
}

/*** Intersects every parsed range; one unrepresentable range makes the whole condition unknown. */
function mergeRanges(ranges: readonly (null | WidthRange)[]): null | WidthRange {
  return ranges.some((range) => range === null)
    ? null
    : ranges.reduce<WidthRange>(
        (merged, range) => (range === null ? merged : intersectRanges(merged, range)),
        UNCONDITIONAL,
      );
}

/*** Intersects two width ranges. */
export function intersectRanges(left: WidthRange, right: WidthRange): WidthRange {
  return { max: Math.min(left.max, right.max), min: Math.max(left.min, right.min) };
}

/*** Parses one `@media` rule whose features are all pixel width bounds. */
function parseMediaRule(rule: string): null | WidthRange {
  const text = /^@media\s+(.+)$/iu.exec(rule)?.[1];
  if (text === undefined) return null;
  const bounds = text
    .split(/\s+and\s+/iu)
    .map((part) => part.trim())
    .filter((part) => !/^(?:only\s+)?(?:all|screen)$/iu.test(part))
    .map((feature) => WIDTH_FEATURE.exec(feature));
  const ranges = bounds.map((bound) => (bound === null ? null : boundRange(bound)));
  return mergeRanges(ranges);
}

/*** Reads one `min-width` or `max-width` feature as a range, aligning the Elementor split to Surface `lg`. */
function boundRange(bound: RegExpExecArray): WidthRange {
  const value = Number(bound[2]);
  return bound[1].toLowerCase() === 'min'
    ? { ...UNCONDITIONAL, min: value === ELEMENTOR_MIN ? LG_START : value }
    : { ...UNCONDITIONAL, max: value === ELEMENTOR_MAX ? LG_START - 1 : value };
}

/*** Lists the Surface breakpoints whose whole width interval lies inside the given range. */
export function coveredBreakpoints(range: WidthRange): readonly SurfaceBreakpoint[] {
  return SPANS.filter((span) => range.min <= span.min && range.max >= span.max).map(
    (span) => span.name,
  );
}

/*** Lists the Surface breakpoints that the range cuts through, which no breakpoint value can express. */
export function splitBreakpoints(range: WidthRange): readonly SurfaceBreakpoint[] {
  return SPANS.filter(
    (span) =>
      range.min <= span.max &&
      range.max >= span.min &&
      !(range.min <= span.min && range.max >= span.max),
  ).map((span) => span.name);
}
