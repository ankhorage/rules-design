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

test('uses the sole content landmark when a measured hidden fragment link has no source id target', () => {
  const document = withSkipObservations(
    () => [observation('default', { height: 1, width: 1, x: -1, y: -1 })],
    defaultState,
  );
  const [page] = document.pages;
  const recognition = recognizeWebsiteDocument({
    ...document,
    pages: [
      {
        ...page,
        nodes: page.nodes.map((candidate) =>
          candidate.sourceRef === 'content'
            ? { ...candidate, dom: { ...candidate.dom, attributes: {} } }
            : candidate,
        ),
      },
    ],
  });

  expect(recognition.pages[0]?.skipLinks).toEqual([
    {
      evidence: ['leading-focusable', 'landmark-target'],
      id: '["skip-link","home","skip"]',
      nodeId: '["home","skip"]',
      sourceRef: 'skip',
      targetSourceRef: 'content',
    },
  ]);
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

const defaultState = [{ id: 'default', name: 'default' }];

test('verifies a link positioned fully off-canvas because it stays keyboard-focusable', () => {
  const document = withSkipObservations(
    () => [
      observation('default', { height: 40, width: 200, x: -10000, y: 0 }, { position: 'absolute' }),
    ],
    defaultState,
  );

  expect(recognizeWebsiteDocument(document).pages[0]?.skipLinks?.[0]?.evidence).toEqual([
    'leading-focusable',
    'landmark-target',
  ]);
});

test('rejects a link that CSS removes from keyboard focus, even with a hidden-looking box', () => {
  for (const css of [{ display: 'none' }, { visibility: 'hidden' }, { visibility: 'collapse' }]) {
    const document = withSkipObservations(
      () => [observation('default', { height: 0, width: 0, x: 0, y: 0 }, css)],
      defaultState,
    );

    expect(recognizeWebsiteDocument(document).pages[0]?.skipLinks).toBeUndefined();
  }
});

test('rejects a link without a measured box because hiding is then unproven', () => {
  const document = withSkipObservations(
    () => [{ ...observation('default', null), rect: null }],
    defaultState,
  );

  expect(recognizeWebsiteDocument(document).pages[0]?.skipLinks).toBeUndefined();
});

test('rejects a clipped link below an ancestor that is not rendered', () => {
  const document = withSkipObservations((clipped) => [clipped], defaultState);
  const [page] = document.pages;
  const hiddenAncestor = {
    ...document,
    pages: [
      {
        ...page,
        nodes: page.nodes.map((candidate) =>
          candidate.sourceRef === 'body'
            ? {
                ...candidate,
                observations: [
                  observation('default', { height: 0, width: 0, x: 0, y: 0 }, { display: 'none' }),
                ],
              }
            : candidate,
        ),
      },
    ],
  };

  expect(recognizeWebsiteDocument(hiddenAncestor).pages[0]?.skipLinks).toBeUndefined();
});

test('rejects a clipped link carrying the hidden or inert attribute', () => {
  for (const attribute of ['hidden', 'inert']) {
    const document = withSkipObservations((clipped) => [clipped], defaultState);
    const [page] = document.pages;
    const marked = {
      ...document,
      pages: [
        {
          ...page,
          nodes: page.nodes.map((candidate) =>
            candidate.sourceRef === 'skip'
              ? {
                  ...candidate,
                  dom: {
                    ...candidate.dom,
                    attributes: { ...candidate.dom.attributes, [attribute]: '' },
                  },
                }
              : candidate,
          ),
        },
      ],
    };

    expect(recognizeWebsiteDocument(marked).pages[0]?.skipLinks).toBeUndefined();
  }
});
