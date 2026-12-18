import { expect, test } from 'bun:test';

import {
  node,
  observedNode,
  skipLinkDocument,
} from '../../../test/fixtures/skipLinkObservationDocument';
import { recognizeWebsiteDocument } from '../recognition/recognizeWebsiteDocument';

test('uses the sole content landmark contained by a uniquely identified fragment target', () => {
  const recognition = recognizeWebsiteDocument(withContainingFragmentTarget());

  expect(recognition.pages[0]?.skipLinks?.[0]?.targetSourceRef).toBe('content');
});

test('keeps an identified fragment target ordinary when it contains multiple content landmarks', () => {
  const document = withContainingFragmentTarget();
  const [page] = document.pages;
  const content = observedNode(page.nodes, 'content');
  const recognition = recognizeWebsiteDocument({
    ...document,
    pages: [
      {
        ...page,
        nodes: [
          ...page.nodes,
          node('second-content', 'content-container', 1, 'main', {}, content.observations),
        ],
      },
    ],
  });

  expect(recognition.pages[0]?.skipLinks).toBeUndefined();
});

/*** Adds an existing fragment target around, rather than directly on, the semantic content landmark. */
function withContainingFragmentTarget() {
  const document = skipLinkDocument();
  const [page] = document.pages;
  const content = observedNode(page.nodes, 'content');
  return {
    ...document,
    pages: [
      {
        ...page,
        nodes: [
          ...page.nodes.map((candidate) =>
            candidate.sourceRef === 'content'
              ? {
                  ...content,
                  dom: { ...content.dom, attributes: {}, childIndex: 0 },
                  parentSourceRef: 'content-container',
                }
              : candidate,
          ),
          node('content-container', 'body', 1, 'div', { id: 'content' }, content.observations),
        ],
      },
    ],
  };
}
