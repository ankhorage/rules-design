import type { SerializableValue } from '@ankhorage/contracts';
import type { WebsiteAuthoredStyle, WebsiteAuthoredValue } from '@ankhorage/contracts/website';

import { websiteAuthoredLiteral } from './websiteAuthoredLiteral.js';

const PIXEL_LENGTH = /^(\d+(?:\.\d+)?)px$/u;
const PERCENT_LENGTH = /^(?:\d+(?:\.\d+)?|\.\d+)%$/u;
const ZERO_BASIS = /^0(?:px|%)?$/u;
const RATIO = /^(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?$/u;
const OBJECT_FIT = new Map([
  ['contain', 'contain'],
  ['cover', 'cover'],
  ['fill', 'stretch'],
  ['none', 'none'],
]);

/*** Projects source-authored surface, sizing, flex-share and image intent through published ZORA prop shapes.
 *
 * Only unconditional declarations whose literal, or proven `var()` resolution, the published props
 * can express exactly are projected. The published layout props carry no per-viewport or container
 * condition, so conditional declarations stay absent rather than becoming unconditional values;
 * unresolved and unknown declarations stay absent too. No value is derived from measured capture
 * pixels or computed colors.
 */
export function websiteStructureAuthoredProps(
  authored: undefined | WebsiteAuthoredStyle,
): Readonly<Record<string, SerializableValue>> {
  if (authored === undefined) return {};
  const { background, layout } = authored;
  const width = inlineSize(layout.width);
  const minWidth = inlineSize(layout.minWidth);
  const maxWidth = inlineSize(layout.maxWidth);
  const height = pixels(layout.height);
  const fit = OBJECT_FIT.get(websiteAuthoredLiteral(layout.objectFit) ?? '');
  const aspectRatio = ratio(websiteAuthoredLiteral(layout.aspectRatio));
  const flex = flexShare(authored);
  return {
    ...(background.kind === 'explicit' ? { bg: background.value } : {}),
    ...(width === null ? {} : { width }),
    ...(minWidth === null ? {} : { minWidth }),
    ...(maxWidth === null ? {} : { maxWidth }),
    ...(height === null ? {} : { height }),
    ...(fit === undefined ? {} : { fit }),
    ...(aspectRatio === null ? {} : { aspectRatio }),
    ...(flex === null ? {} : { flex }),
  };
}

/*** Reads an unconditional authored pixel length as the number published layout props accept. */
function pixels(value: WebsiteAuthoredValue): null | number {
  const match = PIXEL_LENGTH.exec(websiteAuthoredLiteral(value) ?? '');
  return match?.[1] === undefined ? null : Number(match[1]);
}

/*** Reads an unconditional authored inline size: a pixel number, or a percentage in the canonical string form the published `spacing` size type accepts. */
function inlineSize(value: WebsiteAuthoredValue): null | number | string {
  const literal = websiteAuthoredLiteral(value) ?? '';
  return PERCENT_LENGTH.test(literal) ? literal : pixels(value);
}

/*** Reads a positive authored `<number>` or `<number> / <number>` aspect ratio. */
function ratio(value: null | string): null | number {
  const match = RATIO.exec(value ?? '');
  if (match === null) return null;
  const result = Number(match.at(1)) / Number(match.at(2) ?? '1');
  return Number.isFinite(result) && result > 0 ? result : null;
}

/*** Maps the flex share that an authored `flex: <n>` states exactly: grow n, shrink 1, zero basis. */
function flexShare(authored: WebsiteAuthoredStyle): null | number {
  const { flexBasis, flexGrow, flexShrink } = authored.layout;
  const grow = Number(websiteAuthoredLiteral(flexGrow));
  return websiteAuthoredLiteral(flexGrow) !== null &&
    Number.isFinite(grow) &&
    grow > 0 &&
    Number(websiteAuthoredLiteral(flexShrink)) === 1 &&
    ZERO_BASIS.test(websiteAuthoredLiteral(flexBasis) ?? '')
    ? grow
    : null;
}
