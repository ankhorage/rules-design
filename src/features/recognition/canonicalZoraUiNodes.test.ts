import type { UiNode } from '@ankhorage/contracts';
import type { WebsiteObservationDocument } from '@ankhorage/contracts/website';
import { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';
import { expect, test } from 'bun:test';

import observationDocument from '../../../test/fixtures/website-recognition-observation.v1.json' with { type: 'json' };
import { websiteObservationDocumentFixture } from '../../../test/fixtures/websiteObservationDocument';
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

  expect(grid?.props).toEqual({ cols: 3, gap: '34px' });
  expect(emptyImage?.type).toBe('View');
  expect(heading?.type).toBe('Heading');
  expect(heading?.props).toEqual({ level: 2, text: 'Heading' });
  expect(heading?.children).toBeUndefined();
  expect(
    page.nodes.find((node) => node.id === '["home","#heading-with-child"]')?.componentType,
  ).toBe('Heading');
  const mobile = page.nodes
    .find((node) => node.id === '["home","#layout"]')
    ?.responsive.find((variant) => variant.viewportId === 'mobile');
  expect(mobile).toEqual({
    props: [
      { name: 'cols', originalValues: [1], value: 1 },
      { name: 'gap', originalValues: ['15.504px'], value: '15.504px' },
    ],
    viewportId: 'mobile',
  });
});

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
  if (schema.type === 'string') return typeof value === 'string';
  if (schema.type === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (schema.type === 'boolean') return typeof value === 'boolean';
  if (schema.type === 'enum') return schema.enum?.includes(value as string | number) ?? false;
  return (
    schema.type === 'media' &&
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
    pages: [{ ...page, nodes: [...page.nodes, heading, richText, emptyImage] }],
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
