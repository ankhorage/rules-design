import { expect, test } from 'bun:test';

import type { WebsiteSchemeDependence } from '@ankhorage/contracts/website';

import { authoredNode, authoredValue } from '../../../test/fixtures/websiteAuthoredLayout';

import { websiteStructureDividerProps } from './websiteStructureDividerProps';
import { websiteStructureLayoutProps } from './websiteStructureLayoutProps';

const declaration = authoredValue('var(--surface)', null, {
  condition: null,
  status: 'resolved',
  value: '#ffffff',
});

const withoutProof: readonly (undefined | WebsiteSchemeDependence)[] = [
  undefined,
  { status: 'dependent' },
  { reason: 'redefinition', status: 'unproven' },
  { reason: 'uninspectable', status: 'unproven' },
  { reason: 'unresolved', status: 'unproven' },
];

test.each(withoutProof)('projects no theme background under the verdict %o', (verdict) => {
  expect(background(verdict)).not.toHaveProperty('bg');
});

test.each(withoutProof)('keeps the source line color unless dependent: %o', (verdict) => {
  expect(line(verdict)).toEqual({
    ...(verdict?.status === 'dependent' ? {} : { color: '#ffffff' }),
    orientation: 'horizontal',
    thickness: 1,
  });
});

test('projects a theme background and line color proven invariant', () => {
  expect(background({ status: 'invariant' })).toMatchObject({ bg: '#ffffff' });
  expect(line({ status: 'invariant' })).toMatchObject({ color: '#ffffff' });
});

/*** Projects a themed surface carrying one scheme verdict. */
function background(scheme: undefined | WebsiteSchemeDependence) {
  return websiteStructureLayoutProps(
    authoredNode({ backgroundColor: 'rgb(255, 255, 255)' }, {}, undefined, {
      declaration,
      kind: 'theme',
      reference: '--surface',
      ...(scheme === undefined ? {} : { scheme }),
    }),
  );
}

/*** Projects a themed top line carrying one scheme verdict. */
function line(scheme: undefined | WebsiteSchemeDependence) {
  const node = authoredNode({}, {});
  const color = { ...declaration, ...(scheme === undefined ? {} : { scheme }) };
  const top = { color, style: authoredValue('solid'), width: authoredValue('1px') };
  return websiteStructureDividerProps({
    ...node,
    observations: node.observations.map((observation) => ({
      ...observation,
      authored: observation.authored && {
        ...observation.authored,
        divider: { ...observation.authored.divider, sides: { top } },
      },
    })),
  });
}
