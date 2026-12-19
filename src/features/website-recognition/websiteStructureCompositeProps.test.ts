import { expect, test } from 'bun:test';

import {
  authoredNode,
  authoredValue,
  layoutNode,
} from '../../../test/fixtures/websiteAuthoredLayout';

import { componentCandidates } from './websiteStructureCompositeProps.ts';
import { consumesDescendantContent } from './websiteStructureContentConsumption.ts';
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

test('preserves published divider and SVG icon evidence without fabricating a source', () => {
  const divider = authoredNode(
    { borderColor: 'rgb(10, 20, 30)', borderWidth: '2px', position: 'relative' },
    {},
    { height: 2, width: 320 },
  );
  const dividerWithAuthoredBorder = withAuthoredDivider(divider);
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

  expect(componentCandidates(dividerWithAuthoredBorder, 'Divider', [])).toEqual({
    color: 'rgb(10, 20, 30)',
    position: 'relative',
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

test('keeps source leaves when title-and-description composites would lose heading or line-break semantics', () => {
  const heading = { ...layoutNode({}), dom: { ...layoutNode({}).dom, tagName: 'h3' } };
  const lineBreak = { ...layoutNode({}), dom: { ...layoutNode({}).dom, tagName: 'br' } };

  expect(consumesDescendantContent('SectionHeader', { title: 'Heading' }, [heading])).toBe(false);
  expect(consumesDescendantContent('Hero', { title: 'Heading' }, [lineBreak])).toBe(false);
});

function withAuthoredDivider(node: ReturnType<typeof authoredNode>) {
  return {
    ...node,
    observations: node.observations.map((observation) => ({
      ...observation,
      authored: observation.authored && {
        ...observation.authored,
        divider: {
          color: authoredValue('rgb(10, 20, 30)'),
          style: authoredValue('solid'),
          width: authoredValue('2px'),
        },
      },
    })),
  };
}
