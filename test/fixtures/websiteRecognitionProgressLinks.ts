import type { WebsiteObservationDocument, WebsiteObservedNode } from '@ankhorage/contracts/website';

import { websiteObservationDocumentFixture } from './websiteObservationDocument';

/*** Creates a complete document with source-backed progress, nested-link, and RichText link evidence. */
export function websiteRecognitionProgressLinksDocument(): WebsiteObservationDocument {
  const document = websiteObservationDocumentFixture();
  const [page] = document.pages;
  const source = page.nodes.find((node) => node.sourceRef === '#hero-image');
  if (source === undefined) throw new Error('Missing source fixture node.');
  return {
    ...document,
    pages: [{ ...page, nodes: [...page.nodes, ...progressAndLinkNodes(source)] }],
  };
}

/*** Creates one source-backed progress node and its visible label. */
function progressNodes(source: WebsiteObservedNode): readonly WebsiteObservedNode[] {
  return [
    {
      ...source,
      dom: { attributes: {}, childIndex: 30, tagName: 'div' },
      observations: source.observations.map((observation) => ({
        ...observation,
        semanticAttributes: { 'aria-valuemax': '10', 'aria-valuenow': '7', role: 'progressbar' },
      })),
      sourceRef: '#progress',
    },
    {
      ...source,
      dom: { attributes: {}, childIndex: 0, domChildIndex: 0, tagName: 'span' },
      parentSourceRef: '#progress',
      sourceRef: '#progress > label',
      textRuns: [
        { end: 14, sourceRef: '#progress > label:text', start: 0, text: 'Skill progress' },
      ],
    },
  ];
}

/*** Creates a link whose null observed label must be reconstructed from a text descendant. */
function nestedLinkNodes(source: WebsiteObservedNode): readonly WebsiteObservedNode[] {
  return [
    {
      ...source,
      dom: { attributes: {}, childIndex: 31, tagName: 'a' },
      links: [{ label: null, sourceRef: '#nested-label-link', url: 'https://example.test/nested' }],
      media: [],
      sourceRef: '#nested-label-link',
    },
    {
      ...source,
      dom: { attributes: {}, childIndex: 0, domChildIndex: 0, tagName: 'span' },
      media: [],
      parentSourceRef: '#nested-label-link',
      sourceRef: '#nested-label-link > span',
      textRuns: [
        { end: 12, sourceRef: '#nested-label-link > span:text', start: 0, text: 'Nested label' },
      ],
    },
  ];
}

/*** Creates ordered RichText parts with a source-linked inline link carrying distinct style evidence. */
function richTextLinkNodes(source: WebsiteObservedNode): readonly WebsiteObservedNode[] {
  const styledObservations = source.observations.map((observation) => ({
    ...observation,
    css: observation.css === null ? null : { ...observation.css, color: 'rgb(217, 51, 58)' },
  }));
  return [
    {
      ...source,
      dom: { attributes: {}, childIndex: 32, tagName: 'p' },
      media: [],
      sourceRef: '#rich-text-with-link',
      textRuns: [
        {
          domChildIndex: 0,
          end: 5,
          sourceRef: '#rich-text-with-link:text-1',
          start: 0,
          text: 'Read ',
        },
        {
          domChildIndex: 2,
          end: 12,
          sourceRef: '#rich-text-with-link:text-2',
          start: 5,
          text: ' first.',
        },
      ],
    },
    {
      ...source,
      dom: { attributes: {}, childIndex: 0, domChildIndex: 1, tagName: 'a' },
      links: [
        { label: null, sourceRef: '#rich-text-with-link > a', url: 'https://example.test/docs' },
      ],
      media: [],
      observations: styledObservations,
      parentSourceRef: '#rich-text-with-link',
      sourceRef: '#rich-text-with-link > a',
      textRuns: [
        { end: 8, sourceRef: '#rich-text-with-link > a:text', start: 0, text: 'the docs' },
      ],
    },
  ];
}

/*** Combines the focused structural regression cases without changing the shared fixture. */
function progressAndLinkNodes(source: WebsiteObservedNode): readonly WebsiteObservedNode[] {
  return [...progressNodes(source), ...nestedLinkNodes(source), ...richTextLinkNodes(source)];
}
