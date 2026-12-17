import { expect, test } from 'bun:test';

import {
  node,
  observation,
  observedNode,
  skipLinkDocument,
  withoutDocumentWrapper,
  withSkipObservations,
} from '../../../test/fixtures/skipLinkObservationDocument';
import { recognizeWebsiteDocument } from '../recognition/recognizeWebsiteDocument';

test('emits page-local evidence for a leading same-document link to a main landmark', () => {
  const recognition = recognizeWebsiteDocument(skipLinkDocument());
  const [page] = recognition.pages;

  expect(page.skipLinks).toEqual([
    {
      evidence: ['leading-focusable', 'landmark-target', 'visually-hidden-until-focus'],
      id: '["skip-link","home","skip"]',
      nodeId: '["home","skip"]',
      sourceRef: 'skip',
      targetSourceRef: 'content',
    },
  ]);
  expect(recognition.siteChrome).toEqual({ candidates: [] });
});

test('preserves an ordinary leading fragment link without focus-only visibility evidence', () => {
  const document = skipLinkDocument();
  const [page] = document.pages;
  const skip = observedNode(page.nodes, 'skip');
  const content = observedNode(page.nodes, 'content');
  const recognition = recognizeWebsiteDocument({
    ...document,
    pages: [
      {
        ...page,
        nodes: page.nodes.map((node) =>
          node.sourceRef === 'skip' ? { ...skip, observations: content.observations } : node,
        ),
      },
    ],
  });

  expect(recognition.pages[0]?.skipLinks).toBeUndefined();
});

test('verifies a clipped off-canvas leading link when the scraper observes no focus state', () => {
  const document = withSkipObservations(
    (clipped) => [clipped],
    [{ id: 'default', name: 'default' }],
  );
  const recognition = recognizeWebsiteDocument(document);

  expect(recognition.pages[0]?.skipLinks).toEqual([
    {
      evidence: ['leading-focusable', 'landmark-target'],
      id: '["skip-link","home","skip"]',
      nodeId: '["home","skip"]',
      sourceRef: 'skip',
      targetSourceRef: 'content',
    },
  ]);
  expect(recognition.siteChrome).toEqual({ candidates: [] });
});

test('keeps a leading fragment link that stays visible when no focus state is observed', () => {
  const document = withSkipObservations(
    () => [observation('default', { height: 40, width: 200, x: 0, y: 0 })],
    [{ id: 'default', name: 'default' }],
  );

  expect(recognizeWebsiteDocument(document).pages[0]?.skipLinks).toBeUndefined();
});

test('rejects a hidden link whose observed focus state keeps it hidden', () => {
  const document = withSkipObservations(
    (clipped) => [clipped, observation('focus', { height: 1, width: 1, x: -1, y: -1 })],
    [
      { id: 'default', name: 'default' },
      { id: 'focus', name: 'focus' },
    ],
  );

  expect(recognizeWebsiteDocument(document).pages[0]?.skipLinks).toBeUndefined();
});

test('orders a leading link below the unobserved document wrapper the scraper reports', () => {
  const document = withoutDocumentWrapper();
  const recognition = recognizeWebsiteDocument(document);

  expect(recognition.pages[0]?.skipLinks?.map((skip) => skip.sourceRef)).toEqual(['skip']);
});

test('rejects a link that an earlier focusable element precedes below the same unobserved root', () => {
  const document = withoutDocumentWrapper((page) => [
    ...page.nodes.map((candidate) =>
      candidate.sourceRef === 'skip'
        ? { ...candidate, dom: { ...candidate.dom, childIndex: 1 } }
        : candidate,
    ),
    node('earlier-control', 'body', 0, 'button', {}, [
      observedNode(page.nodes, 'content').observations[0],
    ]),
  ]);

  expect(recognizeWebsiteDocument(document).pages[0]?.skipLinks).toBeUndefined();
});

test('rejects a link when an earlier focusable element sits under a different unobserved root', () => {
  const document = withoutDocumentWrapper((page) => [
    ...page.nodes,
    node('other-control', 'other-root', 0, 'button', {}, [
      observedNode(page.nodes, 'content').observations[0],
    ]),
  ]);

  expect(recognizeWebsiteDocument(document).pages[0]?.skipLinks).toBeUndefined();
});

test('rejects a focus-only fragment link removed from keyboard navigation', () => {
  const document = skipLinkDocument();
  const [page] = document.pages;
  const skip = observedNode(page.nodes, 'skip');
  const recognition = recognizeWebsiteDocument({
    ...document,
    pages: [
      {
        ...page,
        nodes: page.nodes.map((node) =>
          node.sourceRef === 'skip'
            ? {
                ...skip,
                dom: { ...skip.dom, attributes: { ...skip.dom.attributes, tabindex: '-2' } },
              }
            : node,
        ),
      },
    ],
  });

  expect(recognition.pages[0]?.skipLinks).toBeUndefined();
});

test('rejects a fragment whose DOM ID resolves to more than one observed target', () => {
  const document = skipLinkDocument();
  const [page] = document.pages;
  const content = observedNode(page.nodes, 'content');
  const recognition = recognizeWebsiteDocument({
    ...document,
    pages: [
      {
        ...page,
        nodes: [
          ...page.nodes,
          node('duplicate-content', 'body', 2, 'div', { id: 'content' }, content.observations),
        ],
      },
    ],
  });

  expect(recognition.pages[0]?.skipLinks).toBeUndefined();
});

test('omits ambiguous same-document navigation evidence', () => {
  const document = skipLinkDocument();
  const [page] = document.pages;
  const ambiguousLink = observedNode(page.nodes, 'skip');
  const content = observedNode(page.nodes, 'content');
  const recognition = recognizeWebsiteDocument({
    ...document,
    pages: [
      {
        ...page,
        nodes: [
          ...page.nodes
            .filter((node) => !['content', 'skip'].includes(node.sourceRef))
            .map((node) =>
              node.sourceRef === 'ordinary-link' ? { ...node, parentSourceRef: 'content' } : node,
            ),
          node('earlier-control', 'body', 0, 'button', {}, [ambiguousLink.observations[0]]),
          {
            ...ambiguousLink,
            dom: { ...ambiguousLink.dom, childIndex: 1 },
            parentSourceRef: 'body',
          },
          {
            ...content,
            dom: { ...content.dom, childIndex: 2 },
          },
        ],
      },
    ],
  });

  expect(recognition.pages[0]?.skipLinks).toBeUndefined();
});
