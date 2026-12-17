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

test('does not project a surface that only repeats its parent background', () => {
  const parent = layoutNode({ backgroundColor: 'rgb(255, 255, 255)' });
  const child = childOf(
    parent,
    { backgroundColor: 'rgb(255, 255, 255)' },
    { height: 20, width: 20 },
  );
  const owned = childOf(parent, { backgroundColor: 'rgb(217, 51, 58)' }, { height: 20, width: 20 });

  expect(websiteStructureLayoutProps(child, [], parent)).not.toHaveProperty('bg');
  expect(websiteStructureLayoutProps(owned, [], parent)).toMatchObject({
    bg: 'rgb(217, 51, 58)',
  });
});

test('splits a nonuniform computed gap into axis-specific spacing instead of a shorthand string', () => {
  const props = websiteStructureLayoutProps(
    layoutNode({ display: 'flex', flexDirection: 'row', gap: '0px 60px' }),
  );

  expect(props).toMatchObject({ columnGap: '60px', rowGap: '0px' });
  expect(props).not.toHaveProperty('gap');
  expect(props).not.toHaveProperty('colGap');
});

test('keeps a uniform or single-axis gap canonical and drops unresolved axes', () => {
  expect(
    websiteStructureLayoutProps(layoutNode({ display: 'flex', gap: '24px 24px' })),
  ).toMatchObject({
    gap: '24px',
  });
  const single = websiteStructureLayoutProps(layoutNode({ display: 'flex', gap: 'normal 16px' }));

  expect(single).toMatchObject({ columnGap: '16px' });
  expect(single).not.toHaveProperty('rowGap');
  expect(
    websiteStructureLayoutProps(layoutNode({ display: 'flex', gap: 'normal' })),
  ).not.toHaveProperty('gap');
});

test('names the grid column axis colGap for grid containers', () => {
  expect(
    websiteStructureLayoutProps(layoutNode({ display: 'grid', gap: '8px 32px' })),
  ).toMatchObject({ colGap: '32px', rowGap: '8px' });
  expect(
    websiteStructureLayoutProps(layoutNode({ display: 'grid', gap: '8px 32px' })),
  ).not.toHaveProperty('columnGap');
});

test('does not project an inert gap on block flow', () => {
  expect(
    websiteStructureLayoutProps(layoutNode({ display: 'block', gap: '40px' })),
  ).not.toHaveProperty('gap');
});

test('projects flex wrapping and logical alignment keywords of flex containers', () => {
  const props = websiteStructureLayoutProps(
    layoutNode({
      alignItems: 'start',
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'end',
    }),
  );

  expect(props).toMatchObject({ align: 'flex-start', justify: 'flex-end', wrap: 'wrap' });
  expect(
    websiteStructureLayoutProps(layoutNode({ display: 'flex', flexWrap: 'wrap-reverse' })),
  ).not.toHaveProperty('wrap');
  expect(
    websiteStructureLayoutProps(layoutNode({ display: 'block', flexWrap: 'wrap' })),
  ).not.toHaveProperty('wrap');
});

test('retains the proportional share of a flex item that flex: <n> represents exactly', () => {
  const item = websiteStructureLayoutProps(
    layoutNode({ display: 'block', flexBasis: '0%', flexGrow: '2', flexShrink: '1' }),
  );

  expect(item).toMatchObject({ flex: 2 });
});

test('does not invent a flex share from initial, fixed or content-based flex values', () => {
  const initial = layoutNode({
    display: 'block',
    flexBasis: 'auto',
    flexGrow: '0',
    flexShrink: '1',
  });
  const fixed = layoutNode({
    display: 'block',
    flexBasis: '480px',
    flexGrow: '0',
    flexShrink: '0',
  });
  const contentBased = layoutNode({ display: 'block', flexBasis: 'auto', flexGrow: '1' });

  for (const node of [initial, fixed, contentBased]) {
    expect(websiteStructureLayoutProps(node)).not.toHaveProperty('flex');
    expect(websiteStructureLayoutProps(node)).not.toHaveProperty('width');
  }
});

test('counts resolved grid columns but not unresolved templates', () => {
  expect(
    websiteStructureLayoutProps(
      layoutNode({ display: 'grid', gridTemplateColumns: '300px 300px 300px' }),
    ),
  ).toMatchObject({ cols: 3 });
  expect(
    websiteStructureLayoutProps(layoutNode({ display: 'grid', gridTemplateColumns: 'none' })),
  ).not.toHaveProperty('cols');
  expect(
    websiteStructureLayoutProps(
      layoutNode({ display: 'block', gridTemplateColumns: '300px 300px' }),
    ),
  ).not.toHaveProperty('cols');
});

