import { expect, test } from 'bun:test';

import type { SerializableValue } from '@ankhorage/contracts';

import { websiteAnimationObservationDocumentFixture } from '../../../test/fixtures/websiteObservationDocument';

import { recognizeWebsiteDocument } from './recognizeWebsiteDocument';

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
  const observedPage = first(document.pages);
  const duplicate = { ...first(observedPage.nodes) };
  const invalid = {
    ...document,
    pages: [{ ...observedPage, nodes: [...observedPage.nodes, duplicate] }],
  };

  expect(() => recognizeWebsiteDocument(invalid)).toThrow('Duplicate source reference');
});

test('rejects an animation observation whose state is absent from its page', () => {
  const document = websiteAnimationObservationDocumentFixture();
  const observedPage = first(document.pages);
  const invalid = {
    ...document,
    pages: [{ ...observedPage, states: observedPage.states.slice(0, 2) }],
  };

  expect(() => recognizeWebsiteDocument(invalid)).toThrow('Unknown state settled');
});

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
