import type { SerializableValue } from '@ankhorage/contracts';
import type {
  WebsiteAuthoredStyle,
  WebsiteAuthoredValue,
  WebsiteComputedCss,
} from '@ankhorage/contracts/website';

import { websiteContainerKind } from './websiteContainerKind.js';
import {
  intersectRanges,
  parseWidthCondition,
  type SurfaceBreakpoint,
  type WidthRange,
} from './websiteResponsiveCondition.js';
import { foldResponsiveMeasures, type ResponsiveMeasure } from './websiteResponsiveFold.js';
import { websiteStructureGapProps } from './websiteStructureGapProps.js';

/** One viewport's authored evidence for a node, placed on its Surface breakpoint. */
export interface ResponsiveObservation {
  readonly authored: undefined | WebsiteAuthoredStyle;
  readonly breakpoint: null | SurfaceBreakpoint;
  readonly css: WebsiteComputedCss;
}

type Measure = Pick<ResponsiveMeasure, 'inactive' | 'range' | 'value'>;

interface Reading {
  readonly literal: string;
  readonly range: null | WidthRange;
}

const PIXEL_LENGTH = /^(\d+(?:\.\d+)?)px$/u;
const CAPPED_LENGTH = /^min\(\s*100%\s*,\s*((?:\d+(?:\.\d+)?)(?:px|%))\s*\)$/u;
const SCALED_PERCENT =
  /^calc\(\s*\(\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*\)\s*\*\s*(\d+(?:\.\d+)?)%\s*\)$/u;
const PERCENT_LENGTH = /^(?:\d+(?:\.\d+)?|\.\d+)%$/u;
const ZERO_BASIS = /^0(?:px|%)?$/u;
const UNPROVEN: Measure = { range: null, value: null };
const INACTIVE: Measure = { inactive: true, range: null, value: null };
const EQUAL_TRACK = /^(?:1fr|minmax\(\s*0(?:px)?\s*,\s*1fr\s*\))$/u;
const REPEATED_TRACK = /^repeat\(\s*([1-9]\d*)\s*,\s*(.+)\)$/u;
const TRACK_SEPARATOR = /\s+(?![^(]*\))/u;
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

/*** Projects authored width bounds, flex-item values, containers, grid columns and gaps as scalars or per-Surface-breakpoint values.
 *
 * Every observed viewport contributes its authored declaration together with the media condition it
 * applies under, including the conditions of the custom properties a `var()` was resolved through. A
 * value that is identical for every breakpoint stays a scalar. Conditions that Surface breakpoints
 * cannot express leave the prop absent instead of being reinterpreted. Container controls are only
 * stated for viewports where the node is such a container; other layout modes stay unset.
 */
export function websiteStructureResponsiveProps(
  observations: readonly ResponsiveObservation[],
): Readonly<Record<string, SerializableValue>> {
  return {
    ...Object.fromEntries(responsiveLayoutEntries(observations)),
    ...flexItemProps(observations),
    ...gridColumnProps(observations),
    ...gapProps(observations),
  };
}

/*** Collects the direct width and flex-container layout projections. */
function responsiveLayoutEntries(
  observations: readonly ResponsiveObservation[],
): readonly (readonly [string, SerializableValue])[] {
  const folded: readonly (readonly [string, SerializableValue | undefined])[] = [
    ['width', fold(observations, (item) => single(item.authored?.layout.width, widthSize))],
    ['minWidth', fold(observations, (item) => single(item.authored?.layout.minWidth, inlineSize))],
    ['maxWidth', fold(observations, (item) => single(item.authored?.layout.maxWidth, maxSize))],
    [
      'direction',
      flexLayout(
        observations,
        (item) => item.authored?.layout.flexDirection,
        (item) => item.css.flexDirection,
        direction,
      ),
    ],
    [
      'wrap',
      flexLayout(
        observations,
        (item) => item.authored?.layout.flexWrap,
        (item) => item.css.flexWrap,
        wrap,
      ),
    ],
    [
      'align',
      flexLayout(
        observations,
        (item) => item.authored?.layout.alignItems,
        (item) => item.css.alignItems,
        align,
      ),
    ],
    [
      'justify',
      flexLayout(
        observations,
        (item) => item.authored?.layout.justifyContent,
        (item) => item.css.justifyContent,
        justify,
      ),
    ],
  ];
  return folded.flatMap(([name, value]) => (value === undefined ? [] : [[name, value]]));
}

