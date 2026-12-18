import { expect, test } from 'bun:test';

import { layoutNode } from '../../../test/fixtures/websiteAuthoredLayout';

import { componentCandidates } from './websiteStructureCompositeProps.ts';
import { assembleWebsiteStructureUiNode } from './websiteStructureProjection.ts';

test('preserves exact heading and link typography without deriving visual heading semantics', () => {
  const typography = layoutNode({ fontStyle: 'italic', fontWeight: '600', textAlign: 'center' });
  const heading = { ...typography, dom: { ...typography.dom, tagName: 'h4' } };
  const subtitle = { ...typography, dom: { ...typography.dom, tagName: 'span' } };

  expect(componentCandidates(heading, 'Heading', [])).toEqual({
    align: 'center',
    italic: true,
    level: 4,
    weight: 'semiBold',
  });
  expect(componentCandidates(subtitle, 'Heading', [])).not.toHaveProperty('level');
  expect(componentCandidates(typography, 'Link', [])).toEqual({ weight: 'semiBold' });
});

test('preserves published divider and icon evidence without fabricating a source', () => {
  const divider = layoutNode({ borderColor: 'rgb(10, 20, 30)', borderWidth: '2px' });
  const icon = {
    ...layoutNode({ color: 'rgb(1, 2, 3)' }, { height: 24, width: 24 }),
    media: [
      {
        alt: null,
        assetId: 'asset:icon',
        kind: 'image' as const,
        sourceRef: 'icon',
        url: 'https://example.test/icon.svg',
      },
    ],
  };

  expect(componentCandidates(divider, 'Divider', [])).toEqual({
    color: 'rgb(10, 20, 30)',
    thickness: 2,
  });
  expect(componentCandidates(icon, 'Icon', [])).toEqual({ color: 'rgb(1, 2, 3)', size: 24 });
  expect(assembleWebsiteStructureUiNode(icon, 'Icon', [], [], new Map())).toEqual([
    {
      id: icon.sourceRef,
      props: { color: 'rgb(1, 2, 3)', size: 24, source: { mediaId: 'asset:icon' } },
      type: 'Icon',
    },
  ]);
});
