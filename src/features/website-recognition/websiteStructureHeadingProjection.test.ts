import { expect, test } from 'bun:test';

import type { UiNode } from '@ankhorage/contracts';
import type { WebsiteObservationDocument, WebsiteObservedNode } from '@ankhorage/contracts/website';

import { createVisibleCardAndDividerDocument } from '../../../test/fixtures/websiteRecognition';
import { recognizeWebsiteDocument } from '../recognition/recognizeWebsiteDocument.ts';

const document = createVisibleCardAndDividerDocument();
const [page] = document.pages;
const [template] = page.nodes;
const [observation] = template.observations;

test('projects formatted heading segments in source order while retaining their design evidence', () => {
  const heading = node('heading', 'h2', null, [
    { domChildIndex: 0, text: 'Welcome ' },
    { domChildIndex: 3, text: 'today' },
  ]);
  const strong = {
    ...node('strong', 'strong', 'heading', [{ domChildIndex: 0, text: 'home' }], {
      fontFamily: 'Brand Display',
      fontSize: '42px',
      fontWeight: '700',
    }),
    dom: { attributes: {}, childIndex: 1, domChildIndex: 1, tagName: 'strong' },
  };
  const lineBreak = {
    ...node('break', 'br', 'heading'),
    dom: { attributes: {}, childIndex: 2, domChildIndex: 2, tagName: 'br' },
  };
  const result = recognize([heading, strong, lineBreak]);

  expect(result.heading?.props).not.toHaveProperty('text');
  expect(result.heading?.children).toEqual([
    {
      id: sourceId('heading:text:0'),
      props: { text: 'Welcome ', weight: 'regular' },
      type: 'Text',
    },
    { id: sourceId('strong:text:0'), props: { text: 'home', weight: 'bold' }, type: 'Text' },
    { id: sourceId('break:break'), props: { text: '\n', weight: 'regular' }, type: 'Text' },
    { id: sourceId('heading:text:1'), props: { text: 'today', weight: 'regular' }, type: 'Text' },
  ]);
  const strongRecognition = result.recognition.nodes.find((item) => item.id === sourceId('strong'));
  if (strongRecognition === undefined) throw new TypeError('Expected the strong segment evidence.');
  expect(
    strongRecognition.props.some(
      (property) => property.name === 'fontFamily' && property.value === 'Brand Display',
    ),
  ).toBe(true);
  expect(
    strongRecognition.props.some(
      (property) => property.name === 'fontSize' && property.value === '42px',
    ),
  ).toBe(true);
});

test('projects source-proven heading links as canonical Link children without losing their labels', () => {
  const heading = node('heading', 'h2', null, [
    { domChildIndex: 0, text: 'Read ' },
    { domChildIndex: 2, text: ' now' },
  ]);
  const anchor = {
    ...node('anchor', 'a', 'heading', [{ domChildIndex: 0, text: 'the guide' }], {
      fontWeight: '700',
    }),
    dom: { attributes: { target: '_blank' }, childIndex: 1, domChildIndex: 1, tagName: 'a' },
    links: [
      {
        label: 'the guide',
        sourceRef: 'surface:anchor',
        url: 'https://example.test/guide',
      },
    ],
  };
  const result = recognize([heading, anchor]);

  expect(result.heading?.children).toEqual([
    {
      id: sourceId('heading:text:0'),
      props: { text: 'Read ', weight: 'regular' },
      type: 'Text',
    },
    {
      id: sourceId('anchor:text:0'),
      props: {
        children: 'the guide',
        href: 'https://example.test/guide',
        target: '_blank',
        weight: 'bold',
      },
      type: 'Link',
    },
    {
      id: sourceId('heading:text:1'),
      props: { text: ' now', weight: 'regular' },
      type: 'Text',
    },
  ]);
});

/*** Creates one source node with optional source-backed text and exact computed typography. */
function node(
  name: string,
  tagName: string,
  parent: null | string,
  textRuns: readonly { readonly domChildIndex: number; readonly text: string }[] = [],
  css: Readonly<Record<string, string>> = {},
): WebsiteObservedNode {
  return {
    ...template,
    ancestorSourceRefs: parent === null ? [] : [`surface:${parent}`],
    dom: { attributes: {}, childIndex: textRuns.at(0)?.domChildIndex ?? 0, tagName },
    observations: page.viewports.map(({ id }) => ({
      ...observation,
      css: observation.css === null ? null : { ...observation.css, ...css },
      viewportId: id,
    })),
    parentSourceRef: parent === null ? null : `surface:${parent}`,
    sourceRef: `surface:${name}`,
    textRuns: textRuns.map((run, index) => ({
      end: run.text.length,
      sourceRef: `surface:${name}:text:${index}`,
      start: 0,
      ...run,
    })),
  };
}

/*** Recognizes the supplied source tree and returns the emitted heading with its source evidence. */
function recognize(nodes: readonly WebsiteObservedNode[]) {
  const source: WebsiteObservationDocument = {
    ...document,
    pages: [{ ...page, nodes: [...nodes] }],
  };
  const [recognition] = recognizeWebsiteDocument(source).pages;
  return { heading: find(recognition.root, sourceId('heading')), recognition };
}

/*** Mirrors the recognition document's published page-qualified source identity. */
function sourceId(sourceRef: string): string {
  return JSON.stringify(['home', `surface:${sourceRef}`]);
}

/*** Finds one emitted UI node by source identity. */
function find(node: UiNode, id: string): UiNode | undefined {
  return node.id === id
    ? node
    : (node.children ?? []).map((item) => find(item, id)).find((item) => item !== undefined);
}
