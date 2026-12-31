import { expect, test } from 'bun:test';

import type { AvailableFactEnvelope } from '@ankhorage/contracts/rules';
import { evaluateRules } from '@ankhorage/rules';
import {
  compileZoraTheme,
  createZoraThemeConfig,
  resolveZoraGeometryPolicy,
  zoraDefaultTheme,
} from '@ankhorage/zora/theme';

import { createDesignGeometryRules } from './createDesignGeometryRules.ts';
import { resolveDesignGeometryPolicy } from './resolveDesignGeometryPolicy.ts';

const theme = compileZoraTheme(createZoraThemeConfig(zoraDefaultTheme)).light.surfaceTheme;
const policy = resolveDesignGeometryPolicy(theme);
const owner = resolveZoraGeometryPolicy(theme);
const ruleId = 'design.geometry.component-recipe';

/*** Evaluates one measured button against the resolved policy. */
function status(measured: Readonly<Record<string, number>>) {
  const scope = { id: 'page', kind: 'page' };
  const fact: AvailableFactEnvelope = {
    contentHash: 'sha256:geometry',
    id: 'geometry',
    kind: 'design.geometry.measurements',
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
        {
          kind: ruleId,
          subjectId: 'subject',
          value: { measured: { ...measured }, role: 'button', size: 'm', sizeSource: 'default' },
        },
      ],
      schemaVersion: 1,
    },
  };
  return evaluateRules({ facts: [fact] }, createDesignGeometryRules(policy), {
    capabilities: ['dom.layout'],
    scope,
    selection: { rootRuleIds: [ruleId] },
  }).results[0]?.status;
}

test('adds only the Rules-Design tolerance to the ZORA-owned policy', () => {
  expect(policy).toEqual({ ...owner, tolerance: 0.5 });
});

test('judges measurements against the resolved recipe without passing missing evidence', () => {
  const recipe = owner.components.button.sizes?.m ?? {};
  const measured = Object.fromEntries(
    Object.entries(recipe).map(([name, { equals, min }]) => [name, equals ?? min ?? 0]),
  );
  const { height = 0, ...withoutHeight } = measured;

  expect(status(measured)).toBe('PASS');
  expect(status({ ...measured, height: height - 0.5 })).toBe('PASS');
  expect(status({ ...measured, height: height - 1 })).toBe('FAIL');
  expect(status(withoutHeight)).toBe('INCOMPLETE');
});
