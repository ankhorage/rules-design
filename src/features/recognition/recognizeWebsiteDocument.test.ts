import { createHash } from 'node:crypto';

import type { SerializableValue, UiNode } from '@ankhorage/contracts';
import type { WebsiteObservationDocument } from '@ankhorage/contracts/website';
import { expect, test } from 'bun:test';

import expectedRecognition from '../../../test/fixtures/website-recognition-expected.v1.json' with { type: 'json' };
import observationDocument from '../../../test/fixtures/website-recognition-observation.v1.json' with { type: 'json' };
import {
  websiteAnimationObservationDocumentFixture,
  websiteObservationDocumentFixture,
} from '../../../test/fixtures/websiteObservationDocument';
import {
  createVisibleCardAndDividerDocument,
  createWebsiteRegionDocument,
} from '../../../test/fixtures/websiteRecognition';
import { recognizeWebsiteDocument } from './recognizeWebsiteDocument';

const expectedRecognitionSha256 =
  '2bf47aca86764d0927e4cee4854f1599f8ff0589fc2c16f120a5c20fc806e5b9';
const canonicalObservation = observationDocument as unknown as WebsiteObservationDocument;

test('matches the immutable canonical two-page website recognition JSON acceptance fixture', async () => {
  const recognition = recognizeWebsiteDocument(canonicalObservation);
  const serialized = JSON.stringify(recognition);
  const home = page(recognition, 'home');
  const about = page(recognition, 'about');
  const homeRichText = node(home, '["home","#richtext"]');

  expect(withoutRenderableRoots(recognition)).toEqual(withoutRenderableRoots(expectedRecognition));
  expect(
    createHash('sha256')
      .update(
        await Bun.file(
          new URL('../../../test/fixtures/website-recognition-expected.v1.json', import.meta.url),
        ).text(),
      )
      .digest('hex'),
  ).toBe(expectedRecognitionSha256);
  expect(JSON.stringify(JSON.parse(serialized))).toBe(serialized);
  expect(recognition).toEqual(recognizeWebsiteDocument(canonicalObservation));
  expect(recognition.pages).toHaveLength(2);
  expect(recognition.navigation.map((item) => item.label)).toEqual(['About', 'Home']);
  expect(
    (uiNode(home.root, '["home","#grid"]').children ?? []).filter((child) => child.type === 'Card'),
  ).toHaveLength(3);
  expect(homeRichText.props.find((property) => property.name === 'color')?.value).toBe(
    'rgb(17, 17, 17)',
  );
  expect(
    recognition.pages
      .flatMap((recognizedPage) => recognizedPage.nodes)
      .every((recognizedNode) => recognizedNode.sourceRefs.every(isQualified)),
  ).toBe(true);
  expect(recognition.media.map((media) => media.id)).toEqual([
    'asset\u0000asset:about',
    'asset\u0000asset:css-logo',
    'asset\u0000asset:hero',
    'asset\u0000asset:source-only',
  ]);
  expectSourceOnlyMedia(recognition);
  expectTabletGrid(node(home, '["home","#page"]'));
  expect(
    node(home, '["home","#missing"]').props.some((property) =>
      property.name.startsWith('unresolved:default:desktop:'),
    ),
  ).toBe(true);
  expect(about.nodes.some((recognizedNode) => recognizedNode.id === '["about","#grid"]')).toBe(
    true,
  );
});

test('assembles deterministic page-qualified structural and factual recognition without dropping source evidence', () => {
  const document = websiteObservationDocumentFixture();
  const recognition = recognizeWebsiteDocument(document);
  const serialized = JSON.stringify(recognition);
  const home = recognition.pages.find((page) => page.id === 'home');
  const pricing = recognition.pages.find((page) => page.id === 'pricing');
  const layout = home?.nodes.find((node) => node.id === '["home","#layout"]');
  const detached = home?.nodes.find((node) => node.id === '["home","#detached"]');

  expect(recognition).toEqual(recognizeWebsiteDocument(document));
  expect(JSON.stringify(JSON.parse(serialized))).toBe(serialized);
  expect(home?.nodes.map((node) => node.id)).toContain('["home","#parent > span.inline-red"]');
  expect(pricing?.nodes.map((node) => node.id)).toContain('["pricing","#layout"]');
  expect(
    layout?.responsive.some(
      (variant) =>
        variant.viewportId === 'mobile' &&
        variant.props.some(
          (property) => property.name === 'gridTemplateColumns' && property.value === '1fr',
        ),
    ),
  ).toBe(true);
  expect(
    detached?.props.some(
      (property) =>
        property.name === 'unresolved:default:desktop:computed-css' &&
        JSON.stringify(property.value) ===
          JSON.stringify({ code: 'computed-style-unavailable', message: 'The node was detached.' }),
    ),
  ).toBe(true);
  expect(recognition.designTokens.every((token) => token.sourceRefs.every(isQualified))).toBe(true);
  expect(
    recognition.pages.flatMap((page) => page.nodes).every((node) => isQualified(node.id)),
  ).toBe(true);
});

