import type { RuleEvaluationOutcome, RuleFinding } from '@ankhorage/rules';

/*** Returns an explicit incomplete outcome when required measurements cannot support a verdict. */
export function createTypographyIncompleteOutcome(ruleId: string): RuleEvaluationOutcome {
  return { findings: [missingEvidenceFinding(ruleId)], status: 'INCOMPLETE' };
}

/*** Produces a serializable incomplete finding when a rule has no valid measured observation. */
function missingEvidenceFinding(ruleId: string): RuleFinding {
  return {
    evidence: { reason: 'No valid normalized Typography observation was supplied.' },
    message: `Rule "${ruleId}" is incomplete because Typography evidence is missing.`,
    ruleId,
    severity: 'info',
    subjects: [{ id: 'design-context', kind: 'design-context' }],
  };
}
