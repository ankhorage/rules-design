import type {
  DesignDimensions,
  DesignGeometryAssessment,
  DesignGeometryViolation,
} from '../../types/geometry.js';

import { isMeasurement } from './utils/isMeasurement.js';

/*** Checks every expected dimension; an unmeasured dimension keeps the result incomplete. */
export function compareRecipeDimensions(
  expected: DesignDimensions,
  measured: Readonly<Record<string, unknown>>,
  tolerance: number,
): DesignGeometryAssessment {
  const results = Object.entries(expected).map(([name, expectation]) => {
    const actual = Object.entries(measured).find(([key]) => key === name)?.[1];
    if (!isMeasurement(actual)) return undefined;
    const { equals, min } = expectation;
    if (equals !== undefined && Math.abs(actual - equals) > tolerance) {
      return [violation(name, actual, equals)];
    }
    return min !== undefined && actual < min - tolerance
      ? [violation(name, actual, `at least ${min}`)]
      : [];
  });
  return {
    complete: results.length > 0 && results.every((result) => result !== undefined),
    violations: results.flatMap((result) => result ?? []),
  };
}

/*** Describes one dimension that departs from its recipe. */
function violation(
  name: string,
  actual: number,
  expected: number | string,
): DesignGeometryViolation {
  return {
    actual,
    correction: `Apply the canonical component recipe for ${name}; remove the local override.`,
    expected,
    relationship: `component ${name} matches its recipe`,
  };
}
