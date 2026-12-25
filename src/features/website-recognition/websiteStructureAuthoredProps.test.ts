import { expect, test } from 'bun:test';

import type { WebsiteBackgroundOrigin } from '@ankhorage/contracts/website';

import {
  authoredNode,
  authoredValue,
  layoutNode,
  mediaOf,
} from '../../../test/fixtures/websiteAuthoredLayout';

import { websiteStructureLayoutProps } from './websiteStructureLayoutProps.ts';
import { assembleWebsiteStructureUiNode } from './websiteStructureProjection.ts';

test('projects a background only from its authored origin, never from equal colors', () => {
  const red = 'rgb(217, 51, 58)';
  const css = { backgroundColor: red };

  expect(
    websiteStructureLayoutProps(authoredNode(css, {}, undefined, { kind: 'explicit', value: red })),
  ).toMatchObject({ bg: red });
  for (const origin of [
    { kind: 'transparent' },
    {
      declaration: authoredValue('var(--surface)', null, {
        condition: null,
        status: 'resolved',
        value: '#ffffff',
      }),
      kind: 'theme',
      reference: '--surface',
    },
    { kind: 'unknown' },
  ] satisfies WebsiteBackgroundOrigin[]) {
    expect(
      websiteStructureLayoutProps(authoredNode(css, {}, undefined, origin)),
    ).not.toHaveProperty('bg');
  }
  expect(websiteStructureLayoutProps(layoutNode(css))).not.toHaveProperty('bg');
});

test('keeps a theme-dependent card background out of bg so the active theme can resolve it', () => {
  const theme = {
    declaration: authoredValue('var(--card-surface)', null, {
      condition: null,
      status: 'resolved',
      value: '#ffffff',
    }),
    kind: 'theme' as const,
    reference: '--card-surface',
  };

  const themedCard = authoredNode({ backgroundColor: 'rgb(255, 255, 255)' }, {}, undefined, theme);
  const explicitCard = authoredNode({ backgroundColor: 'rgb(255, 255, 255)' }, {}, undefined, {
    kind: 'explicit',
    value: 'rgb(255, 255, 255)',
  });

  expect(websiteStructureLayoutProps(themedCard)).not.toHaveProperty('bg');
  expect(
    assembleWebsiteStructureUiNode(explicitCard, 'Card', [], [], new Map())[0]?.props,
  ).toMatchObject({
    bg: 'rgb(255, 255, 255)',
  });
  expect(
    assembleWebsiteStructureUiNode(themedCard, 'Card', [], [], new Map())[0]?.props,
  ).not.toHaveProperty('bg');
});

test('projects a source-inspected theme color when no alternate scheme can replace it', () => {
  const node = authoredNode({ backgroundColor: 'rgb(217, 51, 58)' }, {}, undefined, {
    declaration: authoredValue('var(--brand-red)', null, {
      condition: null,
      status: 'resolved',
      value: '#d9333a',
    }),
    kind: 'theme',
    reference: '--brand-red',
    scheme: { status: 'invariant' },
  });
  const [observation] = node.observations;
  if (observation.authored === undefined)
    throw new Error('Fixture node must carry authored style.');
  const stableTheme = {
    ...node,
    observations: [
      {
        ...observation,
        authored: {
          ...observation.authored,
          colorScheme: { ...observation.authored.colorScheme, variants: [] },
        },
      },
    ],
  };

  expect(websiteStructureLayoutProps(stableTheme)).toMatchObject({ bg: '#d9333a' });
});

test('keeps an explicit background even when it equals the computed parent color', () => {
  const white = 'rgb(255, 255, 255)';
  const parent = authoredNode({ backgroundColor: white }, {}, undefined, {
    kind: 'explicit',
    value: white,
  });
  const child = authoredNode({ backgroundColor: white }, {}, undefined, {
    kind: 'explicit',
    value: white,
  });

  expect(websiteStructureLayoutProps(parent)).toMatchObject({ bg: white });
  expect(websiteStructureLayoutProps(child)).toMatchObject({ bg: white });
});

test('projects unconditional authored pixel and percentage sizes and bounds', () => {
  const pixelSized = authoredNode(
    { display: 'block' },
    {
      maxWidth: authoredValue('1140px'),
      minWidth: authoredValue('280px'),
      width: authoredValue('320px'),
    },
  );
  const percentSized = authoredNode(
    { display: 'block' },
    {
      maxWidth: authoredValue('100%'),
      minWidth: authoredValue('33.5%'),
      width: authoredValue('50%'),
    },
    { height: 300, width: 600 },
  );

  expect(websiteStructureLayoutProps(pixelSized)).toMatchObject({
    maxWidth: 1140,
    minWidth: 280,
    width: 320,
  });
  expect(websiteStructureLayoutProps(percentSized)).toMatchObject({
    maxWidth: '100%',
    minWidth: '33.5%',
    width: '50%',
  });
});

test('never projects conditional, computed or unresolvable authored sizes', () => {
  const responsive = authoredNode(
    { display: 'block' },
    {
      maxWidth: authoredValue('clamp(20rem, 80vw, 70rem)'),
      minWidth: authoredValue('50%', '(min-width: 768px)'),
      width: authoredValue('calc(50% - 1rem)'),
    },
    { height: 300, width: 600 },
  );

  for (const name of ['maxWidth', 'minWidth', 'width']) {
    expect(websiteStructureLayoutProps(responsive)).not.toHaveProperty(name);
  }
});

