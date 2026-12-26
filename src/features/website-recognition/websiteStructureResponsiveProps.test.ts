import { expect, test } from 'bun:test';

import type { WebsiteAuthoredStyle, WebsiteObservedNode } from '@ankhorage/contracts/website';
import { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';

import { authoredNode, authoredValue } from '../../../test/fixtures/websiteAuthoredLayout';

import { parseWidthCondition, websiteViewportBreakpoints } from './websiteResponsiveCondition.ts';
import { websiteStructureLayoutProps } from './websiteStructureLayoutProps.ts';
import { matchesCanonicalPropSchema } from './websiteStructureProjectionValidation.ts';

const BREAKPOINTS = websiteViewportBreakpoints([
  { devicePixelRatio: 1, height: 900, id: 'desktop', width: 1440 },
  { devicePixelRatio: 1, height: 900, id: 'tablet', width: 768 },
  { devicePixelRatio: 1, height: 800, id: 'mobile', width: 390 },
]);
const DESKTOP = '@media (min-width: 1025px)';
const TABLET = '@media (max-width: 1024px)';
const MOBILE = '@media (max-width: 767px)';

/*** Builds one node whose observations carry the given authored width per viewport. */
function viewportNode(
  widths: readonly (readonly [string, ReturnType<typeof authoredValue>])[],
  layout: Partial<WebsiteAuthoredStyle['layout']> = {},
  css: Parameters<typeof authoredNode>[0] = { display: 'block' },
): WebsiteObservedNode {
  const base = authoredNode(css, {});
  const first = base.observations.at(0);
  if (first === undefined) throw new Error('Fixture node must carry an observation.');
  return {
    ...base,
    observations: widths.map(([viewportId, width]) => ({
      ...first,
      authored: first.authored && {
        ...first.authored,
        layout: { ...first.authored.layout, ...layout, width },
      },
      viewportId,
    })),
  };
}

test('projects the portrait card width per Surface breakpoint from conditional authored values', () => {
  const card = viewportNode([
    [
      'desktop',
      authoredValue('var(--card)', DESKTOP, {
        condition: DESKTOP,
        status: 'resolved',
        value: '29.74%',
      }),
    ],
    ['tablet', authoredValue('41.8%', TABLET)],
    ['mobile', authoredValue('100%', MOBILE)],
  ]);

  expect(websiteStructureLayoutProps(card, [], BREAKPOINTS).width).toEqual({
    base: '100%',
    lg: '29.74%',
    md: '41.8%',
  });
});

test('projects contact columns from an unconditional desktop width and a mobile override', () => {
  const column = viewportNode([
    ['desktop', authoredValue('33.33%')],
    ['tablet', authoredValue('33.33%')],
    ['mobile', authoredValue('100%', MOBILE)],
  ]);

  expect(websiteStructureLayoutProps(column, [], BREAKPOINTS).width).toEqual({
    base: '100%',
    md: '33.33%',
  });
});

test('keeps a value that every viewport shares as a scalar', () => {
  const props = websiteStructureLayoutProps(
    viewportNode([
      ['desktop', authoredValue('50%')],
      ['mobile', authoredValue('50%')],
    ]),
    [],
    BREAKPOINTS,
  );

  expect(props.width).toBe('50%');
});

test('leaves a prop absent when a condition or an unplaced viewport cannot be represented', () => {
  const unsupported = [
    '@media (max-width: 900px)',
    '@media (min-width: 40em)',
    '@container (min-width: 400px)',
    '@supports (display: grid)',
  ];
  for (const condition of unsupported) {
    const node = viewportNode([
      ['desktop', authoredValue('50%')],
      ['mobile', authoredValue('100%', condition)],
    ]);
    expect(websiteStructureLayoutProps(node, [], BREAKPOINTS)).not.toHaveProperty('width');
  }
  expect(
    websiteStructureLayoutProps(viewportNode([['desktop', authoredValue('50%', MOBILE)]]), []),
  ).not.toHaveProperty('width');
  expect(
    websiteStructureLayoutProps(
      viewportNode([
        ['desktop', authoredValue('50%')],
        ['mobile', { status: 'unknown' }],
      ]),
      [],
      BREAKPOINTS,
    ),
  ).not.toHaveProperty('width');
});

test('projects responsive flex share and gaps with the published prop shapes', () => {
  const unknown = { status: 'unknown' } as const;
  const base = viewportNode(
    [
      ['desktop', unknown],
      ['mobile', unknown],
    ],
    {},
    { display: 'flex' },
  );
  const withLayout = (gap: string, grow: string, condition: null | string) => ({
    flexBasis: authoredValue('0', condition),
    flexGrow: authoredValue(grow, condition),
    flexShrink: authoredValue('1', condition),
    gap: authoredValue(gap, condition),
  });
  const node = {
    ...base,
    observations: base.observations.map((item) => ({
      ...item,
      authored: item.authored && {
        ...item.authored,
        layout: {
          ...item.authored.layout,
          ...(item.viewportId === 'mobile'
            ? withLayout('8px', '1', MOBILE)
            : withLayout('24px 40px', '2', null)),
        },
      },
    })),
  };

  expect(websiteStructureLayoutProps(node, [], BREAKPOINTS)).toMatchObject({
    columnGap: { base: '8px', md: '40px' },
    flex: { base: 1, md: 2 },
    rowGap: { base: '8px', md: '24px' },
  });
});

test('projects responsive authored View direction, wrap, alignment, and justification', () => {
  const node = viewportNode(
    [
      ['desktop', authoredValue('100%')],
      ['mobile', authoredValue('100%', MOBILE)],
    ],
    {},
    { display: 'flex' },
  );
  const responsiveLayout = (condition: null | string, values: Record<string, string>) => ({
    alignItems: authoredValue(values.alignItems, condition),
    flexDirection: authoredValue(values.flexDirection, condition),
    flexWrap: authoredValue(values.flexWrap, condition),
    justifyContent: authoredValue(values.justifyContent, condition),
  });
  const authored = {
    ...node,
    observations: node.observations.map((item) => ({
      ...item,
      authored: item.authored && {
        ...item.authored,
        layout: {
          ...item.authored.layout,
          ...(item.viewportId === 'mobile'
            ? responsiveLayout(MOBILE, {
                alignItems: 'start',
                flexDirection: 'column',
                flexWrap: 'nowrap',
                justifyContent: 'center',
              })
            : responsiveLayout(null, {
                alignItems: 'center',
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
              })),
        },
      },
    })),
  };

  expect(websiteStructureLayoutProps(authored, [], BREAKPOINTS)).toMatchObject({
    align: { base: 'flex-start', md: 'center' },
    direction: { base: 'column', md: 'row' },
    justify: { base: 'center', md: 'space-between' },
    wrap: { base: 'nowrap', md: 'wrap' },
  });
});

test('keeps an authored mobile direction when wider flex viewports use the measured initial row', () => {
  const unknown = { status: 'unknown' } as const;
  const node = viewportNode(
    [
      ['desktop', authoredValue('100%')],
      ['tablet', authoredValue('100%')],
      ['mobile', authoredValue('100%', '@media only screen and (max-width: 767px)')],
    ],
    {},
    { display: 'flex', flexDirection: 'row' },
  );
  const responsiveDirection = {
    ...node,
    observations: node.observations.map((item) => ({
      ...item,
      authored: item.authored && {
        ...item.authored,
        layout: {
          ...item.authored.layout,
          flexDirection:
            item.viewportId === 'mobile'
              ? authoredValue('column', '@media (max-width: 767px)')
              : unknown,
        },
      },
    })),
  };

  expect(websiteStructureLayoutProps(responsiveDirection, [], BREAKPOINTS).direction).toEqual({
    base: 'column',
    md: 'row',
  });
});

test('accepts an only screen width condition without inventing a breakpoint', () => {
  expect(parseWidthCondition('@media only screen and (max-width: 767px)')).toEqual({
    max: 767,
    min: 0,
  });
});

test('preserves source-resolved mobile wrapping instead of the desktop computed default', () => {
  const node = viewportNode(
    [
      ['desktop', authoredValue('100%')],
      ['mobile', authoredValue('100%', MOBILE)],
    ],
    {},
    { display: 'flex', flexWrap: 'nowrap' },
  );
  const responsiveWrap = {
    ...node,
    observations: node.observations.map((item) => ({
      ...item,
      authored: item.authored && {
        ...item.authored,
        layout: {
          ...item.authored.layout,
          flexWrap:
            item.viewportId === 'mobile'
              ? authoredValue('var(--flex-wrap)', null, {
                  condition: MOBILE,
                  status: 'resolved',
                  value: 'wrap',
                })
              : authoredValue('var(--flex-wrap)', null, {
                  condition: null,
                  status: 'resolved',
                  value: 'nowrap',
                }),
        },
      },
    })),
  };

  expect(websiteStructureLayoutProps(responsiveWrap, [], BREAKPOINTS).wrap).toEqual({
    base: 'wrap',
    md: 'nowrap',
  });
});

/*** Looks up one published prop schema by component and prop name. */
function schemaOf(type: string, prop: string) {
  const component = Object.entries(ZORA_COMPONENT_META).find(([name]) => name === type)?.[1];
  return Object.entries(component?.props ?? {}).find(([name]) => name === prop)?.[1];
}

test('accepts per-breakpoint values only for the published responsive View, Card, Grid and Image props', () => {
  const value = { base: '100%', lg: '29.74%' };
  const accepts = (type: string, prop: string) => {
    const schema = schemaOf(type, prop);
    return schema !== undefined && matchesCanonicalPropSchema([], value, schema);
  };
  const width = schemaOf('View', 'width');

  expect(accepts('View', 'width')).toBe(true);
  expect(accepts('Card', 'maxWidth')).toBe(true);
  expect(accepts('Image', 'width')).toBe(true);
  expect(accepts('Image', 'minWidth')).toBe(false);
  expect(['width', 'minWidth', 'maxWidth'].every((prop) => accepts('Grid', prop))).toBe(true);
  expect(width !== undefined && matchesCanonicalPropSchema([], { phone: '50%' }, width)).toBe(
    false,
  );
});

test('states the bound of a container capped with min() per breakpoint', () => {
  const container = viewportNode(
    [
      ['desktop', authoredValue('100%')],
      ['mobile', authoredValue('100%')],
    ],
    { maxWidth: authoredValue('min(100%,1200px)') },
  );

  expect(websiteStructureLayoutProps(container, [], BREAKPOINTS).maxWidth).toBe(1200);
});

test('folds a constant calc() percentage into the authored width it states', () => {
  const widget = viewportNode([['desktop', authoredValue('calc( ( 1 - 0 ) * 100% )')]]);
  const unsupported = viewportNode([['desktop', authoredValue('calc(100% - 20px)')]]);

  expect(websiteStructureLayoutProps(widget, [], BREAKPOINTS).width).toBe('100%');
  expect(websiteStructureLayoutProps(unsupported, [], BREAKPOINTS).width).toBeUndefined();
});
