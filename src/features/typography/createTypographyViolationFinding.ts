import type { RuleFinding } from '@ankhorage/rules';

import type { TypographyObservation, TypographyRulePolicy } from '../../types/typography.js';

import { readVisualRolePairs } from './readVisualRolePairs.js';

/*** Produces a serializable finding for one measured Typography policy violation. */
export function createTypographyViolationFinding(
  ruleId: string,
  fact: TypographyObservation,
  policy: TypographyRulePolicy,
): RuleFinding {
  const pairs = readVisualRolePairs(policy, fact);
  return {
    evidence: {
      observationId: fact.id,
      viewport: fact.viewport,
      ...(pairs === undefined
        ? {}
        : {
            actual: { fontSize: fact.fontSize, lineHeight: fact.lineHeight },
            expected: pairs.map(({ fontSize, lineHeight }) => ({ fontSize, lineHeight })),
          }),
    },
    message: `Rule "${ruleId}" is violated by Typography observation "${fact.id}".`,
    ruleId,
    severity: 'error',
    subjects: [{ id: fact.id, kind: 'typography-observation' }],
  };
}
