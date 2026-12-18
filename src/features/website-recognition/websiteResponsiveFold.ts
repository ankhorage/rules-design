import type { SerializableValue } from '@ankhorage/contracts';

import {
  coveredBreakpoints,
  splitBreakpoints,
  SURFACE_BREAKPOINTS,
  type SurfaceBreakpoint,
  type WidthRange,
} from './websiteResponsiveCondition.js';

/** One viewport's reading of a single authored property: its breakpoint, the proven value and the range it applies in. */
export interface ResponsiveMeasure {
  readonly breakpoint: null | SurfaceBreakpoint;
  readonly range: null | WidthRange;
  /** Null when the viewport states no provable value for the property. */
  readonly value: null | SerializableValue;
}

interface UsableMeasure {
  readonly breakpoint: null | SurfaceBreakpoint;
  readonly covered: readonly SurfaceBreakpoint[];
  readonly split: readonly SurfaceBreakpoint[];
  readonly value: SerializableValue;
}

interface Resolved {
  readonly name: SurfaceBreakpoint;
  readonly value: SerializableValue | undefined;
}

/*** Folds per-viewport authored readings into one scalar or per-breakpoint value, or undefined when any observed viewport cannot be represented.
 *
 * A value applies from its breakpoint upwards, so only the breakpoints where it changes are emitted.
 * An observed viewport wins at its own breakpoint; other breakpoints take the most specific range that
 * fully contains them. Ambiguity, a gap after the first known breakpoint, or a range that cuts through
 * a breakpoint with a different value leaves the prop absent.
 */
export function foldResponsiveMeasures(
  measures: readonly ResponsiveMeasure[],
): SerializableValue | undefined {
  const usable = measures.flatMap(usableMeasure);
  if (measures.length === 0 || usable.length !== measures.length) return undefined;
  const resolved: readonly Resolved[] = SURFACE_BREAKPOINTS.map((name) => ({
    name,
    value: resolveBreakpoint(name, usable),
  }));
  const first = resolved.findIndex((entry) => entry.value !== undefined);
  const known = resolved.slice(first);
  const values = known.flatMap((entry) => (entry.value === undefined ? [] : [entry.value]));
  if (first < 0 || values.length !== known.length || splitsDisagree(usable, resolved))
    return undefined;
  const [lowest] = values;
  if (first === 0 && values.every((value) => same(value, lowest ?? null))) return lowest;
  return Object.fromEntries(
    known.flatMap((entry, index) =>
      entry.value !== undefined && (index === 0 || !same(entry.value, values.at(index - 1) ?? null))
        ? [[entry.name, entry.value]]
        : [],
    ),
  );
}

/*** Places one reading on the breakpoints its range fully covers; a reading that cannot hold at its own breakpoint is dropped. */
function usableMeasure(measure: ResponsiveMeasure): readonly UsableMeasure[] {
  const { breakpoint, range, value } = measure;
  if (value === null || range === null) return [];
  const covered = coveredBreakpoints(range);
  // An unplaced viewport is only evidence for a declaration that holds at every width.
  const placed =
    breakpoint === null
      ? covered.length === SURFACE_BREAKPOINTS.length
      : covered.includes(breakpoint);
  return placed ? [{ breakpoint, covered, split: splitBreakpoints(range), value }] : [];
}

/*** Reports whether a reading's range cuts through a breakpoint that resolves to another value. */
function splitsDisagree(usable: readonly UsableMeasure[], resolved: readonly Resolved[]): boolean {
  return usable.some((measure) =>
    measure.split.some((name) => {
      const at = resolved.find((entry) => entry.name === name)?.value;
      return at === undefined || !same(at, measure.value);
    }),
  );
}

/*** Decides the value at one breakpoint: observed evidence first, otherwise the narrowest agreeing range; undefined when unknown or contradictory. */
function resolveBreakpoint(
  name: SurfaceBreakpoint,
  usable: readonly UsableMeasure[],
): SerializableValue | undefined {
  const observed = usable.filter((measure) => measure.breakpoint === name);
  const candidates =
    observed.length > 0 ? observed : usable.filter((measure) => measure.covered.includes(name));
  const narrowest = Math.min(...candidates.map((measure) => measure.covered.length));
  const winners = candidates.filter((measure) => measure.covered.length === narrowest);
  const head = winners.at(0);
  return head !== undefined && winners.every((measure) => same(measure.value, head.value))
    ? head.value
    : undefined;
}

/*** Compares two serializable values structurally. */
function same(left: SerializableValue, right: SerializableValue): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}
