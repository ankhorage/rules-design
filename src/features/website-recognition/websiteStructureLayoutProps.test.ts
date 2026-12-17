import { expect, test } from 'bun:test';

import type { WebsiteComputedCss, WebsiteObservedNode } from '@ankhorage/contracts/website';

import { createDocument } from '../../../test/fixtures/websiteRecognition';

import { websiteStructureLayoutProps } from './websiteStructureLayoutProps.ts';

const [baseNode] = createDocument('static').pages[0].nodes;
const [baseObservation] = baseNode.observations;
const { css: baseCss } = baseObservation;
if (baseCss === null) throw new Error('Fixture node must carry computed CSS.');

test('does not project the initial flex-direction of a block container as a row layout', () => {
  const props = websiteStructureLayoutProps(
    layoutNode({ alignItems: 'center', display: 'block', flexDirection: 'row' }),
  );

  expect(props).not.toHaveProperty('direction');
  expect(props).not.toHaveProperty('align');
  expect(props).not.toHaveProperty('justify');
});

test('projects direction and alignment of genuine flex containers', () => {
  const row = websiteStructureLayoutProps(
    layoutNode({ alignItems: 'center', display: 'flex', flexDirection: 'row' }),
  );
  const column = websiteStructureLayoutProps(
    layoutNode({
      display: 'inline-flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
    }),
  );

  expect(row).toMatchObject({ align: 'center', direction: 'row' });
  expect(column).toMatchObject({ direction: 'column', justify: 'space-between' });
});

test('keeps grid alignment without a flex direction', () => {
  const props = websiteStructureLayoutProps(
    layoutNode({ alignItems: 'center', display: 'grid', flexDirection: 'row', gap: '24px' }),
  );

  expect(props).toMatchObject({ align: 'center', gap: '24px' });
  expect(props).not.toHaveProperty('direction');
});

test('does not turn measured viewport geometry of a flow container into fixed dimensions', () => {
  const props = websiteStructureLayoutProps(
    layoutNode({ display: 'block' }, { height: 2422, width: 1440 }),
  );

  expect(props).not.toHaveProperty('width');
  expect(props).not.toHaveProperty('height');
});

test('keeps the measured rendered size of image media', () => {
  const image = {
    ...layoutNode({ display: 'block' }, { height: 100, width: 300 }),
    media: mediaOf('image'),
  };

  expect(websiteStructureLayoutProps(image)).toMatchObject({ height: 100, width: 300 });
});

/*** Creates an observed node whose first available observation carries the given layout evidence. */
function layoutNode(
  css: Partial<WebsiteComputedCss>,
  rect: { readonly height: number; readonly width: number } = { height: 10, width: 10 },
): WebsiteObservedNode {
  return {
    ...baseNode,
    media: [],
    observations: [
      { ...baseObservation, css: Object.assign({}, baseCss, css), rect: { ...rect, x: 0, y: 0 } },
    ],
  };
}

/*** Creates one media reference of the given kind. */
function mediaOf(kind: 'image'): WebsiteObservedNode['media'] {
  return [
    { alt: null, assetId: null, kind, sourceRef: 'media:test', url: 'https://example.test/a.png' },
  ];
}
