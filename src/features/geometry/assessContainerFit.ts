import type {
  DesignGeometryAssessment,
  DesignGeometryObservation,
  DesignGeometryPolicy,
  DesignGeometryViolation,
} from '../../types/geometry.js';

import { assessPageGutters } from './assessPageGutters.js';
import { incompleteAssessment } from './utils/incompleteAssessment.js';
import { isMeasurement } from './utils/isMeasurement.js';

/*** Checks composition against the actual available container width, never the viewport. */
export function assessContainerFit(
  observation: DesignGeometryObservation,
  policy: DesignGeometryPolicy,
): DesignGeometryAssessment {
  const { availableWidth } = observation.context;
  const { containerKind, scrollWidth, requiredWidth, twoDimensional, gutterStart, gutterEnd } =
    observation.value;
  if (
    availableWidth === undefined ||
    (containerKind !== 'page' && containerKind !== 'region') ||
    !isMeasurement(scrollWidth) ||
    typeof twoDimensional !== 'boolean' ||
    (requiredWidth !== undefined && !isMeasurement(requiredWidth))
  ) {
    return incompleteAssessment();
  }
  const limit = availableWidth + policy.tolerance;
  const fit: readonly DesignGeometryViolation[] = [
    ...(requiredWidth !== undefined && requiredWidth > limit
      ? [
          {
            actual: requiredWidth,
            correction: 'Use the compact or wrapping presentation for this container.',
            expected: `at most ${availableWidth}`,
            relationship: 'presentation fits the available container width',
          },
        ]
      : []),
    ...(!twoDimensional && scrollWidth > limit
      ? [
          {
            actual: scrollWidth,
            correction: 'Allow tracks to shrink or wrap within the container.',
            expected: `at most ${availableWidth}`,
            relationship: 'content reflows without horizontal overflow',
          },
        ]
      : []),
  ];
  if (containerKind === 'region') return { complete: true, violations: fit };
  const gutters = assessPageGutters(availableWidth, [gutterStart, gutterEnd], policy);
  return { complete: gutters.complete, violations: [...fit, ...gutters.violations] };
}