/*** Folds flex-container controls over the viewports where the node is a flex container. */
function flexLayout(
  observations: readonly ResponsiveObservation[],
  authoredValue: (observation: ResponsiveObservation) => undefined | WebsiteAuthoredValue,
  computedValue: (observation: ResponsiveObservation) => string,
  parse: (literal: string) => null | SerializableValue,
): SerializableValue | undefined {
  const authored = observations.map((item) => single(authoredValue(item), parse));
  // A responsive authored override can deliberately rely on the flex initial value at wider
  // viewports. Preserve that measured baseline only when at least one valid authored declaration
  // proves the property participates in the responsive source rule, or the display mode itself
  // changes between viewports; computed values of a stable container remain scalar evidence owned
  // by websiteStructureLayoutProps.
  const participates = authored.some((item) => item.value !== null && item.range !== null);
  const changesMode = observations.some((item) => websiteContainerKind(item.css) !== 'flex');
  if (!participates && !changesMode) return undefined;
  return fold(observations, (item, index) => {
    if (websiteContainerKind(item.css) !== 'flex') return INACTIVE;
    const explicit = authored.at(index);
    if (explicit !== undefined && explicit.value !== null && explicit.range !== null)
      return explicit;
    const value = parse(computedValue(item));
    return value === null ? UNPROVEN : { range: { max: Number.POSITIVE_INFINITY, min: 0 }, value };
  });
}

/*** Folds one authored reader over every observed viewport. */
function fold(
  observations: readonly ResponsiveObservation[],
  read: (observation: ResponsiveObservation, index: number) => Measure,
): SerializableValue | undefined {
  return foldResponsiveMeasures(
    observations.map((observation, index) => ({
      breakpoint: observation.breakpoint,
      ...read(observation, index),
    })),
  );
}

/*** Reads an authored declaration's literal and the width range of its own and its substituted conditions, or null when unproven. */
function reading(value: undefined | WebsiteAuthoredValue): null | Reading {
  if (value?.status !== 'authored') return null;
  const { resolved } = value;
  if (resolved === undefined)
    return { literal: value.value.trim(), range: parseWidthCondition(value.condition) };
  if (resolved.status !== 'resolved') return null;
  const conditions = [value.condition, resolved.condition].filter((item) => item !== null);
  return {
    literal: resolved.value.trim(),
    range: parseWidthCondition(conditions.length === 0 ? null : conditions.join(' ')),
  };
}

/*** Maps one authored declaration through a literal parser into a measure. */
function single(
  value: undefined | WebsiteAuthoredValue,
  parse: (literal: string) => null | SerializableValue,
): Measure {
  const read = reading(value);
  return read === null ? UNPROVEN : { range: read.range, value: parse(read.literal) };
}

/*** Reads an authored size: a pixel number or zero, or `auto` or a percentage in the canonical string form the published `spacing` size type accepts. */
function inlineSize(literal: string): null | number | string {
  if (literal === 'auto' || PERCENT_LENGTH.test(literal)) return literal;
  if (literal === '0') return 0;
  const pixels = PIXEL_LENGTH.exec(literal)?.[1];
  return pixels === undefined ? null : Number(pixels);
}

/*** Reads an authored width, folding a constant `calc((a - b) * p%)` into the percentage it states. */
function widthSize(literal: string): null | number | string {
  const match = SCALED_PERCENT.exec(literal);
  if (match === null) return inlineSize(literal);
  const percent = (Number(match.at(1)) - Number(match.at(2))) * Number(match.at(3));
  return percent >= 0 && percent <= 100 ? `${percent}%` : null;
}

/*** Reads an authored width bound. `min(100%, x)` states the bound `x`, since a box never needs more than its container. */
function maxSize(literal: string): null | number | string {
  return inlineSize(CAPPED_LENGTH.exec(literal)?.[1] ?? literal);
}

/*** Maps the authored flex directions accepted by the canonical View contract. */
function direction(literal: string): null | string {
  return literal === 'row' || literal === 'column' ? literal : null;
}

/*** Maps the authored wrapping modes accepted by the canonical View contract. */
function wrap(literal: string): null | string {
  return literal === 'nowrap' || literal === 'wrap' ? literal : null;
}

/*** Maps authored cross-axis alignment without reinterpreting unsupported CSS values. */
function align(literal: string): null | string {
  return ALIGN_ITEMS.get(literal) ?? null;
}

/*** Maps authored main-axis justification without reinterpreting unsupported CSS values. */
function justify(literal: string): null | string {
  return JUSTIFY_CONTENT.get(literal) ?? null;
}

