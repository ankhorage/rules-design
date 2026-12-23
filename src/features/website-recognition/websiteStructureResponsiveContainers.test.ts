import { expect, test } from 'bun:test';

import type { UiNode } from '@ankhorage/contracts';
import type {
  WebsiteAuthoredStyle,
  WebsiteComputedCss,
  WebsiteObservedNode,
} from '@ankhorage/contracts/website';
import { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';

import {
  authoredNode,
  authoredValue,
  layoutNode,
} from '../../../test/fixtures/websiteAuthoredLayout';

import { websiteViewportBreakpoints } from './websiteResponsiveCondition.ts';
import { websiteStructureFlexFill } from './websiteStructureFlexFill.ts';
import { websiteStructureLayoutProps } from './websiteStructureLayoutProps.ts';
import { matchesCanonicalPropSchema } from './websiteStructureProjectionValidation.ts';

interface Viewport {
  readonly id: 'desktop' | 'mobile' | 'tablet';
  readonly css?: Partial<WebsiteComputedCss>;
  readonly layout?: Partial<WebsiteAuthoredStyle['layout']>;
}

const BREAKPOINTS = websiteViewportBreakpoints([
  { devicePixelRatio: 1, height: 900, id: 'desktop', width: 1440 },
  { devicePixelRatio: 1, height: 900, id: 'tablet', width: 768 },
  { devicePixelRatio: 1, height: 800, id: 'mobile', width: 390 },
]);
const DESKTOP = '@media (min-width: 1025px)';
const TABLET = '@media (max-width: 1024px)';
const FLEX = { display: 'flex', flexDirection: 'row' };
// Computed `flex-direction` stays `row` on a block box, which is what made a scalar leak.
const BLOCK = { display: 'block', flexDirection: 'row' };

/*** Builds one node with its own computed and authored layout per viewport. */
function responsiveNode(viewports: readonly Viewport[]): WebsiteObservedNode {
  const observations = viewports.flatMap(({ css = {}, id, layout = {} }) =>
    authoredNode(css, layout).observations.map((item) => ({ ...item, viewportId: id })),
  );
  return { ...authoredNode({}, {}), observations };
}

// Computed box props of the shared fixture that are unrelated to these cases.
const FIXTURE_PROPS = new Set(['borderColor', 'borderWidth', 'm', 'p', 'padding']);

/*** Projects the responsive layout props of one node. */
function propsOf(viewports: readonly Viewport[]) {
  const props = websiteStructureLayoutProps(responsiveNode(viewports), [], BREAKPOINTS);
  return Object.fromEntries(Object.entries(props).filter(([name]) => !FIXTURE_PROPS.has(name)));
}

/*** Checks projected values against the published schema of one component. */
function acceptsAll(component: 'Grid' | 'View', props: ReturnType<typeof propsOf>): boolean {
  const published = Object.values(ZORA_COMPONENT_META).find((meta) => meta.name === component);
  const schemas = new Map(Object.entries(published?.props ?? {}));
  return Object.entries(props).every(([name, value]) => {
    const schema = schemas.get(name);
    return schema !== undefined && matchesCanonicalPropSchema([], value, schema);
  });
}

test('keeps an authored auto width and explicit zero bounds', () => {
  const props = propsOf([
    { id: 'desktop', layout: { minWidth: authoredValue('0'), width: authoredValue('25%') } },
    {
      id: 'tablet',
      layout: { minWidth: authoredValue('0'), width: authoredValue('auto', TABLET) },
    },
  ]);

  expect(props).toEqual({ minWidth: 0, width: { base: 'auto', lg: '25%' } });
  expect(acceptsAll('View', props)).toBe(true);
});

test('preserves authored flex 0 0 auto as individual flex-item values', () => {
  const layout = {
    flexBasis: authoredValue('auto'),
    flexGrow: authoredValue('0'),
    flexShrink: authoredValue('0'),
  };
  const props = propsOf([
    { id: 'desktop', layout },
    { id: 'mobile', layout },
  ]);

  expect(props).toEqual({ flexBasis: 'auto', flexGrow: 0, flexShrink: 0 });
  expect(acceptsAll('View', props)).toBe(true);
});

test('projects flex-item values per breakpoint when the shorthand is not exact everywhere', () => {
  const share = {
    flexBasis: authoredValue('0%'),
    flexGrow: authoredValue('1'),
    flexShrink: authoredValue('1'),
  };
  const fixed = {
    flexBasis: authoredValue('50%', TABLET),
    flexGrow: authoredValue('0', TABLET),
    flexShrink: authoredValue('0', TABLET),
  };

  expect(
    propsOf([
      { id: 'desktop', layout: share },
      { id: 'mobile', layout: fixed },
    ]),
  ).toEqual({
    flexBasis: { base: '50%', lg: '0%' },
    flexGrow: { base: 0, lg: 1 },
    flexShrink: { base: 0, lg: 1 },
  });
});

test('states footer flex controls only where the container is flex', () => {
  const props = propsOf([
    { css: FLEX, id: 'desktop' },
    { css: BLOCK, id: 'tablet' },
    { css: BLOCK, id: 'mobile' },
  ]);

  expect(props).toEqual({ direction: { lg: 'row' }, wrap: { lg: 'nowrap' } });
  expect(acceptsAll('View', props)).toBe(true);
});

test('leaves flex controls absent when a block layout would have to replace them above', () => {
  expect(
    propsOf([
      { css: BLOCK, id: 'desktop' },
      { css: FLEX, id: 'mobile' },
    ]),
  ).toEqual({});
});

test('projects equal authored grid tracks and gaps where the grid is active', () => {
  const grid = (columns: string, condition: null | string): Viewport['layout'] => ({
    gap: authoredValue('16px'),
    gridTemplateColumns: authoredValue(columns, condition),
  });
  const props = propsOf([
    {
      css: { display: 'grid' },
      id: 'desktop',
      layout: grid('repeat(3, minmax(0, 1fr))', DESKTOP),
    },
    { css: { display: 'grid' }, id: 'tablet', layout: grid('1fr 1fr', TABLET) },
    { css: BLOCK, id: 'mobile', layout: { gap: authoredValue('16px') } },
  ]);

  expect(props).toEqual({ cols: { lg: 3, sm: 2 }, gap: { sm: '16px' } });
  expect(acceptsAll('Grid', props)).toBe(true);
});

test('does not express unequal authored grid tracks as a column count', () => {
  expect(
    propsOf([
      {
        css: { display: 'grid' },
        id: 'desktop',
        layout: { gridTemplateColumns: authoredValue('2fr 1fr') },
      },
    ]),
  ).toEqual({});
});

test('does not add a measured flex fill over authored flex-item values', () => {
  const parent = layoutNode(FLEX, { height: 10, width: 100 });
  const child = {
    ...layoutNode({}, { height: 10, width: 100 }),
    parentSourceRef: parent.sourceRef,
    sourceRef: 'child',
  };
  const children: UiNode[] = [{ id: 'child', props: { flexGrow: 0 }, type: 'View' }];

  expect(websiteStructureFlexFill(parent, [child], children)).toEqual(children);
});
