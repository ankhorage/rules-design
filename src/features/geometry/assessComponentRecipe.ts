import type {
  DesignComponentRecipe,
  DesignGeometryAssessment,
  DesignGeometryObservation,
  DesignGeometryPolicy,
  DesignGeometryViolation,
} from '../../types/geometry.js';

import { compareRecipeDimensions } from './compareRecipeDimensions.js';
import { incompleteAssessment } from './utils/incompleteAssessment.js';

/*** Compares a measured component with the trusted recipe for its role, size, and density. */
export function assessComponentRecipe(
  observation: DesignGeometryObservation,
  policy: DesignGeometryPolicy,
): DesignGeometryAssessment {
  const { role, size, sizeSource, measured } = observation.value;
  const recipe = typeof role === 'string' ? ownValue(policy.components, role) : undefined;
  if (recipe === undefined || !isRecord(measured)) return incompleteAssessment();
  const { density } = observation.context;
  const densityRecipe =
    density === undefined ? undefined : ownValue(recipe.densities ?? {}, density);
  if (unresolvedDensity(recipe, densityRecipe)) return incompleteAssessment();
  const defaultSize = densityRecipe?.size ?? recipe.defaultSize;
  const densityDimensions = densityRecipe?.dimensions;
  if (recipe.sizes === undefined) {
    return compareRecipeDimensions(
      { ...recipe.dimensions, ...densityDimensions },
      measured,
      policy.tolerance,
    );
  }
  if (typeof size !== 'string' || !isSizeSource(sizeSource)) return incompleteAssessment();
  const sizeDimensions = ownValue(recipe.sizes, size);
  if (sizeDimensions === undefined) return violated(wrongSize(size, sizeNames(recipe)));
  const assessment = compareRecipeDimensions(
    { ...recipe.dimensions, ...sizeDimensions, ...densityDimensions },
    measured,
    policy.tolerance,
  );
  return withDefaultSize(assessment, size, sizeSource === 'default' ? defaultSize : undefined);
}

/*** Adds the wrong-default violation when a defaulted size departs from the semantic default. */
function withDefaultSize(
  assessment: DesignGeometryAssessment,
  size: string,
  defaultSize: string | undefined,
): DesignGeometryAssessment {
  return defaultSize === undefined || size === defaultSize
    ? assessment
    : { ...assessment, violations: [wrongSize(size, defaultSize), ...assessment.violations] };
}

/*** Describes a size that is neither the semantic default nor a declared size. */
function wrongSize(actual: string, expected: string): DesignGeometryViolation {
  return {
    actual,
    correction: 'Use the semantic default size, or select a declared size explicitly.',
    expected,
    relationship: 'component size follows its semantic default or an explicit declared size',
  };
}

/*** Lists the declared size names of one recipe. */
function sizeNames(recipe: DesignComponentRecipe): string {
  return Object.keys(recipe.sizes ?? {}).join(' | ');
}

/*** Wraps one conclusive violation. */
function violated(item: DesignGeometryViolation): DesignGeometryAssessment {
  return { complete: true, violations: [item] };
}

/*** Narrows the declared origin of a component size. */
function isSizeSource(value: unknown): value is 'default' | 'explicit' {
  return value === 'default' || value === 'explicit';
}

/*** Reads an own entry without resolving prototype members as policy. */
function ownValue<T>(values: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.entries(values).find(([name]) => name === key)?.[1];
}

/*** Reports whether a density-dependent recipe cannot be selected from the measured context. */
function unresolvedDensity(recipe: DesignComponentRecipe, densityRecipe: unknown): boolean {
  return recipe.densities !== undefined && densityRecipe === undefined;
}

/*** Narrows a serializable record. */
function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
