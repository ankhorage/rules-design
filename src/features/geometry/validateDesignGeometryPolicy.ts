import type { DesignDimensions, DesignGeometryPolicy } from '../../types/geometry.js';

import { isMeasurement } from './utils/isMeasurement.js';

/*** Rejects a malformed trusted policy before it can produce ambiguous verdicts. */
export function validateDesignGeometryPolicy(policy: DesignGeometryPolicy): void {
  const { targets, gutters } = policy;
  const dimensions = Object.values(policy.components).flatMap((recipe) => [
    recipe.dimensions ?? {},
    ...Object.values(recipe.sizes ?? {}),
    ...Object.values(recipe.densities ?? {}).map((density) => density.dimensions ?? {}),
  ]);
  const spacing = Object.values(policy.spacing);
  const numbers = [
    policy.tolerance,
    targets.comfort,
    targets.fineComfort,
    targets.floor,
    ...spacing,
    ...gutters.flatMap((gutter) => [gutter.minWidth, gutter.inline]),
  ];
  if (spacing.length === 0 || !numbers.every(isMeasurement) || !dimensions.every(validDimensions)) {
    throw new Error('Design geometry policy must contain complete finite measurements.');
  }
}

/*** Requires every expectation to state at least one finite bound. */
function validDimensions(dimensions: DesignDimensions): boolean {
  return Object.values(dimensions).every(
    ({ equals, min }) =>
      (equals !== undefined || min !== undefined) &&
      [equals, min].every((bound) => bound === undefined || isMeasurement(bound)),
  );
}
