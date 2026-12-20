import { expect, test } from 'bun:test';

import type { UiNode } from '@ankhorage/contracts';
import type {
  WebsiteNodeObservation,
  WebsiteObservationDocument,
} from '@ankhorage/contracts/website';

import { websiteObservationDocumentFixture } from '../../../test/fixtures/websiteObservationDocument.js';

import { recognizeWebsiteDocument } from './recognizeWebsiteDocument.js';

test('projects one verified standalone font glyph with its exact selected source observation', () => {
  const recognition = recognizeWebsiteDocument(fontGlyphDocument());
  const [page] = recognition.pages;
  const [glyph] = recognition.glyphs ?? [];
  const fontGlyph = findUiNode(page.root, '["home","#account-icon"]');

  expectRecognizedGlyph(glyph);
  expectProjectedFontGlyph(fontGlyph);
});

/*** Asserts the aggregate recognition keeps every verified source observation of one font glyph. */
function expectRecognizedGlyph(glyph: unknown): void {
  expect(glyph).toEqual({
    font: { mediaId: 'font:account-icons' },
    glyph: '\\f007',
    id: '["font-glyph","font:account-icons","\\\\f007"]',
    observations: [
      {
        color: 'rgb(17, 17, 17)',
        fontFamily: 'Account Icons',
        fontSize: '16px',
        fontStyle: 'normal',
        fontWeight: '900',
        pseudo: '::before',
        sourceRef: '["home","#account-icon::before"]',
        stateId: 'default',
        viewportId: 'desktop',
      },
      {
        color: 'rgb(17, 17, 17)',
        fontFamily: 'Account Icons',
        fontSize: '16px',
        fontStyle: 'normal',
        fontWeight: '900',
        pseudo: '::before',
        sourceRef: '["home","#text-link::before"]',
        stateId: 'default',
        viewportId: 'desktop',
      },
    ],
    sourceRefs: ['["home","#account-icon::before"]', '["home","#text-link::before"]'],
  });
}

/*** Asserts the renderable node selects the one exact standalone source observation. */
function expectProjectedFontGlyph(fontGlyph: unknown): void {
  expect(fontGlyph).toEqual({
    id: '["home","#account-icon"]',
    props: {
      font: { mediaId: 'font:account-icons' },
      glyph: '\\f007',
      observation: {
        color: 'rgb(17, 17, 17)',
        fontFamily: 'Account Icons',
        fontSize: '16px',
        fontStyle: 'normal',
        fontWeight: '900',
        pseudo: '::before',
        sourceRef: '["home","#account-icon::before"]',
        stateId: 'default',
        viewportId: 'desktop',
      },
    },
    type: 'FontGlyph',
  });
}

test('does not project unverified or semantically owned glyph evidence to FontGlyph nodes', () => {
  const recognition = recognizeWebsiteDocument(fontGlyphDocument());
  const [page] = recognition.pages;

  expect(recognition.glyphs).toHaveLength(1);
  expect(findUiNode(page.root, '["home","#unverified-icon"]')?.type).not.toBe('FontGlyph');
  expect(findUiNode(page.root, '["home","#text-link"]')?.type).toBe('Link');
  expect(findUiNode(page.root, '["home","#text-link"]')?.props).toMatchObject({
    children: 'Continue',
    href: 'https://example.test/continue',
  });
  expect(findUiNode(page.root, '["home","#text-link"]')?.type).not.toBe('FontGlyph');
});

/*** Creates verified, unresolved, and semantic font-glyph evidence from one existing complete fixture. */
function fontGlyphDocument(): WebsiteObservationDocument {
  const document = websiteObservationDocumentFixture();
  const [home, ...remainingPages] = document.pages;
  const [{ observations }] = home.nodes;
  const [baseObservation] = observations;
  return {
    ...document,
    pages: [
      {
        ...home,
        nodes: [
          ...home.nodes,
          glyphNode('#account-icon', baseObservation),
          glyphNode('#unverified-icon', baseObservation, 'unresolved'),
          glyphNode('#text-link', baseObservation, 'verified', {
            dom: { attributes: {}, childIndex: 0, tagName: 'a' },
            links: [
              {
                label: 'Continue',
                sourceRef: '#text-link',
                url: 'https://example.test/continue',
              },
            ],
            textRuns: [{ end: 8, sourceRef: '#text-link:text', start: 0, text: 'Continue' }],
          }),
        ],
      },
      ...remainingPages,
    ],
  };
}

/*** Creates source-backed glyph evidence with either a verified or unresolved font association. */
function glyphNode(
  sourceRef: string,
  observation: WebsiteNodeObservation,
  status: 'unresolved' | 'verified' = 'verified',
  overrides: Partial<WebsiteObservationDocument['pages'][number]['nodes'][number]> = {},
) {
  return {
    ancestorSourceRefs: [],
    dom: { attributes: { 'aria-hidden': 'true' }, childIndex: 0, tagName: 'i' },
    links: [],
    media: [],
    observations: [
      {
        ...observation,
        glyphs: [
          {
            color: observation.css?.color ?? 'rgb(17, 17, 17)',
            fontFamily: 'Account Icons',
            fontSize: '16px',
            fontSource:
              status === 'verified'
                ? { asset: { mediaId: 'font:account-icons' }, status }
                : {
                    missing: {
                      code: 'font-unresolved',
                      message: 'No verified font source exists.',
                    },
                    status,
                  },
            fontStyle: 'normal',
            fontWeight: '900',
            glyph: '\\f007',
            pseudo: '::before' as const,
            sourceRef: `${sourceRef}::before`,
          },
        ],
      },
    ],
    parentSourceRef: null,
    sourceRef,
    textRuns: [],
    ...overrides,
  };
}

/*** Finds a source-qualified renderable node without treating a missing node as an assertion failure. */
function findUiNode(node: UiNode | undefined, id: string): UiNode | undefined {
  if (node === undefined) return undefined;
  if (node.id === id) return node;
  return (node.children ?? [])
    .map((child) => findUiNode(child, id))
    .find((child) => child !== undefined);
}
