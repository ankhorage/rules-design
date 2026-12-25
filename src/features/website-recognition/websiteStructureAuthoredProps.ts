import type { SerializableValue } from '@ankhorage/contracts';
import type { WebsiteAuthoredStyle, WebsiteAuthoredValue } from '@ankhorage/contracts/website';

import { websiteAuthoredLiteral } from './websiteAuthoredLiteral.js';

const PIXEL_LENGTH = /^(\d+(?:\.\d+)?)px$/u;
const RATIO = /^(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?$/u;
const OBJECT_FIT = new Map([
  ['contain', 'contain'],
  ['cover', 'cover'],
  ['fill', 'stretch'],
  ['none', 'none'],
]);

/*** Projects source-authored surface, height and image intent through published ZORA prop shapes.
 *
 * Only unconditional declarations whose literal, or proven `var()` resolution, the published props
 * can express exactly are projected. These props carry no per-viewport condition, so conditional
 * declarations stay absent rather than becoming unconditional values; unresolved and unknown
 * declarations stay absent too. Width bounds, flex-item values, grid columns and gaps are projected per breakpoint by
 * `websiteStructureResponsiveProps`. No value is derived from measured capture
 * pixels or computed colors.
 */
export function websiteStructureAuthoredProps(
  authored: undefined | WebsiteAuthoredStyle,
): Readonly<Record<string, SerializableValue>> {
  if (authored === undefined) return {};
  const { background, layout } = authored;
  const height = pixels(layout.height);
  const fit = OBJECT_FIT.get(websiteAuthoredLiteral(layout.objectFit) ?? '');
  const aspectRatio = ratio(websiteAuthoredLiteral(layout.aspectRatio));
  return {
    ...backgroundProps(background),
    ...(height === null ? {} : { height }),
    ...(fit === undefined ? {} : { fit }),
    ...(aspectRatio === null ? {} : { aspectRatio }),
  };
}

/*** Projects a source-authored surface without turning an unverified theme value into a capture color. */
function backgroundProps(
  background: WebsiteAuthoredStyle['background'],
): Readonly<Record<string, SerializableValue>> {
  if (background.kind === 'explicit') return { bg: background.value };
  // A theme declaration states one instance color only when its own verdict proves that no color
  // scheme replaces it; a missing verdict proves nothing.
  const value =
    background.kind === 'theme' && background.scheme?.status === 'invariant'
      ? websiteAuthoredLiteral(background.declaration)
      : null;
  return value === null ? {} : { bg: value };
}

/*** Reads an unconditional authored pixel length as the number published layout props accept. */
function pixels(value: WebsiteAuthoredValue): null | number {
  const match = PIXEL_LENGTH.exec(websiteAuthoredLiteral(value) ?? '');
  return match?.[1] === undefined ? null : Number(match[1]);
}

/*** Reads a positive authored `<number>` or `<number> / <number>` aspect ratio. */
function ratio(value: null | string): null | number {
  const match = RATIO.exec(value ?? '');
  if (match === null) return null;
  const result = Number(match.at(1)) / Number(match.at(2) ?? '1');
  return Number.isFinite(result) && result > 0 ? result : null;
}
