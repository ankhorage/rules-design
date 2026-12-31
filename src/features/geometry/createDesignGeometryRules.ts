import type { FactEnvelope } from '@ankhorage/contracts/rules';
import type { Rule, RuleEvaluationOutcome, RuleScope } from '@ankhorage/rules';

import type { DesignContext } from '../../types/designRuleProvider.js';
import type {
  DesignGeometryAssessment,
  DesignGeometryObservation,
  DesignGeometryPolicy,
  DesignGeometryRuleId,
} from '../../types/geometry.js';

import { assessComponentRecipe } from './assessComponentRecipe.js';
import { assessContainerFit } from './assessContainerFit.js';
import { assessDensitySelection } from './assessDensitySelection.js';
import { assessNestedRadius } from './assessNestedRadius.js';
import { assessStateStability } from './assessStateStability.js';
import { assessTargetComfort } from './assessTargetComfort.js';
import { assessTargetSeparation } from './assessTargetSeparation.js';
import { parseDesignGeometryMeasurements } from './parseDesignGeometryMeasurements.js';
import { validateDesignGeometryPolicy } from './validateDesignGeometryPolicy.js';

interface Definition {
  readonly id: DesignGeometryRuleId;
  readonly severity: 'error' | 'warning';
  readonly assess: (
    observation: DesignGeometryObservation,
    policy: DesignGeometryPolicy,
  ) => DesignGeometryAssessment;
}

const definitions: readonly Definition[] = [
  { assess: assessComponentRecipe, id: 'design.geometry.component-recipe', severity: 'error' },
  { assess: assessStateStability, id: 'design.geometry.state-stability', severity: 'error' },
  { assess: assessNestedRadius, id: 'design.geometry.nested-radius', severity: 'warning' },
  { assess: assessDensitySelection, id: 'design.density.selection', severity: 'error' },
  { assess: assessTargetComfort, id: 'design.interaction.target-comfort', severity: 'warning' },
  { assess: assessTargetSeparation, id: 'design.interaction.target-separation', severity: 'error' },
  { assess: assessContainerFit, id: 'design.responsive.container-fit', severity: 'error' },
];

/*** Creates the geometry rules; without a trusted policy every rule stays incomplete. */
export function createDesignGeometryRules(
  policy?: DesignGeometryPolicy,
): readonly Rule<DesignContext>[] {
  if (policy !== undefined) validateDesignGeometryPolicy(policy);
  return definitions.map((definition) => ({
    defaultSeverity: definition.severity,
    dependencies: [],
    evaluate: ({ context, scope }) => evaluate(context.facts, definition, scope, policy),
    identity: { id: definition.id, version: '1.0.0' },
    requiredCapabilities: ['dom.layout'],
    summary: `Evaluate ${definition.id} from measurements against the trusted geometry policy.`,
  }));
}

/*** Fails on any proven violation and passes only when every observation is complete. */
function evaluate(
  facts: readonly FactEnvelope[],
  definition: Definition,
  scope: RuleScope,
  policy: DesignGeometryPolicy | undefined,
): RuleEvaluationOutcome {
  const matches = facts.filter(
    (fact) =>
      fact.kind === 'design.geometry.measurements' &&
      fact.scope.id === scope.id &&
      fact.scope.kind === scope.kind,
  );
  const [fact] = matches;
  if (policy === undefined || matches.length !== 1 || fact.status !== 'available') {
    return { findings: [], status: 'INCOMPLETE' };
  }
  const assessed = (parseDesignGeometryMeasurements(fact.value) ?? [])
    .filter((observation) => observation.kind === definition.id)
    .map((observation) => ({ assessment: definition.assess(observation, policy), observation }));
  const findings = assessed.flatMap(({ assessment, observation }) =>
    assessment.violations.map((violation) => ({
      evidence: {
        actual: violation.actual,
        context: { ...observation.context },
        correction: violation.correction,
        expected: violation.expected,
        factId: fact.id,
        relationship: violation.relationship,
      },
      message: `${observation.subjectId}: ${violation.relationship}; actual ${violation.actual}, expected ${violation.expected}. ${violation.correction}`,
      ruleId: definition.id,
      severity: definition.severity,
      subjects: [{ id: observation.subjectId, kind: scope.kind }],
    })),
  );
  if (findings.length > 0) return { findings, status: 'FAIL' };
  const complete = assessed.length > 0 && assessed.every((item) => item.assessment.complete);
  return { findings: [], status: complete ? 'PASS' : 'INCOMPLETE' };
}
