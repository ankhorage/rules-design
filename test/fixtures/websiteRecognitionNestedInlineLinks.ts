import type { WebsiteObservationDocument, WebsiteObservedNode } from '@ankhorage/contracts/website';

import { websiteObservationDocumentFixture } from './websiteObservationDocument';

/*** Creates one wrapped paragraph whose second link is nested, with nodes captured out of order. */
export function websiteRecognitionNestedInlineLinksDocument(): WebsiteObservationDocument {
  const document = websiteObservationDocumentFixture();
  const [page] = document.pages;
  const source = page.nodes.find((node) => node.sourceRef === '#hero-image');
  if (source === undefined) throw new Error('Missing source fixture node.');
  return {
    ...document,
    pages: [{ ...page, nodes: [...page.nodes, ...paragraphNodes(source)] }],
  };
}

/*** Creates a container, paragraph, inline wrapper, and two source-backed anchors. */
function paragraphNodes(source: WebsiteObservedNode): readonly WebsiteObservedNode[] {
  const base = { ...source, media: [] };
  return [
    { ...base, dom: { attributes: {}, childIndex: 40, tagName: 'article' }, sourceRef: '#story' },
    {
      ...base,
      dom: { attributes: {}, childIndex: 0, tagName: 'p' },
      parentSourceRef: '#story',
      sourceRef: '#copy',
      textRuns: [
        { domChildIndex: 0, end: 5, sourceRef: '#copy:text-1', start: 0, text: 'Read ' },
        { domChildIndex: 2, end: 11, sourceRef: '#copy:text-2', start: 5, text: ' then ' },
      ],
    },
    {
      ...base,
      dom: { attributes: {}, childIndex: 1, domChildIndex: 3, tagName: 'span' },
      parentSourceRef: '#copy',
      sourceRef: '#copy > span',
    },
    anchorNode(base, '#copy > span > a.second', '#copy > span', 0, 'second'),
    anchorNode(base, '#copy > a.first', '#copy', 1, 'first'),
  ];
}

/*** Creates one anchor at an observed DOM child position. */
function anchorNode(
  source: WebsiteObservedNode,
  sourceRef: string,
  parentSourceRef: string,
  domChildIndex: number,
  text: string,
): WebsiteObservedNode {
  return {
    ...source,
    dom: { attributes: {}, childIndex: 0, domChildIndex, tagName: 'a' },
    links: [{ label: text, sourceRef, url: `https://example.test/${text}` }],
    parentSourceRef,
    sourceRef,
    textRuns: [{ end: text.length, sourceRef: `${sourceRef}:text`, start: 0, text }],
  };
}
