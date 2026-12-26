import { expect, test } from 'bun:test';

import type { UiNode } from '@ankhorage/contracts';
import type {
  WebsiteNodeObservation,
  WebsiteObservationDocument,
  WebsiteObservedNode,
} from '@ankhorage/contracts/website';

import { createVisibleCardAndDividerDocument } from '../../../test/fixtures/websiteRecognition';
import { recognizeWebsiteDocument } from '../recognition/recognizeWebsiteDocument.ts';

const document = createVisibleCardAndDividerDocument();
const [page] = document.pages;
const [template] = page.nodes;
const [observation] = template.observations;
const TARGET = 'https://example.test/contact';

test('keeps the footer contact destination with its responsive leading glyph', () => {
  const result = recognize([
    anchor({ href: '/contact' }),
    child('icon', 'i', 'anchor', { 'aria-hidden': 'true' }, '', ['16px', '14px']),
    child('label', 'span', 'anchor', {}, 'Get in touch'),
  ]);

  expect(result).toMatchObject({
    props: { children: 'Get in touch', href: TARGET },
    slots: { leading: [{ type: 'FontGlyph' }] },
    type: 'Link',
  });
});

test('projects SVG and image link visuals into their source-proven leading and trailing slots', () => {
  const result = recognize([
    anchor({ href: '/contact' }),
    {
      ...child('icon', 'svg', 'anchor', { 'aria-hidden': 'true' }),
      media: [
        {
          alt: null,
          assetId: 'asset:contact-icon',
          kind: 'image',
          sourceRef: 'surface:icon',
          url: 'https://example.test/contact.svg',
        },
      ],
    },
    child('label', 'span', 'anchor', {}, 'Get in touch'),
    {
      ...child('image', 'img', 'anchor', {}),
      dom: { attributes: {}, childIndex: 2, domChildIndex: 2, tagName: 'img' },
      media: [
        {
          alt: 'Contact portrait',
          assetId: 'asset:contact-image',
          kind: 'image',
          sourceRef: 'surface:image',
          url: 'https://example.test/contact.png',
        },
      ],
    },
  ]);

  expect(result?.slots).toMatchObject({
    leading: [{ type: 'Icon' }],
    trailing: [{ props: { alt: 'Contact portrait' }, type: 'Image' }],
  });
});

test('keeps a drawable icon glyph instead of dropping it for the link', () => {
  const result = recognize([
    anchor({ href: '/contact' }),
    child('icon', 'i', 'anchor', { 'aria-hidden': 'true' }, '', ['16px']),
    child('label', 'span', 'anchor', {}, 'Get in touch'),
  ]);

  if (result === undefined) throw new TypeError('Expected the source link to be recognized.');
  if (result.slots === undefined) throw new TypeError('Expected the source link slots.');
  expect(result.slots.leading.map((node) => node.type)).toContain('FontGlyph');
});

test.each([
  ['a navigating anchor with the button role', { href: '/contact', role: 'button' }, 'Link'],
  ['a same-page control with the button role', { href: '#', role: 'button' }, 'Button'],
  [
    'a script control with the button role',
    { href: 'javascript:void(0)', role: 'button' },
    'Button',
  ],
] as const)('classifies %s', (_case, attributes, type) => {
  const result = recognize([anchor(attributes, 'Get in touch')]);

  expect(result?.type).toBe(type);
});

/*** Creates the source anchor which owns the observed destination. */
function anchor(attributes: Readonly<Record<string, string>>, text = ''): WebsiteObservedNode {
  return {
    ...child('anchor', 'a', null, attributes, text),
    links: [{ label: '\n\t', sourceRef: 'surface:anchor', url: TARGET }],
  };
}

/*** Creates one source element, optionally with verified glyph evidence per font size. */
function child(
  name: string,
  tagName: string,
  parent: null | string,
  attributes: Readonly<Record<string, string>>,
  text = '',
  glyphSizes: readonly string[] = [],
): WebsiteObservedNode {
  const observations: WebsiteNodeObservation[] = page.viewports.map(({ id }, index) => ({
    ...observation,
    glyphs: glyphSizes.slice(index, index + 1).map((fontSize) => ({
      color: 'rgb(17, 17, 17)',
      fontFamily: 'Icons',
      fontSize,
      fontSource: { asset: { mediaId: 'font:icons' }, status: 'verified' },
      fontStyle: 'normal',
      fontWeight: '900',
      glyph: '\\f061',
      pseudo: '::before',
      sourceRef: `surface:${name}::before`,
    })),
    viewportId: id,
  }));
  return {
    ...template,
    ancestorSourceRefs: parent === null ? [] : [`surface:${parent}`],
    dom: { attributes, childIndex: name === 'label' ? 1 : 0, tagName },
    observations,
    parentSourceRef: parent === null ? null : `surface:${parent}`,
    sourceRef: `surface:${name}`,
    textRuns:
      text === '' ? [] : [{ end: text.length, sourceRef: `surface:${name}`, start: 0, text }],
  };
}

/*** Recognizes the source and returns the UI node of the anchor. */
function recognize(nodes: readonly WebsiteObservedNode[]): UiNode | undefined {
  const source: WebsiteObservationDocument = {
    ...document,
    pages: [{ ...page, nodes: [...nodes] }],
  };
  const [result] = recognizeWebsiteDocument(source).pages;
  return find(result.root, JSON.stringify(['home', 'surface:anchor']));
}

/*** Finds one emitted UI node by identity. */
function find(node: UiNode, id: string): UiNode | undefined {
  return node.id === id
    ? node
    : (node.children ?? []).map((item) => find(item, id)).find((item) => item !== undefined);
}