test('assembles animation evidence per observed state without creating pseudo-element nodes', () => {
  const recognition = recognizeWebsiteDocument(websiteAnimationObservationDocumentFixture());
  const home = page(recognition, 'home');
  const animated = node(home, '["home","#animated"]');
  const missingPseudo = node(home, '["home","#missing-pseudo"]');

  expect(
    JSON.stringify(animated.props.find((property) => property.name === 'animationEvidence')?.value),
  ).toContain('"value":"0px"');
  expect(
    JSON.stringify(
      animated.responsive
        .find((variant) => variant.viewportId === 'desktop')
        ?.props.find((property) => property.name === 'state:settled:animationEvidence')?.value,
    ),
  ).toContain('"value":"75px"');
  expect(missingPseudo.props.some((property) => property.name.includes('animation-evidence'))).toBe(
    true,
  );
  expect(home.nodes.some((recognizedNode) => recognizedNode.id.includes('::after'))).toBe(false);
});

test('retains qualified animation and missing-channel sources when a transparent parent is folded', () => {
  const recognition = recognizeWebsiteDocument(websiteAnimationObservationDocumentFixture());
  const home = page(recognition, 'home');
  const foldedChild = node(home, '["home","#animated-parent > #animated-child"]');
  const animation = foldedChild.props.find((property) => property.name === 'animationEvidence');
  const missingPseudo = node(home, '["home","#missing-pseudo"]');
  const missingChannel = missingPseudo.props.find((property) =>
    property.name.includes('animation-evidence'),
  );

  expect(foldedChild.sourceRefs).toEqual([
    '["home","#animated-parent"]',
    '["home","#animated-parent > #animated-child"]',
  ]);
  expect(animationSourceRefs(animation?.originalValues)).toEqual([
    '["home","#animated-parent > #animated-child"]',
    '["home","#animated-parent"]',
  ]);
  expect(JSON.stringify(JSON.parse(JSON.stringify(animation)))).toBe(JSON.stringify(animation));
  expect(JSON.stringify(missingChannel?.value)).toContain(
    '"sourceRef":"[\\"home\\",\\"#missing-pseudo\\"]"',
  );
  expect(home.nodes.some((recognizedNode) => recognizedNode.id.includes('::'))).toBe(false);
});

test('rejects ambiguous page-local source identities instead of silently overwriting them', () => {
  const document = websiteAnimationObservationDocumentFixture();
  const page = first(document.pages);
  const duplicate = { ...first(page.nodes) };
  const invalid = { ...document, pages: [{ ...page, nodes: [...page.nodes, duplicate] }] };

  expect(() => recognizeWebsiteDocument(invalid)).toThrow('Duplicate source reference');
});

test('rejects an animation observation whose state is absent from its page', () => {
  const document = websiteAnimationObservationDocumentFixture();
  const page = first(document.pages);
  const invalid = { ...document, pages: [{ ...page, states: page.states.slice(0, 2) }] };

  expect(() => recognizeWebsiteDocument(invalid)).toThrow('Unknown state settled');
});

test('retains source and responsive evidence for visible cards and CSS dividers through the public recognizer', () => {
  const recognition = recognizeWebsiteDocument(createVisibleCardAndDividerDocument());
  const home = page(recognition, 'home');
  const cards = home.nodes.filter((node) => node.componentType === 'Card');
  const realization = node(home, '["home","surface:realization"]');

  expect(cards).toHaveLength(4);
  expect(home.nodes.filter((node) => node.componentType === 'Divider')).toHaveLength(1);
  expect(realization.sourceRefs).toEqual([
    '["home","surface:wrapper"]',
    '["home","surface:realization"]',
  ]);
  expect(
    node(home, '["home","surface:layout"]').responsive.some(
      (variant) => variant.viewportId === 'mobile' && variant.props.length > 0,
    ),
  ).toBe(true);
});

test('retains region source refs and responsive navigation evidence through the public recognizer', () => {
  const recognition = recognizeWebsiteDocument(createWebsiteRegionDocument());
  const home = page(recognition, 'home');
  const primaryNavigation = node(home, '["home","surface:primary-nav"]');
  const mobileNavigation = node(home, '["home","surface:mobile-nav"]');
  const footerCard = node(home, '["home","surface:footer-cta"]');

  expect(
    ['surface:header', 'surface:main', 'surface:footer'].map(
      (sourceRef) => node(home, JSON.stringify(['home', sourceRef])).componentType,
    ),
  ).toEqual(['Header', 'Main', 'Footer']);
  expect(primaryNavigation.componentType).toBe('Nav');
  expect(primaryNavigation.sourceRefs).toEqual(['["home","surface:primary-nav"]']);
  expect(primaryNavigation.props.find((property) => property.name === 'links')?.value).toEqual([
    {
      label: 'Startseite',
      sourceRef: '["home","surface:primary-nav:link:0"]',
      url: 'https://stage.pixelbrandworks.ch/',
    },
    {
      label: 'Produkte',
      sourceRef: '["home","surface:primary-nav:link:1"]',
      url: 'https://stage.pixelbrandworks.ch/produkte/',
    },
    {
      label: 'Über mich',
      sourceRef: '["home","surface:primary-nav:link:2"]',
      url: 'https://stage.pixelbrandworks.ch/ueber-mich/',
    },
    {
      label: 'Kontakt',
      sourceRef: '["home","surface:primary-nav:link:3"]',
      url: 'https://stage.pixelbrandworks.ch/kontakt/',
    },
  ]);
  expect(displayAt(primaryNavigation, 'mobile')).toBe('none');
  expect(displayAt(mobileNavigation, 'mobile')).toBe('flex');
  expect(mobileNavigation.props.find((property) => property.name === 'display')?.value).toBe(
    'none',
  );
  expect(footerCard.componentType).toBe('Card');
  expect(footerCard.sourceRefs).toEqual(['["home","surface:footer-cta"]']);
  expect(footerCard.props.find((property) => property.name === 'backgroundColor')?.value).toBe(
    'rgb(25, 25, 25)',
  );
});

