import { expect, test } from 'bun:test';

import type { UiNode } from '@ankhorage/contracts';
import type { WebsiteObservedNode } from '@ankhorage/contracts/website';

import { websiteRecognitionProgressLinksDocument } from '../../../test/fixtures/websiteRecognitionProgressLinks';
import { recognizeWebsiteDocument } from '../recognition/recognizeWebsiteDocument';

const bar = '#progress';
const fill = '#progress > fill';
const label = '#progress > fill > label';

test.each([
  ['lies outside the progressbar', label, (node: WebsiteObservedNode) => moved(node, 10_000)],
  ['overflows its own fill', fill, (node: WebsiteObservedNode) => resized(node, 1)],
  [
    'sits in a fill without a measured box',
    fill,
    (node: WebsiteObservedNode) => ({
      ...node,
      observations: node.observations.map((observation) => ({ ...observation, rect: null })),
    }),
  ],
  [
    'leaves the progressbar in one captured viewport',
    label,
    (node: WebsiteObservedNode) => ({
      ...node,
      observations: [...node.observations, ...moved(node, 10_000).observations.slice(0, 1)].slice(
        1,
      ),
    }),
  ],
  [
    'is interactive',
    label,
    (node: WebsiteObservedNode) => ({
      ...node,
      links: [{ label: null, sourceRef: label, url: 'https://example.test/skill' }],
    }),
  ],
] as const)('retains an independent label that %s', (_case, sourceRef, change) => {
  const children = progressSiblings(sourceRef, change);

  expect(children.progress?.props).toEqual({ max: 10, value: 7 });
  expect(children.label).toMatchObject({ type: 'RichText' });
});

test('does not promote unmeasured progressbar text into the inside label', () => {
  const document = websiteRecognitionProgressLinksDocument();
  const [page] = document.pages;
  const nodes = page.nodes
    .filter((node) => !node.sourceRef.startsWith(fill))
    .map((node) =>
      node.sourceRef === bar
        ? { ...node, textRuns: [{ end: 3, sourceRef: `${bar}:text`, start: 0, text: '70%' }] }
        : node,
    );
  const [recognized] = recognizeWebsiteDocument({ ...document, pages: [{ ...page, nodes }] }).pages;

  expect(find(recognized.root, `["home","${bar}"]`)?.props).toEqual({ max: 10, value: 7 });
});

/*** Recognizes the progress fixture with one source node replaced. */
function progressSiblings(
  sourceRef: string,
  change: (node: WebsiteObservedNode) => WebsiteObservedNode,
): { readonly label: UiNode | undefined; readonly progress: UiNode | undefined } {
  const document = websiteRecognitionProgressLinksDocument();
  const [page] = document.pages;
  const [recognized] = recognizeWebsiteDocument({
    ...document,
    pages: [
      {
        ...page,
        nodes: page.nodes.map((node) => (node.sourceRef === sourceRef ? change(node) : node)),
      },
    ],
  }).pages;
  return {
    label: find(recognized.root, `["home","${label}"]`),
    progress: find(recognized.root, `["home","${bar}"]`),
  };
}

/*** Shifts every captured box horizontally. */
function moved(node: WebsiteObservedNode, offset: number): WebsiteObservedNode {
  return {
    ...node,
    observations: node.observations.map((observation) => ({
      ...observation,
      rect:
        observation.rect === null ? null : { ...observation.rect, x: observation.rect.x + offset },
    })),
  };
}

/*** Replaces every captured width. */
function resized(node: WebsiteObservedNode, width: number): WebsiteObservedNode {
  return {
    ...node,
    observations: node.observations.map((observation) => ({
      ...observation,
      rect: observation.rect === null ? null : { ...observation.rect, width },
    })),
  };
}

/*** Finds a renderable node by source identity. */
function find(node: UiNode, id: string): UiNode | undefined {
  return node.id === id
    ? node
    : (node.children ?? []).map((child) => find(child, id)).find((match) => match !== undefined);
}
