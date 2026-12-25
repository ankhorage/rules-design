import { expect, test } from 'bun:test';

import type { WebsiteObservationDocument, WebsiteObservedNode } from '@ankhorage/contracts/website';

import { createDocument } from '../../../test/fixtures/websiteRecognition';

import { recognizeWebsiteStructure } from './recognizeWebsiteStructure.ts';
import { websiteStructureBackgroundImage } from './websiteStructureBackgroundImage.ts';

const CARD = 'static:card:one';
const URL = 'https://example.test/shape.png';

test('projects an unrepeated intrinsic background with its position and keeps the color', () => {
  const [page] = recognizeWebsiteStructure(documentWith({}));
  const serialized = JSON.stringify(page.root);

  expect(serialized).toContain(
    JSON.stringify([
      { fit: 'none', position: { x: 1, y: 0 }, source: { mediaId: 'shape' }, type: 'image' },
    ]),
  );
  expect(serialized).toContain('"bg":"#123456"');
  expect(serialized).not.toContain(URL);
});

test('projects nothing for a background the layer contract cannot express', () => {
  const unsupported: readonly Readonly<Record<string, string>>[] = [
    { backgroundRepeat: 'repeat' },
    { backgroundSize: '50% auto' },
    { backgroundPosition: '12px 0%' },
    { backgroundImage: `url("${URL}"), url("${URL}")` },
    { backgroundImage: 'linear-gradient(red, blue)' },
    { backgroundSize: 'cover' },
  ];

  expect(unsupported.map((css) => websiteStructureBackgroundImage(nodeWith(css)))).toEqual(
    unsupported.map(() => null),
  );
});

test('requires every viewport to state the same background', () => {
  const node = nodeWith({});
  const differing = node.observations.flatMap((observation) => [
    observation,
    {
      ...observation,
      css: observation.css === null ? null : { ...observation.css, backgroundImage: 'none' },
      viewportId: 'other',
    },
  ]);

  expect(websiteStructureBackgroundImage({ ...node, observations: differing })).toBeNull();
});

/*** Creates the card node of the static fixture with one computed background override. */
function nodeWith(css: Readonly<Record<string, string>>): WebsiteObservedNode {
  const node = documentWith(css).pages[0]?.nodes.find((item) => item.sourceRef === CARD);
  if (node === undefined) throw new Error('Missing fixture card.');
  return node;
}

/*** Puts a registered background image on one colored fixture card. */
function documentWith(css: Readonly<Record<string, string>>): WebsiteObservationDocument {
  const document = createDocument('static');
  const asset = {
    contentType: null,
    id: 'shape',
    kind: 'image' as const,
    sourceRefs: [CARD],
    url: URL,
  };
  return {
    ...document,
    pages: document.pages.map((page) => ({
      ...page,
      assets: [...page.assets, asset],
      nodes: page.nodes.map((node) => (node.sourceRef === CARD ? withBackground(node, css) : node)),
    })),
  };
}

/*** Gives every captured observation the background image and an authored color beneath it. */
function withBackground(
  node: WebsiteObservedNode,
  css: Readonly<Record<string, string>>,
): WebsiteObservedNode {
  return {
    ...node,
    observations: node.observations.map((observation) => ({
      ...observation,
      ...(observation.authored === undefined
        ? {}
        : {
            authored: {
              ...observation.authored,
              background: { kind: 'explicit' as const, value: '#123456' },
            },
          }),
      css:
        observation.css === null
          ? null
          : {
              ...observation.css,
              backgroundImage: `url("${URL}")`,
              backgroundPosition: '100% 0%',
              backgroundRepeat: 'no-repeat',
              backgroundSize: 'auto',
              ...css,
            },
    })),
  };
}
