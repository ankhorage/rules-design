import { expect, test } from 'bun:test';

import type { UiNode } from '@ankhorage/contracts';
import type {
  WebsiteObservationDocument,
  WebsiteObservedNode,
  WebsitePageRecognition,
} from '@ankhorage/contracts/website';
import { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';

import observationDocument from '../../../test/fixtures/website-recognition-observation.v1.json' with { type: 'json' };
import { websiteObservationDocumentFixture } from '../../../test/fixtures/websiteObservationDocument';
import { websiteRecognitionNestedInlineLinksDocument } from '../../../test/fixtures/websiteRecognitionNestedInlineLinks';
import { websiteRecognitionProgressLinksDocument } from '../../../test/fixtures/websiteRecognitionProgressLinks';

import { recognizeWebsiteDocument } from './recognizeWebsiteDocument';

const canonicalObservation = observationDocument as unknown as WebsiteObservationDocument;

test('emits only published ZORA component types, props, values, and child compositions', () => {
  const recognition = recognizeWebsiteDocument(canonicalObservation);

  expect(recognition.pages.every((page) => isCanonicalZoraTree(page.root))).toBe(true);
});

test('projects fixed responsive grids and consumes leaf descendants into canonical component props', () => {
  const recognition = recognizeWebsiteDocument(contractBoundaryDocument());
  const [page] = recognition.pages;
  const grid = findUiNode(page.root, '["home","#layout"]');
  const emptyImage = findUiNode(page.root, '["home","#empty-image"]');
  const heading = findUiNode(page.root, '["home","#heading-with-child"]');

  expect(grid?.props).toEqual({
    borderColor: 'rgb(229, 231, 235)',
    borderWidth: 1,
    cols: 3,
    gap: '34px',
    m: '16px',
    p: '24px',
    radius: '12px',
  });
  expect(emptyImage?.type).toBe('View');
  expectHeadingSegments(heading);
  expect(
    page.nodes.find((node) => node.id === '["home","#heading-with-child"]')?.componentType,
  ).toBe('Heading');
  const mobile = page.nodes
    .find((node) => node.id === '["home","#layout"]')
    ?.responsive.find((variant) => variant.viewportId === 'mobile');
  expect(mobile?.props).toContainEqual({
    name: 'cols',
    originalValues: [1],
    value: 1,
  });
  expect(mobile?.props).toContainEqual({
    name: 'gap',
    originalValues: ['15.504px'],
    value: '15.504px',
  });
  expect(mobile?.props).toContainEqual({
    name: 'gridTemplateColumns',
    originalValues: ['1fr'],
    value: '1fr',
  });
});

/*** Asserts the canonical Heading representation retains each source-backed text segment. */
function expectHeadingSegments(heading: UiNode | undefined): void {
  expect(heading?.type).toBe('Heading');
  expect(heading?.props).toEqual({ level: 2, weight: 'regular' });
  expect(heading?.children).toEqual([
    {
      id: '["home","#heading-with-child:text:0"]',
      props: { text: 'Heading', weight: 'regular' },
      type: 'Text',
    },
    {
      id: '["home","#heading-with-child > p:text:0"]',
      props: { text: 'Child', weight: 'regular' },
      type: 'Text',
    },
  ]);
}

test('retains canonical progress, nested link labels, and uncertain inline-link evidence', () => {
  const recognition = recognizeWebsiteDocument(websiteRecognitionProgressLinksDocument());
  const [page] = recognition.pages;
  expectProgressAndLinkRecognition(page);
});

test('gives inline-link evidence only to the emitted RichText that owns the ordered content', () => {
  const [page] = recognizeWebsiteDocument(websiteRecognitionNestedInlineLinksDocument()).pages;
  const owners = page.nodes.filter((node) =>
    node.props.some((prop) => prop.name === 'inlineLinks'),
  );

  expect(owners.map((node) => node.id)).toEqual(['["home","#copy"]']);
  expect(owners[0].props.find((prop) => prop.name === 'inlineLinks')?.value).toEqual([
    {
      href: 'https://example.test/first',
      sourceRef: '["home","#copy > a.first"]',
      text: 'first',
    },
    {
      href: 'https://example.test/second',
      sourceRef: '["home","#copy > span > a.second"]',
      text: 'second',
    },
  ]);
  expect(findUiNode(page.root, '["home","#copy"]')).toMatchObject({
    props: {
      html: 'Read <a href="https://example.test/first">first</a> then <a href="https://example.test/second">second</a>',
    },
    type: 'RichText',
  });
});

/*** Asserts canonical projection and source-linked evidence for the focused recognition regression. */
function expectProgressAndLinkRecognition(page: WebsitePageRecognition): void {
  expectProgressRecognition(page);
  expectLinkRecognition(page);
}

/*** Asserts ARIA-backed progress values and one canonical copy of the proven inside label. */
function expectProgressRecognition(page: WebsitePageRecognition): void {
  const progress = findUiNode(page.root, '["home","#progress"]');
  expect(progress).toEqual({
    id: '["home","#progress"]',
    props: { label: 'Skill progress', labelPlacement: 'inside', max: 10, value: 7 },
    type: 'ProgressBar',
  });
  expect(findUiNode(page.root, '["home","#progress > fill > label"]')).toBeUndefined();
  expect(
    page.nodes.filter((node) => node.id.startsWith('["home","#progress')).map((node) => node.id),
  ).toEqual(['["home","#progress"]', '["home","#progress > fill > label"]']);
  expect(
    page.nodes.find((node) => node.id === '["home","#progress > fill > label"]')?.sourceRefs,
  ).toEqual(['["home","#progress > fill"]', '["home","#progress > fill > label"]']);
}

/*** Asserts link labels and uncertain inline-link evidence without a style-binding claim. */
function expectLinkRecognition(page: WebsitePageRecognition): void {
  const nestedLabelLink = findUiNode(page.root, '["home","#nested-label-link"]');
  const richText = findUiNode(page.root, '["home","#rich-text-with-link"]');
  const richTextRecognition = page.nodes.find(
    (node) => node.id === '["home","#rich-text-with-link"]',
  );
  const inlineLinkRecognition = page.nodes.find(
    (node) => node.id === '["home","#rich-text-with-link > a"]',
  );
  expect(nestedLabelLink).toMatchObject({
    props: { children: 'Nested label', href: 'https://example.test/nested' },
    type: 'Link',
  });
  expect(richText).toMatchObject({ type: 'RichText' });
  expect(richTextRecognition?.props).toContainEqual({
    name: 'inlineLinks',
    originalValues: [
      [
        {
          href: 'https://example.test/docs',
          sourceRef: '["home","#rich-text-with-link > a"]',
          text: 'the docs',
        },
      ],
    ],
    value: [
      {
        href: 'https://example.test/docs',
        sourceRef: '["home","#rich-text-with-link > a"]',
        text: 'the docs',
      },
    ],
  });
  expect(richTextRecognition?.props).toContainEqual({
    name: 'mixedContentOrder',
    originalValues: ['uncertain'],
    value: 'uncertain',
  });
  expect(richTextRecognition?.props.some((prop) => prop.name === 'inlineLinkStyleBinding')).toBe(
    false,
  );
  expect(
    inlineLinkRecognition?.props.some(
      (prop) => prop.name === 'color' && prop.value === 'rgb(217, 51, 58)',
    ),
  ).toBe(true);
}

/*** Verifies every emitted renderable type, prop value, and child against published ZORA metadata. */
function isCanonicalZoraTree(node: UiNode): boolean {
  const meta = zoraComponentMeta(node.type);
  if (meta === undefined) return false;
  return (
    Object.entries(node.props ?? {}).every(([name, value]) => {
      const schema = Object.entries(meta.props).find(([propName]) => propName === name)?.[1];
      return matchesSchema(value, schema);
    }) &&
    (node.children ?? []).every((child) => meta.allowedChildren.includes(child.type)) &&
    (node.children ?? []).every(isCanonicalZoraTree)
  );
}

/*** Retrieves a published component contract by identity without accepting arbitrary registry keys. */
function zoraComponentMeta(componentType: string) {
  return Object.values(ZORA_COMPONENT_META).find((component) => component.name === componentType);
}

/*** Validates the emitted subset's primitive, enum, and portable media values against metadata. */
function matchesSchema(
  value: unknown,
  schema: (typeof ZORA_COMPONENT_META)[string]['props'][string] | undefined,
) {
  if (schema === undefined) return false;
  switch (schema.type) {
    case 'string':
    case 'color':
    case 'radius':
      return typeof value === 'string';
    case 'spacing':
      return typeof value === 'string' || typeof value === 'number';
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'enum':
      return schema.enum?.includes(value as number | string) ?? false;
    case 'media':
      return isMediaReference(value);
    default:
      return false;
  }
}

/*** Narrows the portable media reference projected into canonical component props. */
function isMediaReference(value: unknown): value is { readonly mediaId: string } {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    'mediaId' in value &&
    typeof value.mediaId === 'string'
  );
}

