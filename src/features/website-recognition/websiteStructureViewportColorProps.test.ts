import { expect, test } from 'bun:test';

import type {
  WebsiteAuthoredValue,
  WebsiteNodeObservation,
  WebsiteObservationDocument,
  WebsiteObservedNode,
} from '@ankhorage/contracts/website';

import { authoredNode, authoredValue } from '../../../test/fixtures/websiteAuthoredLayout';
import { createDocument } from '../../../test/fixtures/websiteRecognition';
import { recognizeWebsiteDesignProperties } from '../recognition/recognizeWebsiteDesignProperties.ts';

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

function documentOf(node: WebsiteObservedNode): WebsiteObservationDocument {
  const document = createDocument('static');
  const [page] = document.pages;
  return { ...document, pages: [{ ...page, nodes: [node] }] };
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
  expect(divider).toEqual({ thickness: 1 });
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

test('never reads another state as a viewport difference', () => {
  const node = painted([{ color: RED }, { color: BLUE, state: 'hover' }]);
  const { box, divider, icon } = projected(node);

  expect(box).toMatchObject({ bg: RED, borderColor: RED });
  expect(divider).toMatchObject({ color: RED });
  expect(icon).toMatchObject({ color: RED });
  expect(websiteStructureViewportColorProps(node, 'View')).toEqual([]);
});

test('keeps the exact literal when both color schemes prove it', () => {
  const node = painted([{ color: RED }, { color: RED, scheme: 'dark' }]);
  const { box, divider, icon } = projected(node);

  expect(box).toMatchObject({ bg: RED, borderColor: RED });
  expect(divider).toEqual({ color: RED, thickness: 1 });
  expect(icon).toMatchObject({ color: RED });
});

test('promotes no color of one scheme and reports a scheme difference as such', () => {
  const node = painted([
    { color: RED },
    { color: RED },
    { color: BLUE, scheme: 'dark' },
    { color: BLUE, scheme: 'dark' },
  ]);
  const { box, divider, icon } = projected(node);
  const records = websiteStructureViewportColorProps(node, 'View');

  expect(box).not.toHaveProperty('bg');
  expect(box).not.toHaveProperty('borderColor');
  expect(divider).toEqual({ thickness: 1 });
  expect(icon).not.toHaveProperty('color');
  expect(records.map(({ name }) => name)).toContain(
    'unresolved:default:viewport-2:scheme-color:bg',
  );
  expect(records[2]?.value).toMatchObject({
    code: 'scheme-color-difference',
    colorScheme: { emulated: 'dark' },
    observed: { kind: 'explicit', value: BLUE },
  });
  expect(
    recognizeWebsiteDesignProperties(documentOf(node))
      .nodes.flatMap(({ colors }) => colors)
      .filter(({ name }) => name === 'color')
      .map(({ value, viewportId }) => [viewportId, value]),
  ).toEqual([
    ['viewport-0', RED],
    ['viewport-1', RED],
    ['viewport-2', BLUE],
    ['viewport-3', BLUE],
  ]);
});

/*** Adds authored border and foreground declarations to every observation of one painted color. */
function declared(node: WebsiteObservedNode, declaration: WebsiteAuthoredValue) {
  return {
    ...node,
    observations: node.observations.map((observation) => ({
      ...observation,
      authored: observation.authored && {
        ...observation.authored,
        background: { kind: 'unknown' as const },
        colorScheme: { ...observation.authored.colorScheme, variants: ['dark' as const] },
        divider: { ...observation.authored.divider, color: declaration },
        foreground: { declaration, kind: 'theme' as const, reference: 'fg' },
      },
    })),
  };
}

test('promotes no single-scheme color whose own declaration depends on the scheme', () => {
  const dark = '@media (prefers-color-scheme: dark)';
  const cases = [
    authoredValue(BLUE, dark),
    authoredValue('var(--fg)', null, { condition: dark, status: 'resolved', value: BLUE }),
    authoredValue('light-dark(red, blue)'),
    authoredValue('var(--fg)', null, {
      condition: null,
      status: 'resolved',
      value: 'light-dark(red, blue)',
    }),
  ];

  for (const declaration of cases) {
    const { box, icon } = projected(
      declared(painted([{ color: BLUE, scheme: 'dark' }]), declaration),
    );

    expect(box).not.toHaveProperty('borderColor');
    expect(box).toMatchObject({ borderWidth: 1 });
    expect(icon).not.toHaveProperty('color');
  }
});

test('keeps a single-scheme color that no own declaration binds to a scheme', () => {
  const cases = [
    authoredValue(RED),
    authoredValue(RED, '@media (max-width: 767px)'),
    authoredValue('var(--fg)', null, { condition: null, status: 'resolved', value: RED }),
  ];

  for (const declaration of cases) {
    const { box, icon } = projected(declared(painted([{ color: RED }]), declaration));

    expect(box).toMatchObject({ borderColor: RED });
    expect(icon).toMatchObject({ color: RED });
  }
});

test('keeps a scheme-conditioned color that both schemes were observed to share', () => {
  const node = painted([{ color: RED }, { color: RED, scheme: 'dark' }]);
  const { box, icon } = projected(
    declared(node, authoredValue(RED, '@media (prefers-color-scheme: dark)')),
  );

  expect(box).toMatchObject({ borderColor: RED });
  expect(icon).toMatchObject({ color: RED });
});

test('reports a viewport difference within one scheme as a viewport difference', () => {
  const node = painted([{ color: RED }, { color: BLUE }, { color: BLUE, scheme: 'dark' }]);

  expect(websiteStructureViewportColorProps(node, 'View')[0]?.value).toMatchObject({
    code: 'viewport-color-difference',
  });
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
