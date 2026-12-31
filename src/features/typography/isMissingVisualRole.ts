import type { TypographyObservation, TypographyRulePolicy } from '../../types/typography.js';

import { readVisualRolePairs } from './readVisualRolePairs.js';

/*** Keeps size verdicts incomplete when a configured role policy cannot be applied. */
export function isMissingVisualRole(
  ruleId: string,
  policy: TypographyRulePolicy,
  observations: readonly TypographyObservation[],
): boolean {
  return (
    policy.visualRoles !== undefined &&
    (ruleId === 'design.typography.scale' || ruleId === 'design.typography.line-height') &&
    observations.some((fact) => readVisualRolePairs(policy, fact) === undefined)
  );
}