test('projects authored image fit and aspect ratio instead of a frozen measured height', () => {
  const image = {
    ...authoredNode(
      { display: 'block' },
      { aspectRatio: authoredValue('16 / 9'), objectFit: authoredValue('cover') },
      { height: 100, width: 300 },
    ),
    media: mediaOf('image'),
  };
  const props = websiteStructureLayoutProps(image);

  expect(props).toMatchObject({ aspectRatio: 16 / 9, fit: 'cover', width: 300 });
  expect(props).not.toHaveProperty('height');
  expect(
    websiteStructureLayoutProps({
      ...image,
      observations: authoredNode({ display: 'block' }, { objectFit: authoredValue('fill') })
        .observations,
    }),
  ).toMatchObject({ fit: 'stretch' });
});

test('ignores a conditional or unknown flex share and gap', () => {
  const node = authoredNode(
    { display: 'flex' },
    {
      flexBasis: authoredValue('0%'),
      flexGrow: authoredValue('1', '(min-width: 900px)'),
      flexShrink: authoredValue('1'),
      gap: authoredValue('2rem', '(min-width: 900px)'),
    },
  );

  expect(websiteStructureLayoutProps(node)).not.toHaveProperty('flex');
  expect(websiteStructureLayoutProps(node)).not.toHaveProperty('gap');
});

test('keeps the intrinsic proportion of an image whose authored height is auto instead of a frozen height', () => {
  const portrait = {
    ...authoredNode(
      { display: 'inline-block' },
      { height: authoredValue('auto'), width: authoredValue('95%') },
      { height: 260, width: 520 },
    ),
    media: mediaOf('image'),
  };
  const props = websiteStructureLayoutProps(portrait);

  expect(props).toMatchObject({ aspectRatio: 2, width: '95%' });
  expect(props).not.toHaveProperty('height');
});

test('does not derive a proportion without authored auto height on replaced media', () => {
  const fixed = {
    ...authoredNode(
      { display: 'block' },
      { height: authoredValue('120px') },
      { height: 120, width: 240 },
    ),
    media: mediaOf('image'),
  };
  const conditional = {
    ...authoredNode(
      { display: 'block' },
      { height: authoredValue('auto', '(min-width: 768px)') },
      { height: 120, width: 240 },
    ),
    media: mediaOf('image'),
  };
  const box = authoredNode(
    { display: 'block' },
    { height: authoredValue('auto') },
    { height: 120, width: 240 },
  );

  expect(websiteStructureLayoutProps(fixed)).toMatchObject({ height: 120 });
  expect(websiteStructureLayoutProps(fixed)).not.toHaveProperty('aspectRatio');
  expect(websiteStructureLayoutProps(conditional)).not.toHaveProperty('aspectRatio');
  expect(websiteStructureLayoutProps(box)).not.toHaveProperty('aspectRatio');
});

test('does not derive a proportion from a box that was constrained away from its authored size', () => {
  const squeezed = {
    ...authoredNode(
      { display: 'block' },
      { height: authoredValue('auto'), width: authoredValue('127.5px') },
      { height: 128, width: 22 },
    ),
    media: mediaOf('image'),
  };
  const stretched = {
    ...authoredNode(
      { alignSelf: 'stretch', display: 'block' },
      { height: authoredValue('auto') },
      { height: 400, width: 100 },
    ),
    media: mediaOf('image'),
  };

  for (const node of [squeezed, stretched]) {
    expect(websiteStructureLayoutProps(node)).not.toHaveProperty('aspectRatio');
    expect(websiteStructureLayoutProps(node)).toMatchObject({
      height: node.observations[0]?.rect?.height,
    });
  }
});

test('projects the proven resolution of a var() declaration and never a conditional or unproven one', () => {
  const resolved = (value: string, condition: null | string = null) =>
    ({ condition, status: 'resolved', value }) as const;
  const portraitCard = authoredNode(
    { display: 'block' },
    {
      maxWidth: authoredValue('var(--card-max)', null, resolved('420px')),
      minWidth: authoredValue('var(--card-min)', null, resolved('45%')),
      width: authoredValue('var(--card-width)', null, resolved('95%')),
    },
    { height: 300, width: 600 },
  );
  const contactColumn = authoredNode(
    { display: 'block' },
    {
      flexBasis: authoredValue('var(--basis)', null, resolved('0')),
      flexGrow: authoredValue('var(--grow)', null, resolved('2')),
      flexShrink: authoredValue('1'),
    },
  );

  expect(websiteStructureLayoutProps(portraitCard)).toMatchObject({
    maxWidth: 420,
    minWidth: '45%',
    width: '95%',
  });
  expect(websiteStructureLayoutProps(contactColumn)).toMatchObject({ flex: 2 });

  const unprovable = authoredNode(
    { display: 'block' },
    {
      maxWidth: authoredValue('var(--a)', null, { status: 'unknown' }),
      minWidth: authoredValue('var(--b)', null, resolved('50%', '(min-width: 768px)')),
      width: authoredValue('var(--c)', '(min-width: 768px)', resolved('50%')),
    },
    { height: 300, width: 600 },
  );
  for (const name of ['maxWidth', 'minWidth', 'width']) {
    expect(websiteStructureLayoutProps(unprovable)).not.toHaveProperty(name);
  }
});
