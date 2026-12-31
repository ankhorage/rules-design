import { expect, test } from 'bun:test';

import { evaluateRules } from '@ankhorage/rules';

import { completeResponsiveFact } from '../../../test/fixtures/responsiveFact.ts';

import { createResponsiveRules } from './createResponsiveRules.ts';

const scope = { id: 'page:/fixture', kind: 'page' };

function statusWith(extra: Record<string, unknown>) {
  const fact = completeResponsiveFact();
  const value = JSON.parse(JSON.stringify(fact.value)) as {
    viewports: { elements: Record<string, unknown>[] }[];
  };
  value.viewports.forEach((viewport) =>
    viewport.elements
      .filter((element) => element.kind === 'control')
      .forEach((element) => Object.assign(element, extra)),
  );
  return evaluateRules(
    { facts: [{ ...fact, value: JSON.parse(JSON.stringify(value)) as typeof fact.value }] },
    createResponsiveRules(),
    {
      capabilities: ['viewport.layout', 'viewport.matrix'],
      scope,
      selection: { rootRuleIds: ['design.responsive.touch-target'] },
    },
  ).results[0]?.status;
}

test('judges the effective hit region and honors only evidenced exceptions', () => {
  const small = { hitBounds: { height: 20, width: 20 } };

  expect(statusWith({})).toBe('PASS');
  expect(statusWith(small)).toBe('FAIL');
  expect(statusWith({ ...small, targetExceptionBasis: 'inline link' })).toBe('PASS');
});
