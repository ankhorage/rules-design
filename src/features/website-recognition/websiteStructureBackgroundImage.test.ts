import { expect, test } from 'bun:test';

import type { WebsiteObservationDocument } from '@ankhorage/contracts/website';

import { createDocument } from '../../../test/fixtures/websiteRecognition';

import { recognizeWebsiteStructure } from './recognizeWebsiteStructure.ts';
import { websiteStructureBackgroundImage } from './websiteStructureBackgroundImage.ts';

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
  const [observation] = node.observations;
  const other = { ...observation, css: { ...observation.css!, backgroundImage: 'none' } };

  expect(
    websiteStructureBackgroundImage({
      ...node,
      observations: [observation, { ...other, viewportId: 'other' }],
    }),
  ).toBeNull();
});

/*** Creates the card node of the static fixture with one computed background override. */
function nodeWith(css: Readonly<Record<string, string>>) {
  const node = documentWith(css).pages[0]!.nodes.find(
    (item) => item.sourceRef === 'static:card:one',
  );
  return node!;
}

/*** Puts a registered background image on one colored fixture card. */
function documentWith(css: Readonly<Record<string, string>>): WebsiteObservationDocument {
  const document = createDocument('static');
  const [page] = document.pages;
  return {
    ...document,
    pages: [
      {
        ...page!,
        assets: [
          ...page!.assets,
          {
            contentType: null,
            id: 'shape',
            kind: 'image',
            sourceRefs: ['static:card:one'],
            url: URL,
          },
        ],
        nodes: page!.nodes.map((node) =>
          node.sourceRef !== 'static:card:one'
            ? node
            : {
                ...node,
                observations: node.observations.map((observation) => ({
                  ...observation,
                  authored: {
                    ...observation.authored!,
                    background: { kind: 'explicit' as const, value: '#123456' },
                  },
                  css: {
                    ...observation.css!,
                    backgroundImage: `url("${URL}")`,
                    backgroundPosition: '100% 0%',
                    backgroundRepeat: 'no-repeat',
                    backgroundSize: 'auto',
                    ...css,
                  },
                })),
              },
        ),
      },
    ],
  };
}
