import { expect, test } from 'bun:test';

import { layoutNode } from '../../../test/fixtures/websiteAuthoredLayout';

import { recognizeWebsiteStructureProps } from './recognizeWebsiteStructureProps.ts';

test('retains source-backed typography and spacing evidence with structural properties', () => {
  const node = layoutNode({
    borderRadius: '7px',
    color: 'rgb(217, 51, 58)',
    fontFamily: 'Inter',
    fontSize: '18px',
    fontWeight: '600',
    letterSpacing: '0.02em',
    lineHeight: '24px',
    textAlign: 'center',
  });
  const properties = new Map(
    recognizeWebsiteStructureProps(node).map((property) => [property.name, property]),
  );

  expect(properties.get('color')).toMatchObject({ originalValues: ['rgb(217, 51, 58)'] });
  expect(properties.get('fontFamily')).toMatchObject({ value: 'Inter' });
  expect(properties.get('fontSize')).toMatchObject({ value: '18px' });
  expect(properties.get('fontWeight')).toMatchObject({ value: '600' });
  expect(properties.get('letterSpacing')).toMatchObject({ value: '0.02em' });
  expect(properties.get('lineHeight')).toMatchObject({ value: '24px' });
  expect(properties.get('textAlign')).toMatchObject({ value: 'center' });
  expect(properties.get('borderRadius')).toMatchObject({ value: '7px' });
});
