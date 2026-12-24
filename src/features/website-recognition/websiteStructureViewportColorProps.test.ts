import { expect, test } from 'bun:test';

import type { WebsiteNodeObservation, WebsiteObservedNode } from '@ankhorage/contracts/website';

import { authoredNode, authoredValue } from '../../../test/fixtures/websiteAuthoredLayout';

import { componentCandidates } from './websiteStructureCompositeProps.ts';
import { websiteStructureDividerProps } from './websiteStructureDividerProps.ts';
import { websiteStructureLayoutProps } from './websiteStructureLayoutProps.ts';
import { matchesCanonicalPropSchema } from './websiteStructureProjectionValidation.ts';
import { websiteStructureViewportColorProps } from './websiteStructureViewportColorProps.ts';

const RED = 'rgba(255, 0, 0, 0.5)';
const BLUE = 'rgb(0, 0, 255)';

interface Viewport {
  readonly color: string;
  readonly condition?: string;
  readonly scheme?: 'dark' | 'light';
  readonly state?: string;
  readonly width?: string;
}

/*** Observes one node per entry, painting foreground, background, border and divider alike. */
function painted(viewports: readonly Viewport[]): WebsiteObservedNode {
  const node = authoredNode({}, {});
  const [base] = node.observations;
  const observations = viewports.map(
    ({ color, condition, scheme = 'light', state = base.stateId, width }, index) => {
      const { authored, css } = base;
      if (authored === undefined || css === null) throw new Error('Fixture evidence is required.');
      return {
        ...base,
        authored: {
          ...authored,
          background: { kind: 'explicit', value: color },
          colorScheme: { ...authored.colorScheme, emulated: scheme },
          divider: {
            color: authoredValue(color),
            style: authoredValue('solid'),
            width: authoredValue('1px'),
          },
          layout: { ...authored.layout, width: authoredValue(width ?? '100%', condition) },
        },
        css: { ...css, borderColor: color, borderWidth: '1px', color },
        stateId: state,
        viewportId: `viewport-${index}`,
      } satisfies WebsiteNodeObservation;
    },
  );
  return { ...node, observations };
}

const breakpoints = new Map([
  ['viewport-0', 'base'],
  ['viewport-1', 'lg'],
] as const);

function projected(node: WebsiteObservedNode) {
  return {
    box: websiteStructureLayoutProps(node, [], breakpoints),
    divider: websiteStructureDividerProps(node),
    icon: componentCandidates(node, 'Icon', []),
  };
}

test('keeps the exact literal when every viewport proves the same color', () => {
  const node = painted([{ color: RED }, { color: RED }]);
  const { box, divider, icon } = projected(node);

  expect(box).toMatchObject({ bg: RED, borderColor: RED });
  expect(divider).toEqual({ color: RED, thickness: 1 });
  expect(icon).toMatchObject({ color: RED });
  expect(websiteStructureViewportColorProps(node, 'View')).toEqual([]);
});

test('chooses no viewport color and keeps every observation when colors differ', () => {
  const node = painted([{ color: RED }, { color: BLUE }]);
  const { box, divider, icon } = projected(node);

  expect(box).not.toHaveProperty('bg');
  expect(box).not.toHaveProperty('borderColor');
  expect(box).toMatchObject({ borderWidth: 1 });
  expect(divider).toEqual({});
  expect(icon).not.toHaveProperty('color');
  expect(websiteStructureViewportColorProps(node, 'View').map(({ name }) => name)).toEqual([
    'unresolved:default:viewport-0:viewport-color:bg',
    'unresolved:default:viewport-1:viewport-color:bg',
    'unresolved:default:viewport-0:viewport-color:borderColor',
    'unresolved:default:viewport-1:viewport-color:borderColor',
  ]);
  expect(websiteStructureViewportColorProps(node, 'View')[1]?.value).toMatchObject({
    observed: { kind: 'explicit', value: BLUE },
  });
  expect(websiteStructureViewportColorProps(node, 'Icon').map(({ name }) => name)).toContain(
    'unresolved:default:viewport-1:viewport-color:color',
  );
});

test('never reads another color scheme or state as a viewport difference', () => {
  for (const other of [{ scheme: 'dark' as const }, { state: 'hover' }]) {
    const node = painted([{ color: RED }, { color: BLUE, ...other }]);
    const { box, divider, icon } = projected(node);

    expect(box).toMatchObject({ bg: RED, borderColor: RED });
    expect(divider).toMatchObject({ color: RED });
    expect(icon).toMatchObject({ color: RED });
    expect(websiteStructureViewportColorProps(node, 'View')).toEqual([]);
  }
});

test('leaves responsive layout evidence unchanged beside differing colors', () => {
  const node = painted([
    { color: RED, condition: '@media (max-width: 1023px)', width: '100%' },
    { color: BLUE, condition: '@media (min-width: 1024px)', width: '50%' },
  ]);

  expect(projected(node).box.width).toEqual({ base: '100%', lg: '50%' });
});

test('rejects breakpoint colors even where a schema declares itself responsive', () => {
  const value = { base: '#fff', lg: '#000' };
  const schema = { category: 'Style', label: 'Color', responsive: true, type: 'color' } as const;

  expect(matchesCanonicalPropSchema([], value, schema)).toBe(false);
});
