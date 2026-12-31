import type {
  DesignGeometryAssessment,
  DesignGeometryObservation,
  DesignGeometryPolicy,
} from '../../types/geometry.js';

import { incompleteAssessment } from './utils/incompleteAssessment.js';
import { isMeasurement } from './utils/isMeasurement.js';

/*** Advises when the effective hit region is below the approved target for the input method. */
export function assessTargetComfort(
  observation: DesignGeometryObservation,
  policy: DesignGeometryPolicy,
): DesignGeometryAssessment {
  const { hitBounds, exceptionBasis } = observation.value;
  if (typeof exceptionBasis === 'string' && exceptionBasis.trim().length > 0) {
    return { complete: true, violations: [] };
  }
  if (typeof hitBounds !== 'object' || hitBounds === null) return incompleteAssessment();
  const { width, height } = hitBounds as Readonly<Record<string, unknown>>;
  if (!isMeasurement(width) || !isMeasurement(height)) return incompleteAssessment();
  // Unknown, mixed, pen, and coarse input all require the comfortable target.
  const target =
    observation.context.inputMethod === 'fine'
      ? policy.targets.fineComfort
      : policy.targets.comfort;
  const smallest = Math.min(width, height);
  return {
    complete: true,
    violations:
      smallest < target - policy.tolerance
        ? [
            {
              actual: smallest,
              correction: 'Reserve a larger effective hit region without repainting the control.',
              expected: `at least ${target}`,
              relationship: 'effective hit region meets the approved target',
            },
          ]
        : [],
  };
}
