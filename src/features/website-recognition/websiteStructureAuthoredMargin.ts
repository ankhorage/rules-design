import type {
  WebsiteAuthoredStyle,
  WebsiteAuthoredValue,
  WebsiteBoxEdges,
} from '@ankhorage/contracts/website';

import { websiteAuthoredLiteral } from './websiteAuthoredLiteral.js';

const PLACEMENT = /^(?:auto|0|-?\d+(?:\.\d+)?(?:px|%))$/u;

/*** Reads the margin sides whose unconditional authored literal states placement the computed capture
 * value cannot: `auto` and percentages resolve to pixels of the captured window only.
 */
export function websiteStructureAuthoredMargin(
  authored: undefined | WebsiteAuthoredStyle,
): Partial<WebsiteBoxEdges> {
  const declarations = Object.entries(authored?.margin ?? {}) as readonly (readonly [
    keyof WebsiteBoxEdges,
    WebsiteAuthoredValue,
  ])[];
  return Object.fromEntries(
    declarations.flatMap(([side, value]) => {
      const literal = websiteAuthoredLiteral(value);
      if (literal === null || !PLACEMENT.test(literal)) return [];
      return [[side, literal === '0' ? '0px' : literal]];
    }),
  );
}
