import { expect, test } from 'bun:test';

import type { AvailableFactEnvelope } from '@ankhorage/contracts/rules';
import { evaluateRules } from '@ankhorage/rules';

import type { DesignGeometryPolicy, DesignGeometryRuleId } from '../../types/geometry.ts';

import { createDesignGeometryRules } from './createDesignGeometryRules.ts';

const policy: DesignGeometryPolicy = {
  components: {
    button: {
      defaultSize: 'm',
      dimensions: { radius: { equals: 8 } },
      sizes: {
        l: { height: { min: 48 }, iconSize: { equals: 20 } },
        m: { height: { min: 40 }, iconSize: { equals: 18 } },
      },
    },
    card: {
      densities: {
        comfortable: { dimensions: { padding: { equals: 16 } } },
        compact: { dimensions: { padding: { equals: 12 } } },
      },
    },
  },
  gutters: [
    { inline: 16, minWidth: 0 },
    { inline: 24, minWidth: 768 },
  ],
  spacing: { m: 16, s: 8 },
  targets: { comfort: 48, fineComfort: 28, floor: 24 },
  tolerance: 0.5,
  version: 1,
};
const scope = { id: 'page', kind: 'page' };

function run(
  ruleId: DesignGeometryRuleId,
  value: Record<string, unknown>,
  context: Record<string, number | string> = {},
  trusted: DesignGeometryPolicy | undefined = policy,
) {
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
    value: JSON.parse(
      JSON.stringify({
        observations: [{ context, kind: ruleId, subjectId: 'subject', value }],
        schemaVersion: 1,
      }),
    ) as AvailableFactEnvelope['value'],
  };
  return evaluateRules({ facts: [fact] }, createDesignGeometryRules(trusted), {
    capabilities: ['dom.layout'],
    scope,
    selection: { rootRuleIds: [ruleId] },
  });
}

const recipe = 'design.geometry.component-recipe';
const button = (size: string, sizeSource: string, height: number, iconSize = 18) => ({
  measured: { height, iconSize, radius: 8 },
  role: 'button',
  size,
  sizeSource,
});
const status = (...args: Parameters<typeof run>) => run(...args).results[0]?.status;

test('separates a wrong semantic default from an explicit large control', () => {
  expect(status(recipe, button('m', 'default', 44))).toBe('PASS');
  expect(status(recipe, button('l', 'explicit', 48, 20))).toBe('PASS');
  expect(status(recipe, button('l', 'default', 48, 20))).toBe('FAIL');
});

test('reports subject, context, actual and expected for a recipe violation', () => {
  const result = run(recipe, button('m', 'default', 32), { availableWidth: 320 });

  expect(result.findings[0]?.evidence).toMatchObject({
    actual: 32,
    context: { availableWidth: 320 },
    expected: 'at least 40',
  });
});

test('selects density-dependent recipes and stays incomplete without density or policy', () => {
  const card = { measured: { padding: 12 }, role: 'card' };

  expect(status(recipe, card, { density: 'compact' })).toBe('PASS');
  expect(status(recipe, card, { density: 'comfortable' })).toBe('FAIL');
  expect(status(recipe, card)).toBe('INCOMPLETE');
});

test('never passes without a trusted policy, evidence, or a known role', () => {
  const rules = createDesignGeometryRules();
  const result = evaluateRules({ facts: [] }, rules, { capabilities: ['dom.layout'], scope });

  expect(result.results.every((entry) => entry.status === 'INCOMPLETE')).toBe(true);
  expect(status(recipe, { measured: {}, role: 'unknown' })).toBe('INCOMPLETE');
});

test('detects state layout shift and nested radius crowding', () => {
  const states = (height: number) => ({
    states: [
      { height: 40, state: 'rest', width: 80 },
      { height, state: 'selected', width: 80 },
    ],
  });

  expect(status('design.geometry.state-stability', states(40))).toBe('PASS');
  expect(status('design.geometry.state-stability', states(42))).toBe('FAIL');
  expect(
    status('design.geometry.nested-radius', { childRadius: 16, inset: 8, outerRadius: 16 }),
  ).toBe('FAIL');
});

test('rejects width-driven and mixed density selection', () => {
  const rule = 'design.density.selection';
  const context = { density: 'compact' };

  expect(status(rule, { peerDensities: ['compact'], selector: 'prop' }, context)).toBe('PASS');
  expect(status(rule, { peerDensities: [], selector: 'viewport' }, context)).toBe('FAIL');
  expect(status(rule, { peerDensities: ['comfortable'], selector: 'prop' }, context)).toBe('FAIL');
  expect(status(rule, { selector: 'prop' }, context)).toBe('INCOMPLETE');
});

test('requires actual hit bounds and applies the input-specific target', () => {
  const rule = 'design.interaction.target-comfort';
  const hit = { hitBounds: { height: 32, width: 32 } };

  expect(status(rule, hit, { inputMethod: 'fine' })).toBe('PASS');
  expect(status(rule, hit, { inputMethod: 'mixed' })).toBe('FAIL');
  expect(status(rule, { visualBounds: { height: 48, width: 48 } })).toBe('INCOMPLETE');
  expect(status(rule, { ...hit, exceptionBasis: 'inline link in a sentence' })).toBe('PASS');
});

test('detects overlapping and clipped hit regions', () => {
  const rule = 'design.interaction.target-separation';
  const target = (id: string, x: number, clipBounds: unknown = null) => ({
    actionId: id,
    clipBounds,
    hitBounds: { height: 48, width: 48, x, y: 0 },
    id,
  });

  expect(status(rule, { targets: [target('a', 0), target('b', 48)] })).toBe('PASS');
  expect(status(rule, { targets: [target('a', 0), target('b', 40)] })).toBe('FAIL');
  expect(status(rule, { targets: [target('a', 0, { height: 20, width: 48, x: 0, y: 0 })] })).toBe(
    'FAIL',
  );
  expect(status(rule, { targets: [{ ...target('a', 0), clipBounds: undefined }] })).toBe(
    'INCOMPLETE',
  );
});

test('judges the available container width rather than the viewport', () => {
  const rule = 'design.responsive.container-fit';
  const region = { containerKind: 'region', requiredWidth: 400, scrollWidth: 320 };

  expect(status(rule, { ...region, twoDimensional: false }, { availableWidth: 400 })).toBe('PASS');
  expect(status(rule, { ...region, twoDimensional: false }, { availableWidth: 320 })).toBe('FAIL');
  expect(status(rule, { ...region, twoDimensional: false })).toBe('INCOMPLETE');
  expect(
    status(
      rule,
      {
        containerKind: 'page',
        gutterEnd: 16,
        gutterStart: 16,
        scrollWidth: 800,
        twoDimensional: false,
      },
      { availableWidth: 800 },
    ),
  ).toBe('FAIL');
});