/*** Confirms that serialized source identities retain both page and source components. */
function isQualified(value: string): boolean {
  const parsed: unknown = JSON.parse(value);
  return (
    Array.isArray(parsed) && parsed.length === 2 && parsed.every((part) => typeof part === 'string')
  );
}

/*** Reads the source identity that remains attached to each serialized animation sample. */
function animationSourceRefs(values: readonly SerializableValue[] | undefined): readonly string[] {
  if (values === undefined) throw new Error('Missing animation evidence.');
  return values.map((value) => {
    if (
      value === null ||
      typeof value !== 'object' ||
      Array.isArray(value) ||
      !('sourceRef' in value) ||
      typeof value.sourceRef !== 'string'
    )
      throw new Error('Animation evidence lost its source reference.');
    return value.sourceRef;
  });
}
function first<T>(values: readonly T[]): T {
  const [value] = values;
  if (value === undefined) throw new TypeError('Expected fixture value.');
  return value;
}
function page(
  document: ReturnType<typeof recognizeWebsiteDocument>,
  pageId: string,
): (typeof document.pages)[number] {
  const recognizedPage = document.pages.find((candidate) => candidate.id === pageId);
  if (recognizedPage === undefined) throw new Error(`Missing page ${pageId}.`);
  return recognizedPage;
}
function node(page: ReturnType<typeof recognizeWebsiteDocument>['pages'][number], id: string) {
  const recognizedNode = page.nodes.find((candidate) => candidate.id === id);
  if (recognizedNode === undefined) throw new Error(`Missing node ${id}.`);
  return recognizedNode;
}

function expectSourceOnlyMedia(document: ReturnType<typeof recognizeWebsiteDocument>): void {
  expect(document.media.find((media) => media.id === 'asset\u0000asset:source-only')).toEqual({
    asset: { mediaId: 'asset:source-only' },
    id: 'asset\u0000asset:source-only',
    originalUrl: 'https://example.test/source-only.svg',
    sourceRefs: [],
  });
}

function expectTabletGrid(recognizedNode: ReturnType<typeof node>): void {
  const tablet = recognizedNode.responsive.find((variant) => variant.viewportId === 'tablet');
  expect(
    tablet?.props.some(
      (property) =>
        property.name === 'gridTemplateColumns' && property.value === 'repeat(2, minmax(0px, 1fr))',
    ),
  ).toBe(true);
}

function displayAt(recognizedNode: ReturnType<typeof node>, viewportId: string): unknown {
  return recognizedNode.responsive
    .find((variant) => variant.viewportId === viewportId)
    ?.props.find((property) => property.name === 'display')?.value;
}

function uiNode(node: UiNode, id: string): UiNode {
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    try {
      return uiNode(child, id);
    } catch {
      continue;
    }
  }
  throw new Error(`Missing UI node ${id}.`);
}
function withoutRenderableRoots(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutRenderableRoots);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => key !== 'root')
      .map(([key, nested]) => [
        key,
        key === 'responsive'
          ? withoutCanonicalResponsiveProps(nested)
          : withoutRenderableRoots(nested),
      ]),
  );
}

/*** Keeps the immutable raw-evidence fixture focused while canonical projections are asserted separately. */
function withoutCanonicalResponsiveProps(value: unknown): unknown {
  if (!Array.isArray(value)) return withoutRenderableRoots(value);
  return value
    .filter(
      (variant) =>
        !(
          isRecord(variant) &&
          variant.viewportId === 'desktop' &&
          Array.isArray(variant.props) &&
          variant.props.every(
            (property) =>
              isRecord(property) && (property.name === 'cols' || property.name === 'gap'),
          )
        ),
    )
    .map((variant) => {
      if (!isRecord(variant) || !Array.isArray(variant.props))
        return withoutRenderableRoots(variant);
      return {
        ...variant,
        props: variant.props
          .filter((property) => !(isRecord(property) && property.name === 'cols'))
          .map(withoutRenderableRoots),
      };
    });
}

/*** Narrows a serializable fixture fragment for focused responsive-projection comparisons. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
