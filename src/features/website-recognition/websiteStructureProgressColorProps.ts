import type {
  WebsiteNodeObservation,
  WebsiteObservedNode,
  WebsiteRecognizedProp,
} from '@ankhorage/contracts/website';

import { websiteAuthoredStyleValue } from '../../utils/websiteAuthoredStyleValue.js';

import { websiteStructureColorObservations } from './websiteStructureColorObservations.js';
import { websiteStructureProgressFill } from './websiteStructureProgressFill.js';

/*** Keeps the source fill and track colors of a progressbar as evidence of its two color props.
 *
 * The published ProgressBar colors name a semantic role or a theme swatch. A captured paint proves
 * neither, so no prop value is chosen: each proven paint is recorded with its origin for a consumer
 * that owns theme definitions.
 */
export function websiteStructureProgressColorProps(
  progress: WebsiteObservedNode,
  sourceChildren: readonly WebsiteObservedNode[],
): readonly WebsiteRecognizedProp[] {
  const fill = websiteStructureProgressFill(progress, sourceChildren);
  return [
    ...(fill === null ? [] : paintEvidence('color', fill)),
    ...paintEvidence('trackColor', progress),
  ];
}

/*** Records every captured paint of one source box as unresolved evidence of one color prop. */
function paintEvidence(
  name: 'color' | 'trackColor',
  node: WebsiteObservedNode,
): readonly WebsiteRecognizedProp[] {
  return websiteStructureColorObservations(node)
    .filter(isPainted)
    .map((observation) => {
      const { authored, css, stateId, viewportId } = observation;
      const value = {
        code: 'color-without-theme-definition',
        ...(authored === undefined
          ? {}
          : { colorScheme: websiteAuthoredStyleValue(authored.colorScheme) }),
        message: `Component prop ${name} needs a theme color; the source paint is kept as observed.`,
        observed: {
          color: css?.backgroundColor ?? '',
          ...(authored === undefined
            ? {}
            : { origin: websiteAuthoredStyleValue(authored.background) }),
        },
      };
      return {
        name: `unresolved:${stateId}:${viewportId}:theme-color:${name}`,
        originalValues: [value],
        value,
      };
    });
}

/*** Recognizes a flat paint; transparency and images state no color. */
function isPainted({ css }: WebsiteNodeObservation): boolean {
  const color = css?.backgroundColor ?? '';
  return (
    css?.backgroundImage === 'none' &&
    color !== '' &&
    color !== 'transparent' &&
    !/^rgba\([^)]*,\s*0\s*\)$/u.test(color)
  );
}
