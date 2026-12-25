import type { WebsiteComputedCss, WebsiteObservedNode } from '@ankhorage/contracts/website';

import { websiteStructureColorObservations } from './websiteStructureColorObservations.js';

const SINGLE_URL = /^url\("((?:\\.|[^"\\])*)"\)$/u;
const PERCENTAGE = /^(-?\d+(?:\.\d+)?)%$/u;

/*** Reads the one background image a node's computed CSS proves, as `BackgroundLayer` image facts.
 *
 * The layer has no per-viewport form, so every observation of the primary state has to state the same
 * image, size, position and repetition. Anything the layer cannot express exactly, such as several
 * images, a gradient, tiling or an explicit size, projects nothing.
 */
export function websiteStructureBackgroundImage(
  node: WebsiteObservedNode,
): null | WebsiteStructureBackgroundImage {
  const readings = websiteStructureColorObservations(node).map(({ css }) =>
    css === null ? null : readBackgroundImage(css),
  );
  const [first = null] = readings;
  if (first === null) return null;
  const expected = JSON.stringify(first);
  return readings.every((reading) => JSON.stringify(reading) === expected) ? first : null;
}

interface WebsiteStructureBackgroundImage {
  readonly fit: 'contain' | 'cover' | 'none';
  readonly url: string;
  readonly position?: { readonly x: number; readonly y: number };
}

/*** Maps one computed declaration set; only an intrinsically sized image carries a position. */
function readBackgroundImage(css: WebsiteComputedCss): null | WebsiteStructureBackgroundImage {
  const escaped = SINGLE_URL.exec(css.backgroundImage)?.[1];
  if (escaped === undefined) return null;
  const url = escaped.replace(/\\(.)/gu, '$1');
  const position = readPosition(css.backgroundPosition);
  if (position === null) return null;
  const repeats = css.backgroundRepeat !== 'no-repeat';
  if (css.backgroundSize === 'auto' || css.backgroundSize === 'auto auto')
    return repeats ? null : { fit: 'none', position, url };
  // Scaled fits are centered by the layer contract.
  if (position.x !== 0.5 || position.y !== 0.5) return null;
  if (css.backgroundSize === 'cover') return { fit: 'cover', url };
  return css.backgroundSize === 'contain' && !repeats ? { fit: 'contain', url } : null;
}

/*** Normalizes a computed percentage pair; lengths other than zero have no percentage form. */
function readPosition(value: string): null | { readonly x: number; readonly y: number } {
  const [x, y, ...rest] = value.split(' ').map(readFraction);
  return typeof x !== 'number' || typeof y !== 'number' || rest.length > 0 ? null : { x, y };
}

/*** Reads one computed position component as a fraction. */
function readFraction(value: string): null | number {
  if (value === '0px') return 0;
  const percentage = PERCENTAGE.exec(value)?.[1];
  return percentage === undefined ? null : Number(percentage) / 100;
}