/*** Adds focused observed cases for media, hierarchy, and layout contract boundaries. */
function contractBoundaryDocument(): WebsiteObservationDocument {
  const document = websiteObservationDocumentFixture();
  const [page] = document.pages;
  const source = page.nodes.find((node) => node.sourceRef === '#hero-image');
  if (source === undefined) throw new Error('Missing media fixture node.');
  const heading = {
    ...source,
    dom: { ...source.dom, childIndex: 20, tagName: 'h2' },
    media: [],
    sourceRef: '#heading-with-child',
    textRuns: [{ end: 7, sourceRef: '#heading-with-child:text', start: 0, text: 'Heading' }],
  };
  const layoutWithComputedTracks = computedLayoutNode(page.nodes);
  const richText = {
    ...heading,
    dom: { ...heading.dom, childIndex: 0, tagName: 'p' },
    parentSourceRef: heading.sourceRef,
    sourceRef: '#heading-with-child > p',
    textRuns: [{ end: 5, sourceRef: '#heading-with-child > p:text', start: 0, text: 'Child' }],
  };
  const emptyImage = {
    ...source,
    dom: { ...source.dom, childIndex: 21, tagName: 'img' },
    media: [],
    sourceRef: '#empty-image',
  };
  return {
    ...document,
    pages: [
      {
        ...page,
        nodes: page.nodes
          .map((node) =>
            node.sourceRef === layoutWithComputedTracks.sourceRef ? layoutWithComputedTracks : node,
          )
          .concat([heading, richText, emptyImage]),
      },
    ],
  };
}

/*** Adds focused browser-computed grid evidence without altering shared design-property fixtures. */
function computedLayoutNode(nodes: readonly WebsiteObservedNode[]): WebsiteObservedNode {
  const layout = nodes.find((node) => node.sourceRef === '#layout');
  if (layout === undefined) throw new Error('Missing layout fixture node.');
  return {
    ...layout,
    observations: layout.observations.map((observation) => ({
      ...observation,
      css:
        observation.css === null
          ? null
          : {
              ...observation.css,
              gap: observation.viewportId === 'mobile' ? '15.504px' : '34px',
              gridTemplateColumns:
                observation.viewportId === 'mobile' ? '1fr' : '377.328px 377.328px 377.344px',
            },
    })),
  };
}

/*** Finds a source-derived renderable node by its stable source identity. */
function findUiNode(node: UiNode, id: string): UiNode | undefined {
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const match = findUiNode(child, id);
    if (match !== undefined) return match;
  }
  return undefined;
}
