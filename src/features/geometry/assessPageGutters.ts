import type { DesignGeometryAssessment, DesignGeometryPolicy } from '../../types/geometry.js';

import { incompleteAssessment } from './utils/incompleteAssessment.js';
import { isMeasurement } from './utils/isMeasurement.js';

/*** Checks both page gutters against the band of the actual available width. */
export function assessPageGutters(
  availableWidth: number,
  measured: readonly unknown[],
  policy: DesignGeometryPolicy,
): DesignGeometryAssessment {
  const band = policy.gutters
    .filter((gutter) => gutter.minWidth <= availableWidth)
    .toSorted((left, right) => right.minWidth - left.minWidth)
    .at(0);
  if (band === undefined || !measured.every(isMeasurement)) return incompleteAssessment();
  return {
    complete: true,
    violations: measured.flatMap((actual) =>
      Math.abs(actual - band.inline) > policy.tolerance
        ? [
            {
              actual,
              correction: 'Apply the page inline gutter once for this available width.',
              expected: band.inline,
              relationship: 'page inline gutter matches the available width band',
            },
          ]
        : [],
    ),
  };
}
