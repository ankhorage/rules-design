import { expect, test } from 'bun:test';

import type { WebsiteObservedNode } from '@ankhorage/contracts/website';

import { authoredNode, authoredValue } from '../../../test/fixtures/websiteAuthoredLayout';

import { websiteStructureDividerProps } from './websiteStructureDividerProps.ts';
import { assembleWebsiteStructureUiNode } from './websiteStructureProjection.ts';

test('projects Pixel Brandworks authored border-top evidence without measured-divider reconstruction', () => {
  const divider = withSide(
    authoredNode({}, {}),
    'top',
    border('var(--pixel-red)', 'var(--separator-width)', 'solid'),
    [],
  );

  expect(websiteStructureDividerProps(divider)).toEqual({
    color: '#d9333a',
    orientation: 'horizontal',
    thickness: 2,
  });
});

test('preserves one authored divider projection with existing authored relative width bounds', () => {
  const divider = withSide(
    authoredNode({}, { maxWidth: authoredValue('100%'), minWidth: authoredValue('40%') }),
    'left',
    border('#d9333a', '2px', 'solid'),
    [],
  );

  expect(websiteStructureDividerProps(divider)).toEqual({
    color: '#d9333a',
    orientation: 'vertical',
    thickness: 2,
  });
  expect(assembleWebsiteStructureUiNode(divider, 'Divider', [], [], new Map())).toMatchObject([
    {
      props: { maxWidth: '100%', minWidth: '40%' },
      type: 'Divider',
    },
  ]);
});

test('never paints the measured divider line a second time as a box border', () => {
  const node = authoredNode({ borderColor: 'rgb(217, 51, 58)', borderWidth: '1px' }, {});
  const [divider] = assembleWebsiteStructureUiNode(node, 'Divider', [], [], new Map());

  expect(divider.type).toBe('Divider');
  expect(Object.keys(divider.props ?? {})).not.toContain('borderColor');
  expect(Object.keys(divider.props ?? {})).not.toContain('borderWidth');
});

test('does not turn conditional, theme-dependent, unknown, or container-border evidence into a divider color', () => {
  const conditional = withSide(
    authoredNode({}, {}),
    'top',
    {
      color: authoredValue('#d9333a', '@media (max-width: 767px)'),
      style: authoredValue('solid'),
      width: authoredValue('2px'),
    },
    [],
  );
  const red = {
    condition: null,
    resolved: { condition: null, status: 'resolved', value: '#d9333a' },
    scheme: { status: 'dependent' },
    status: 'authored',
    value: 'var(--pixel-red)',
  } as const;
  const themed = withSides(
    authoredNode({}, {}),
    { top: { ...border('#d9333a', '2px', 'solid'), color: red } },
    ['dark', 'light'],
  );
  const unknown = withSide(
    authoredNode({}, {}),
    'top',
    { ...border('transparent', '2px', 'solid'), color: { status: 'unknown' } },
    [],
  );
  const container = withSides(authoredNode({}, {}), {
    bottom: border('#d9333a', '2px', 'solid'),
    top: border('#d9333a', '2px', 'solid'),
  });

  for (const node of [conditional, themed, unknown]) {
    expect(websiteStructureDividerProps(node)).toEqual({
      orientation: 'horizontal',
      thickness: 2,
    });
  }
  expect(websiteStructureDividerProps(container)).toEqual({});
});

test('keeps each side property that every observation proves when others differ', () => {
  const red = border('#d9333a', '2px', 'solid');
  const cases = [
    [{ top: border('#000000', '2px', 'solid') }, { orientation: 'horizontal', thickness: 2 }],
    [{ top: border('#d9333a', '4px', 'solid') }, { color: '#d9333a', orientation: 'horizontal' }],
    [{ left: red }, { color: '#d9333a', thickness: 2 }],
    [{ bottom: red }, { color: '#d9333a', orientation: 'horizontal', thickness: 2 }],
    [{ top: border('#d9333a', '2px', 'dashed') }, {}],
  ] as const;

  for (const [other, expected] of cases) {
    const first = withSides(authoredNode({}, {}), { top: red });
    const [second] = withSides(authoredNode({}, {}), other).observations;
    const node = {
      ...first,
      observations: [...first.observations, { ...second, viewportId: 'other' }],
    };

    expect(websiteStructureDividerProps(node)).toEqual(expected);
  }
});

