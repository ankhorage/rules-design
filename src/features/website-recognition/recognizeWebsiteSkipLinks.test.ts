import { expect, test } from 'bun:test';

import type {
  WebsiteNodeObservation,
  WebsiteObservationDocument,
  WebsiteObservedNode,
} from '@ankhorage/contracts/website';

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

/*** Creates only source evidence that the published scraper observation contract can carry. */
function skipLinkDocument(): WebsiteObservationDocument {
  const defaultObservation = observation('default', { height: 40, width: 200, x: 0, y: 0 });
  const hiddenObservation = observation(
    'default',
    { height: 0, width: 0, x: 0, y: 0 },
    {
      position: 'absolute',
      visibility: 'hidden',
    },
  );
  const focusedObservation = observation('focus', { height: 40, width: 200, x: 0, y: 0 });
  return {
    collectedAt: '2026-12-17T12:00:00.000Z',
    documentId: 'website:skip-link-fixture',
    pages: [
      {
        assets: [],
        id: 'home',
        navigation: [],
        nodes: skipLinkNodes(defaultObservation, hiddenObservation, focusedObservation),
        path: '/',
        states: [
          { id: 'default', name: 'default' },
          { id: 'focus', name: 'focus' },
        ],
        url: 'https://example.test/',
        viewports: [{ devicePixelRatio: 1, height: 900, id: 'desktop', width: 1440 }],
      },
    ],
    schemaVersion: 1,
    site: { id: 'example.test', url: 'https://example.test/' },
    source: {
      crawlerId: 'fixture',
      crawlerVersion: '1.0.0',
      crawlId: 'crawl:skip-link',
      revision: null,
    },
  };
}

/*** Provides the source-ordered DOM evidence for verified and ordinary fragment links. */
function skipLinkNodes(
  defaultObservation: WebsiteNodeObservation,
  hiddenObservation: WebsiteNodeObservation,
  focusedObservation: WebsiteNodeObservation,
): readonly WebsiteObservedNode[] {
  return [
    node('html', null, 0, 'html', {}, [defaultObservation]),
    node('body', 'html', 0, 'body', {}, [defaultObservation]),
    node(
      'skip',
      'body',
      0,
      'a',
      { href: 'https://example.test/#content' },
      [hiddenObservation, focusedObservation],
      [{ label: null, sourceRef: 'skip', url: 'https://example.test/#content' }],
    ),
    node('content', 'body', 1, 'main', { id: 'content' }, [defaultObservation]),
    node(
      'ordinary-link',
      'content',
      0,
      'a',
      { href: 'https://example.test/#section' },
      [defaultObservation],
      [{ label: null, sourceRef: 'ordinary-link', url: 'https://example.test/#section' }],
    ),
    node('section', 'content', 1, 'section', { id: 'section' }, [defaultObservation]),
  ];
}

/*** Creates one complete observed node while keeping the test focused on skip-link evidence. */
function node(
  sourceRef: string,
  parentSourceRef: null | string,
  childIndex: number,
  tagName: string,
  attributes: Readonly<Record<string, string>>,
  observations: readonly WebsiteNodeObservation[],
  links: WebsiteObservedNode['links'] = [],
): WebsiteObservedNode {
  return {
    ancestorSourceRefs: [],
    dom: { attributes, childIndex, tagName },
    links,
    media: [],
    observations,
    parentSourceRef,
    sourceRef,
    textRuns: [],
  };
}

/*** Produces portable visual samples without importing a sibling Scraper fixture. */
function observation(
  stateId: string,
  rect: WebsiteNodeObservation['rect'],
  css: Partial<NonNullable<WebsiteNodeObservation['css']>> = {},
): WebsiteNodeObservation {
  return {
    availability: { missing: null, status: 'available' },
    css: { ...completeCss, ...css },
    provenance: {
      capturedAt: '2026-12-17T12:00:00.000Z',
      method: 'browser',
      sourceUrl: 'https://example.test/',
    },
    rect,
    stateId,
    viewportId: 'desktop',
  };
}

/*** Finds one test node by its stable source evidence. */
function observedNode(
  nodes: readonly WebsiteObservedNode[],
  sourceRef: string,
): WebsiteObservedNode {
  const found = nodes.find((node) => node.sourceRef === sourceRef);
  if (found === undefined) throw new Error(`Missing node ${sourceRef}.`);
  return found;
}

const edges = { bottom: '0px', left: '0px', right: '0px', top: '0px' };
const completeCss = {
  alignContent: 'normal',
  alignItems: 'normal',
  alignSelf: 'auto',
  backgroundColor: 'transparent',
  backgroundImage: 'none',
  backgroundPosition: '0% 0%',
  backgroundRepeat: 'repeat',
  backgroundSize: 'auto',
  borderColor: 'transparent',
  borderRadius: '0px',
  borderWidth: '0px',
  boxShadow: 'none',
  color: 'rgb(0, 0, 0)',
  display: 'block',
  flexBasis: 'auto',
  flexDirection: 'row',
  flexGrow: '0',
  flexShrink: '1',
  flexWrap: 'nowrap',
  fontFamily: 'sans-serif',
  fontSize: '16px',
  fontStyle: 'normal',
  fontWeight: '400',
  gap: 'normal',
  gridAutoColumns: 'auto',
  gridAutoFlow: 'row',
  gridAutoRows: 'auto',
  gridColumn: 'auto',
  gridColumnEnd: 'auto',
  gridColumnStart: 'auto',
  gridRow: 'auto',
  gridRowEnd: 'auto',
  gridRowStart: 'auto',
  gridTemplateColumns: 'none',
  gridTemplateRows: 'none',
  justifyContent: 'normal',
  justifyItems: 'normal',
  justifySelf: 'auto',
  letterSpacing: 'normal',
  lineHeight: 'normal',
  margin: edges,
  opacity: '1',
  order: '0',
  overflow: 'visible',
  overflowX: 'visible',
  overflowY: 'visible',
  padding: edges,
  placeContent: 'normal',
  placeItems: 'normal',
  placeSelf: 'auto',
  position: 'static',
  textAlign: 'start',
  textDecoration: 'none',
  visibility: 'visible',
} satisfies NonNullable<WebsiteNodeObservation['css']>;
