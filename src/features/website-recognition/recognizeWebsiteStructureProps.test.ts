import { expect, test } from 'bun:test';

import {
  authoredNode,
  authoredValue,
  layoutNode,
} from '../../../test/fixtures/websiteAuthoredLayout';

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

test('retains a border authored on the top edge only, and nothing for other sides', () => {
  const side = {
    color: authoredValue('rgb(62, 72, 88)'),
    style: authoredValue('solid'),
    width: authoredValue('1px'),
  };
  const unpainted = { ...side, width: authoredValue('0px') };
  type Sides = Partial<Record<'bottom' | 'left' | 'right' | 'top', typeof side>>;
  const bordered = (sides: Sides) => {
    const node = authoredNode({}, {});
    return {
      ...node,
      observations: node.observations.map((observation) => ({
        ...observation,
        authored: observation.authored && {
          ...observation.authored,
          divider: { ...observation.authored.divider, sides },
        },
      })),
    };
  };
  const values = (node: ReturnType<typeof bordered>) =>
    Object.fromEntries(
      recognizeWebsiteStructureProps(node)
        .filter(({ name }) => name.startsWith('borderTop'))
        .map(({ name, value }) => [name, value]),
    );

  expect(values(bordered({ top: side }))).toEqual({
    borderTopColor: 'rgb(62, 72, 88)',
    borderTopWidth: '1px',
  });
  expect(
    values(bordered({ bottom: unpainted, left: unpainted, right: unpainted, top: side })),
  ).toEqual({ borderTopColor: 'rgb(62, 72, 88)', borderTopWidth: '1px' });
  expect(values(bordered({ bottom: side }))).toEqual({});
  expect(values(bordered({ bottom: side, top: side }))).toEqual({});
});
