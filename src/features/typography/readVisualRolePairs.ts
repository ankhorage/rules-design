import type { TypographyObservation, TypographyRulePolicy } from '../../types/typography.js';

/*** Reads the approved pairs of one observation's visual role, when roles are configured. */
export function readVisualRolePairs(policy: TypographyRulePolicy, fact: TypographyObservation) {
  const roles = policy.visualRoles;
  return roles !== undefined &&
    fact.responsiveRole !== null &&
    Object.hasOwn(roles, fact.responsiveRole)
    ? roles[fact.responsiveRole]
    : undefined;
}