test('reproduces the hero row and the nested footer row without fixed container sizes', () => {
  const hero = websiteStructureLayoutProps(
    layoutNode(
      { alignItems: 'center', display: 'flex', flexDirection: 'row', gap: '0px 60px' },
      { height: 640, width: 1200 },
    ),
  );
  const footerRow = websiteStructureLayoutProps(
    layoutNode(
      { display: 'flex', flexDirection: 'row', justifyContent: 'space-between' },
      { height: 24, width: 380 },
    ),
  );

  expect(hero).toMatchObject({ align: 'center', columnGap: '60px', direction: 'row' });
  expect(footerRow).toMatchObject({ direction: 'row', justify: 'space-between' });
  for (const props of [hero, footerRow]) {
    expect(props).not.toHaveProperty('width');
    expect(props).not.toHaveProperty('height');
  }
});

test('drops a column alignment that every full-width child makes inert', () => {
  const column = layoutNode(
    { alignItems: 'center', display: 'flex', flexDirection: 'column', justifyContent: 'center' },
    { height: 300, width: 1200 },
  );
  const row = childOf(
    column,
    { display: 'flex', flexDirection: 'row' },
    { height: 40, width: 1200 },
  );

  const props = websiteStructureLayoutProps(column, [row]);

  expect(props).toMatchObject({ direction: 'column', justify: 'center' });
  expect(props).not.toHaveProperty('align');
});

test('keeps a column alignment when a child is narrower than the container', () => {
  const column = layoutNode(
    { alignItems: 'center', display: 'flex', flexDirection: 'column' },
    { height: 300, width: 1200 },
  );
  const narrow = childOf(column, { display: 'block' }, { height: 40, width: 600 });
  const full = childOf(column, { display: 'block' }, { height: 40, width: 1200 });

  expect(websiteStructureLayoutProps(column, [full, narrow])).toMatchObject({ align: 'center' });
  expect(websiteStructureLayoutProps(column, [])).toMatchObject({ align: 'center' });
});

test('measures the fill against the content box and ignores out-of-flow children', () => {
  const column = layoutNode(
    {
      alignItems: 'center',
      display: 'flex',
      flexDirection: 'column',
      padding: { bottom: '0px', left: '10px', right: '10px', top: '0px' },
    },
    { height: 300, width: 1220 },
  );
  const full = childOf(column, { display: 'block' }, { height: 40, width: 1200 });
  const overlay = childOf(
    column,
    { display: 'block', position: 'absolute' },
    { height: 5, width: 40 },
  );

  expect(websiteStructureLayoutProps(column, [full, overlay])).not.toHaveProperty('align');
});

test('keeps a column alignment when full-width evidence is missing or unpaired', () => {
  const column = layoutNode(
    { alignItems: 'center', display: 'flex', flexDirection: 'column' },
    { height: 300, width: 1200 },
  );
  const full = childOf(column, { display: 'block' }, { height: 40, width: 1200 });
  const [observation] = full.observations;
  const unmeasured = { ...full, observations: [] };
  const otherViewport = { ...full, observations: [{ ...observation, viewportId: 'other' }] };
  const otherState = { ...full, observations: [{ ...observation, stateId: 'other' }] };

  for (const child of [unmeasured, otherViewport, otherState]) {
    expect(websiteStructureLayoutProps(column, [child])).toMatchObject({ align: 'center' });
  }
});

test('keeps a column alignment when only some viewports prove the fill', () => {
  const column = layoutNode(
    { alignItems: 'center', display: 'flex', flexDirection: 'column' },
    { height: 300, width: 1200 },
  );
  const full = childOf(column, { display: 'block' }, { height: 40, width: 1200 });
  const [observation] = full.observations;
  const [columnObservation] = column.observations;
  const responsiveColumn = {
    ...column,
    observations: [columnObservation, { ...columnObservation, viewportId: 'mobile' }],
  };
  const narrowOnMobile = {
    ...full,
    observations: [
      observation,
      { ...observation, rect: { height: 40, width: 300, x: 0, y: 0 }, viewportId: 'mobile' },
    ],
  };

  expect(websiteStructureLayoutProps(responsiveColumn, [narrowOnMobile])).toMatchObject({
    align: 'center',
  });
});

/*** Creates a direct child of the given node with its own layout evidence. */
function childOf(
  parent: WebsiteObservedNode,
  css: Partial<WebsiteComputedCss>,
  rect: { readonly height: number; readonly width: number },
): WebsiteObservedNode {
  const child = layoutNode(css, rect);
  return {
    ...child,
    parentSourceRef: parent.sourceRef,
    sourceRef: `${parent.sourceRef}/child:${String(Math.round(rect.width))}${css.position ?? ''}`,
  };
}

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
