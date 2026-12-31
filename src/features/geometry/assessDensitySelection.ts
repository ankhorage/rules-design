import type {
  DesignGeometryAssessment,
  DesignGeometryObservation,
  DesignGeometryViolation,
} from '../../types/geometry.js';

import { incompleteAssessment } from './utils/incompleteAssessment.js';

const explicitSelectors = ['default', 'prop', 'recipe'];
const environmentSelectors = ['device', 'viewport'];

/*** Checks that density is selected explicitly and resolves consistently across one peer group. */
export function assessDensitySelection(
  observation: DesignGeometryObservation,
): DesignGeometryAssessment {
  const { selector, peerDensities } = observation.value;
  const { density } = observation.context;
  if (
    density === undefined ||
    typeof selector !== 'string' ||
    ![...explicitSelectors, ...environmentSelectors].includes(selector) ||
    !Array.isArray(peerDensities) ||
    !peerDensities.every((peer) => typeof peer === 'string')
  ) {
    return incompleteAssessment();
  }
  const selection: readonly DesignGeometryViolation[] = environmentSelectors.includes(selector)
    ? [
        {
          actual: selector,
          correction: 'Select density from the task context and let the layout reflow instead.',
          expected: explicitSelectors.join(' | '),
          relationship: 'density is never selected by viewport or device',
        },
      ]
    : [];
  const mixed = peerDensities.find((peer) => peer !== density);
  return {
    complete: true,
    violations:
      mixed === undefined
        ? selection
        : [
            ...selection,
            {
              actual: mixed,
              correction: 'Set density once for the whole peer group.',
              expected: density,
              relationship: 'peers resolve to one density profile',
            },
          ],
  };
}