test('keeps explicit transparency literally, apart from unknown and differing colors', () => {
  for (const color of ['transparent', 'rgba(0, 0, 0, 0)', 'rgb(0 0 0 / 0%)', '#0000']) {
    const sided = withSide(authoredNode({}, {}), 'left', border(color, '2px', 'solid'), []);
    const base = authoredNode({}, {});
    const unsided = {
      ...base,
      observations: base.observations.map((observation) => ({
        ...observation,
        authored: observation.authored && {
          ...observation.authored,
          divider: border(color, '2px', 'solid'),
        },
      })),
    };

    expect(websiteStructureDividerProps(sided)).toEqual({
      color,
      orientation: 'vertical',
      thickness: 2,
    });
    expect(websiteStructureDividerProps(unsided)).toEqual({ color, thickness: 2 });
    expect(assembleWebsiteStructureUiNode(sided, 'Divider', [], [], new Map())).toMatchObject([
      { props: { color }, type: 'Divider' },
    ]);
  }

  const first = withSides(authoredNode({}, {}), { top: border('transparent', '2px', 'solid') });
  const [second] = withSides(authoredNode({}, {}), {
    top: border('#d9333a', '2px', 'solid'),
  }).observations;

  expect(
    websiteStructureDividerProps({
      ...first,
      observations: [...first.observations, { ...second, viewportId: 'other' }],
    }),
  ).toEqual({ orientation: 'horizontal', thickness: 2 });
});

test('keeps a source divider color unless the color is proven scheme-dependent', () => {
  const unproven = { reason: 'redefinition', status: 'unproven' } as const;
  const cases = [
    [undefined, '#d9333a'],
    [unproven, '#d9333a'],
    [{ status: 'invariant' } as const, '#d9333a'],
    [{ status: 'dependent' } as const, undefined],
  ] as const;

  for (const [scheme, color] of cases) {
    for (const declared of ['var(--pixel-red)', '#d9333a']) {
      const { scheme: _scheme, ...authored } = {
        scheme: undefined,
        ...border(declared, '2px', 'solid').color,
      };
      const side = {
        ...border(declared, '2px', 'solid'),
        color: { ...authored, ...(scheme === undefined ? {} : { scheme }) },
      };
      const divider = withSide(authoredNode({}, {}), 'top', side, []);

      expect(websiteStructureDividerProps(divider)).toEqual({
        ...(color === undefined ? {} : { color }),
        orientation: 'horizontal',
        thickness: 2,
      });
    }
  }
});

function border(color: string, width: string, style: string) {
  const declared = authoredValue(
    color,
    null,
    color.startsWith('var(')
      ? { condition: null, status: 'resolved' as const, value: '#d9333a' }
      : undefined,
  );
  return {
    color: color.startsWith('var(')
      ? { ...declared, scheme: { status: 'invariant' as const } }
      : declared,
    style: authoredValue(style),
    width: authoredValue(
      width,
      null,
      width.startsWith('var(')
        ? { condition: null, status: 'resolved' as const, value: '2px' }
        : undefined,
    ),
  };
}

function withSide(
  node: ReturnType<typeof authoredNode>,
  side: 'bottom' | 'left' | 'right' | 'top',
  value: NonNullable<
    NonNullable<WebsiteObservedNode['observations'][number]['authored']>['divider']['sides']
  >['top'] &
    object,
  variants: readonly ('dark' | 'light')[],
) {
  return withSides(node, { [side]: value }, variants);
}

function withSides(
  node: ReturnType<typeof authoredNode>,
  sides: NonNullable<
    NonNullable<(typeof node.observations)[number]['authored']>['divider']['sides']
  >,
  variants: null | readonly ('dark' | 'light')[] = null,
) {
  return {
    ...node,
    observations: node.observations.map((observation) => ({
      ...observation,
      authored: observation.authored && {
        ...observation.authored,
        colorScheme: { ...observation.authored.colorScheme, variants },
        divider: { ...observation.authored.divider, sides },
      },
    })),
  };
}
