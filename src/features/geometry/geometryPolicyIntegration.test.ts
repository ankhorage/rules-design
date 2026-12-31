import { expect, test } from 'bun:test';

import type { AvailableFactEnvelope } from '@ankhorage/contracts/rules';
import { evaluateRules } from '@ankhorage/rules';

import { observation, typographyPolicy } from '../../../test/fixtures/typographyRuleFacts.ts';
import { createSpacingProximityRuleSet } from '../spacing-proximity/createSpacingProximityRuleSet.ts';
import { createTypographyRuleSet } from '../typography/createTypographyRuleSet.ts';

test('judges section gaps against the trusted spacing scale, not adapter values', () => {
  const scope = { id: 'component', kind: 'component' };
  const fact: AvailableFactEnvelope = {
    contentHash: 'sha256:spacing',
    id: 'spacing',
    kind: 'design.spacing-proximity.measurements',
    provenance: {
      collectedAt: '2026-12-31T00:00:00.000Z',
      producer: { id: 'fixture', version: '1' },
      source: { id: 'fixture', revision: null },
    },
    schemaVersion: 1,
    scope: {
      ...scope,
      target: { kind: 'application', projectId: 'p', targetId: 't', tenantId: 'x' },
    },
    status: 'available',
    value: {
      observations: [
        { kind: 'design.spacing.section-gap', value: { gaps: [20], permittedValues: [20] } },
      ],
      schemaVersion: 2,
    },
  };
  const result = evaluateRules(
    { facts: [fact] },
    createSpacingProximityRuleSet({ spacing: { m: 16 } }).rules,
    {
      capabilities: ['dom.layout'],
      scope,
      selection: { rootRuleIds: ['design.spacing.section-gap'] },
    },
  );

  expect(result.results[0]?.status).toBe('FAIL');
});

test('checks typography against the approved pair of its visual role', () => {
  const { rules } = createTypographyRuleSet({
    ...typographyPolicy,
    visualRoles: { body: [{ fontSize: 16, lineHeight: 30 }] },
  });
  const evaluate = (fact: ReturnType<typeof observation>) =>
    evaluateRules({ facts: [fact] }, rules, {
      capabilities: ['design.typography-facts'],
      scope: { id: 'page', kind: 'page' },
      selection: { rootRuleIds: ['design.typography.line-height'] },
    }).results[0]?.status;

  expect(evaluate(observation('body', { lineHeight: 30 }))).toBe('PASS');
  expect(evaluate(observation('body', { lineHeight: 20 }))).toBe('FAIL');
  expect(evaluate(observation('body', { responsiveRole: 'unmapped' }))).toBe('INCOMPLETE');
});
