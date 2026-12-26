import { expect, test } from 'bun:test';

import type { UiNode } from '@ankhorage/contracts';
import type { WebsitePageRecognition } from '@ankhorage/contracts/website';

import expectedZoraTree from '../../../test/fixtures/website-recognition-zora.v1.json' with { type: 'json' };
import { createDocument, sourceRefsFor } from '../../../test/fixtures/websiteRecognition';

import { recognizeWebsiteStructure } from './recognizeWebsiteStructure.ts';

test('recognizes equivalent static, React-like, and Elementor-like DOM hierarchies', () => {
  const pages = variants.map((variant) => recognizedPage(createDocument(variant)));
  const semanticTrees = pages.map((page) => normalizeTree(page.root));

  expect(semanticTrees as unknown).toEqual([
    expectedSemanticTree,
    expectedSemanticTree,
    expectedSemanticTree,
  ]);
  expect(expectedZoraTree as unknown).toEqual(expectedSemanticTree);
  expect(sourceRefsFor(createDocument('static'))).not.toEqual(
    sourceRefsFor(createDocument('react')),
  );
  expect(sourceRefsFor(createDocument('react'))).not.toEqual(
    sourceRefsFor(createDocument('elementor')),
  );
});

function recognizedPage(
  document: Parameters<typeof recognizeWebsiteStructure>[0],
): WebsitePageRecognition {
  return recognizeWebsiteStructure(document)[0];
}

function normalizeTree(node: UiNode): unknown {
  return JSON.parse(JSON.stringify(node, removeSourceIdentity));
}

function removeSourceIdentity(key: string, value: unknown): unknown {
  return key === 'id' || key === 'sourceRef' ? undefined : value;
}

const variants = ['static', 'react', 'elementor'] as const;
const expectedSemanticTree: unknown = {
  children: [
    {
      children: [
        {
          children: [
            {
              children: [
                {
                  children: [
                    {
                      children: [{ props: { text: 'Welcome', weight: 'regular' }, type: 'Text' }],
                      props: { level: 2, weight: 'regular' },
                      type: 'Heading',
                    },
                    {
                      props: { html: 'Our <strong>red styled text</strong> again' },
                      type: 'RichText',
                    },
                  ],
                  props: { bg: 'rgb(250, 250, 250)', padding: '24px', radius: '12px' },
                  type: 'Card',
                },
                {
                  children: [
                    {
                      props: {
                        alt: 'A team at work',
                        height: 100,
                        source: { mediaId: 'asset:team' },
                        width: 300,
                      },
                      type: 'Image',
                    },
                  ],
                  props: { bg: 'rgb(250, 250, 250)', padding: '24px', radius: '12px' },
                  type: 'Card',
                },
                {
                  children: [
                    {
                      children: [
                        {
                          props: {
                            children: 'Contact us',
                            href: 'https://example.test/contact',
                            weight: 'regular',
                          },
                          type: 'Link',
                        },
                      ],
                      props: {
                        borderColor: 'rgb(0, 0, 0)',
                        borderWidth: 0,
                        m: '0px',
                        p: '0px',
                      },
                      type: 'View',
                    },
                  ],
                  props: { bg: 'rgb(250, 250, 250)', padding: '24px', radius: '12px' },
                  type: 'Card',
                },
              ],
              props: { borderColor: 'rgb(0, 0, 0)', borderWidth: 0, m: '0px', p: '0px' },
              type: 'Grid',
            },
            {
              props: {
                borderColor: 'rgb(0, 0, 0)',
                borderWidth: 0,
                m: '0px',
                p: '0px',
              },
              type: 'View',
            },
            { type: 'View' },
          ],
          props: {
            borderColor: 'rgb(0, 0, 0)',
            borderWidth: 0,
            m: '0px',
            p: '0px',
          },
          type: 'View',
        },
      ],
      type: 'View',
    },
  ],
  type: 'View',
};
