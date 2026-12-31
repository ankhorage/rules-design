import type {
  DesignGeometryAssessment,
  DesignGeometryObservation,
  DesignGeometryPolicy,
} from '../../types/geometry.js';

import { incompleteAssessment } from './utils/incompleteAssessment.js';
import { isMeasurement } from './utils/isMeasurement.js';

/*** Checks that a painted child corner accounts for the measured inset inside its painted parent. */
export function assessNestedRadius(
  observation: DesignGeometryObservation,
  policy: DesignGeometryPolicy,
): DesignGeometryAssessment {
  const { outerRadius, childRadius, inset } = observation.value;
  if (!isMeasurement(outerRadius) || !isMeasurement(childRadius) || !isMeasurement(inset)) {
    return incompleteAssessment();
  }
  const maximum = inset < outerRadius ? outerRadius - inset : outerRadius;
  return {
    complete: true,
    violations:
      childRadius > maximum + policy.tolerance
        ? [
            {
              actual: childRadius,
              correction: 'Reduce the child radius or increase the inset; keep the radius tokens.',
              expected: `at most ${maximum}`,
              relationship: 'nested corner accounts for the actual inset',
            },
          ]
        : [],
  };
}
