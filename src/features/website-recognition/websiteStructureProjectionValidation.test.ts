import { expect, test } from 'bun:test';

import type { SerializableValue } from '@ankhorage/contracts';
import { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';

import { matchesCanonicalPropSchema } from './websiteStructureProjectionValidation.ts';

const swatch = { alpha: 0.5, color: 'brand', step: 500 };

test('keeps observed paint literals, including alpha, out of role-only colors', () => {
  expect(accepts('Divider', 'color', 'rgba(10, 20, 30, 0.5)')).toBe(true);
  expect(accepts('Heading', 'color', 'rgba(10, 20, 30, 0.5)')).toBe(false);
  expect(accepts('Heading', 'color', 'primary')).toBe(true);
});

test('rejects structured colors that have no color definition', () => {
  expect(accepts('Divider', 'color', swatch)).toBe(false);
  expect(accepts('Divider', 'color', { kind: 'explicit', value: 'red' })).toBe(false);
});

test('validates nested color values through item and element schemas', () => {
  const layers = (color: SerializableValue) => [{ colors: ['#fff', color], type: 'gradient' }];

  expect(accepts('View', 'backgroundLayers', layers('rgb(0, 0, 0)'))).toBe(true);
  expect(accepts('View', 'backgroundLayers', layers(swatch))).toBe(false);
  expect(accepts('View', 'backgroundLayers', [{ type: 'color', unpublished: 'red' }])).toBe(false);
});

test('validates discriminated values through their published definitions', () => {
  const column = (color: string) => [
    { accessor: 'name', cell: { actionId: 'open', color, kind: 'action', label: 'name' } },
  ];

  expect(accepts('DataTable', 'columns', column('primary'))).toBe(true);
  expect(accepts('DataTable', 'columns', column('#000000'))).toBe(false);
});

test('validates every entry of a responsive value', () => {
  expect(accepts('View', 'gap', { base: '8px', lg: 16 })).toBe(true);
  expect(accepts('View', 'gap', { base: '8px', lg: true })).toBe(false);
});

/*** Validates a value against one published component prop. */
function accepts(type: string, prop: string, value: SerializableValue): boolean {
  const component = Object.values(ZORA_COMPONENT_META).find((meta) => meta.name === type);
  const schema = Object.entries(component?.props ?? {}).find(([name]) => name === prop)?.[1];
  if (schema === undefined) throw new Error(`Unpublished prop ${type}.${prop}.`);
  return matchesCanonicalPropSchema([], value, schema);
}