/*** Projects the flex share shorthand when it is exact everywhere, otherwise each authored flex-item value on its own. */
function flexItemProps(
  observations: readonly ResponsiveObservation[],
): Readonly<Record<string, SerializableValue>> {
  const flex = fold(observations, (item) => flexShare(item.authored));
  if (flex !== undefined) return { flex };
  const items = [
    [
      'flexBasis',
      fold(observations, (item) => single(item.authored?.layout.flexBasis, inlineSize)),
    ],
    ['flexGrow', fold(observations, (item) => single(item.authored?.layout.flexGrow, factor))],
    ['flexShrink', fold(observations, (item) => single(item.authored?.layout.flexShrink, factor))],
  ] as const;
  return Object.fromEntries(
    items.flatMap(([name, value]) => (value === undefined ? [] : [[name, value]])),
  );
}

/*** Reads a non-negative authored flex factor, keeping an explicit zero. */
function factor(literal: string): null | number {
  const value = Number(literal);
  return literal !== '' && Number.isFinite(value) && value >= 0 ? value : null;
}

/*** Projects authored equal-width grid columns over the viewports where the node is a grid. */
function gridColumnProps(
  observations: readonly ResponsiveObservation[],
): Readonly<Record<string, SerializableValue>> {
  const cols = fold(observations, (item) =>
    websiteContainerKind(item.css) === 'grid'
      ? single(item.authored?.layout.gridTemplateColumns, equalColumns)
      : INACTIVE,
  );
  return cols === undefined ? {} : { cols };
}

/*** Counts authored equal fraction tracks, the only column templates the published `cols` count states exactly. */
function equalColumns(literal: string): null | number {
  const repeated = REPEATED_TRACK.exec(literal);
  if (repeated !== null)
    return EQUAL_TRACK.test(repeated.at(2)?.trim() ?? '') ? Number(repeated.at(1)) : null;
  const tracks = literal.split(TRACK_SEPARATOR);
  return tracks.every((track) => EQUAL_TRACK.test(track)) ? tracks.length : null;
}

/*** Maps the flex share that an authored `flex: <n>` states exactly: grow n, shrink 1, zero basis. */
function flexShare(authored: undefined | WebsiteAuthoredStyle): Measure {
  const grow = reading(authored?.layout.flexGrow);
  const shrink = reading(authored?.layout.flexShrink);
  const basis = reading(authored?.layout.flexBasis);
  if (grow === null || shrink === null || basis === null) return UNPROVEN;
  const share = Number(grow.literal);
  const exact =
    Number.isFinite(share) &&
    share > 0 &&
    Number(shrink.literal) === 1 &&
    ZERO_BASIS.test(basis.literal);
  const { range } = [grow, shrink, basis].reduce<Reading>(
    (merged, part) => ({
      literal: merged.literal,
      range:
        merged.range === null || part.range === null
          ? null
          : intersectRanges(merged.range, part.range),
    }),
    { literal: '', range: { max: Number.POSITIVE_INFINITY, min: 0 } },
  );
  return { range, value: exact ? share : null };
}

/*** Projects authored gaps of flex and grid containers; equal axes stay `gap`, differing axes become per-axis props. */
function gapProps(
  observations: readonly ResponsiveObservation[],
): Readonly<Record<string, SerializableValue>> {
  const kind = observations
    .map((item) => websiteContainerKind(item.css))
    .find((item) => item !== null);
  if (kind === undefined) return {};
  const axis = (name: 'column' | 'row') =>
    fold(observations, (item) =>
      websiteContainerKind(item.css) === null
        ? INACTIVE
        : single(item.authored?.layout.gap, (literal) => axisGap(literal, kind, name)),
    );
  const row = axis('row');
  const column = axis('column');
  if (row !== undefined && JSON.stringify(row) === JSON.stringify(column)) return { gap: row };
  return {
    ...(row === undefined ? {} : { rowGap: row }),
    ...(column === undefined ? {} : { [kind === 'grid' ? 'colGap' : 'columnGap']: column }),
  };
}

/*** Reads one axis of an authored gap through the canonical gap projection. */
function axisGap(
  literal: string,
  kind: 'flex' | 'grid',
  axis: 'column' | 'row',
): null | SerializableValue {
  const props = websiteStructureGapProps(literal, kind);
  const column = kind === 'grid' ? 'colGap' : 'columnGap';
  return props.gap ?? props[axis === 'row' ? 'rowGap' : column] ?? null;
}
