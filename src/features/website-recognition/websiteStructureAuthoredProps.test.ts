import { expect, test } from 'bun:test';

import type { WebsiteBackgroundOrigin } from '@ankhorage/contracts/website';

import {
  authoredNode,
  authoredValue,
  layoutNode,
  mediaOf,
} from '../../../test/fixtures/websiteAuthoredLayout';

import { websiteStructureLayoutProps } from './websiteStructureLayoutProps.ts';

test('projects a background only from its authored origin, never from equal colors', () => {
  const red = 'rgb(217, 51, 58)';
  const css = { backgroundColor: red };

  expect(
    websiteStructureLayoutProps(authoredNode(css, {}, undefined, { kind: 'explicit', value: red })),
  ).toMatchObject({ bg: red });
  for (const origin of [
    { kind: 'transparent' },
    { kind: 'theme', reference: '--surface' },
    { kind: 'unknown' },
  ] satisfies WebsiteBackgroundOrigin[]) {
    expect(
      websiteStructureLayoutProps(authoredNode(css, {}, undefined, origin)),
    ).not.toHaveProperty('bg');
  }
  expect(websiteStructureLayoutProps(layoutNode(css))).not.toHaveProperty('bg');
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

test('projects unconditional authored pixel sizes and bounds but not relative or conditional ones', () => {
  const sized = authoredNode(
    { display: 'block' },
    {
      maxWidth: authoredValue('1140px'),
      minWidth: authoredValue('280px'),
      width: authoredValue('320px'),
    },
  );
  const responsive = authoredNode(
    { display: 'block' },
    {
      maxWidth: authoredValue('clamp(20rem, 80vw, 70rem)'),
      minWidth: authoredValue('280px', '(min-width: 768px)'),
      width: authoredValue('50%'),
    },
    { height: 300, width: 600 },
  );

  expect(websiteStructureLayoutProps(sized)).toMatchObject({
    maxWidth: 1140,
    minWidth: 280,
    width: 320,
  });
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
