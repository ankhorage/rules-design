import { expect, test } from 'bun:test';

import type { UiNode } from '@ankhorage/contracts';
import type {
  WebsiteNodeObservation,
  WebsiteObservationDocument,
  WebsiteObservedNode,
} from '@ankhorage/contracts/website';

import { createVisibleCardAndDividerDocument } from '../../../test/fixtures/websiteRecognition';
import { recognizeWebsiteDocument } from '../recognition/recognizeWebsiteDocument.ts';

const document = createVisibleCardAndDividerDocument();
const [page] = document.pages;
const [template] = page.nodes;
const [observation] = template.observations;
const viewportIds = page.viewports.map(({ id }) => id);
const { css: capturedCss } = observation;
if (capturedCss === null) throw new Error('Fixture node must carry computed CSS.');
const css = capturedCss;

type DisplayFor = (viewportId: string) => 'block' | 'none';
const shown: DisplayFor = () => 'block';
const hidden: DisplayFor = () => 'none';

test.each([
  ['a button', 'button', {}],
  ['a button-styled link', 'a', { class: 'button' }],
  ['a colored box', 'div', {}],
] as const)('emits no UI node for %s hidden in every capture', (_case, tagName, attributes) => {
  const { nodeIds, recognized } = recognize([node('control', tagName, attributes, hidden)]);

  expect(nodeIds).not.toContain(id('control'));
  expect(recognized('control')).toMatchObject({ status: 'unresolved' });
});

test('emits no UI node below a hidden ancestor, although the element computes its own display', () => {
  const { nodeIds } = recognize([
    node('wrapper', 'div', {}, hidden),
    node('control', 'button', {}, shown, 'wrapper'),
  ]);

  expect(nodeIds).not.toContain(id('wrapper'));
  expect(nodeIds).not.toContain(id('control'));
});

test('keeps an element which is shown in one viewport', () => {
  const [first] = viewportIds;
  const { nodeIds } = recognize([
    node('wrapper', 'div', {}, (viewportId) => (viewportId === first ? 'block' : 'none')),
    node('control', 'button', {}, shown, 'wrapper'),
  ]);

  expect(nodeIds).toContain(id('control'));
});

test('keeps an element when a viewport was not captured', () => {
  const control = node('control', 'button', {}, hidden);
  const { nodeIds } = recognize([{ ...control, observations: control.observations.slice(1) }]);

  expect(nodeIds).toContain(id('control'));
});

test.each([
  ['unmarked script content', 'div', {}, 'RichText', { html: 'Opening hours' }],
  ['a menu', 'div', { role: 'menu' }, 'RichText', { html: 'Opening hours' }],
  ['a heading', 'h2', {}, 'Heading', { level: 2, weight: 'regular' }],
] as const)('keeps %s concealed, not dropped', (_case, tagName, attributes, type, props) => {
  const { find, recognized } = recognize([
    node('panel', 'div', {}, hidden),
    written(node('text', tagName, attributes, shown, 'panel'), 'Opening hours'),
  ]);

  expect(find('panel')).toMatchObject({ props: { when: false }, type: 'View' });
  expect(find('text')).toMatchObject({ props, type });
  if (type === 'Heading')
    expect(find('text')?.children).toMatchObject([
      { props: { text: 'Opening hours', weight: 'regular' }, type: 'Text' },
    ]);
  expect(find('text')?.props?.when).toBeUndefined();
  expect(recognized('panel')?.props.map((prop) => prop.name)).toContain('unresolved:visibility');
});

test('keeps the destination of a concealed link behind a gate', () => {
  const { find } = recognize([linked(node('menu', 'a', {}, hidden), 'Prices')]);

  expect(find('menu#concealed')).toMatchObject({ props: { when: false }, type: 'View' });
  expect(find('menu')).toMatchObject({
    props: { children: 'Prices', href: 'https://example.test/prices' },
    type: 'Link',
  });
});

test('keeps a visible link when concealed content sits inside it', () => {
  const { find } = recognize([
    linked(node('link', 'a', {}, shown), 'Prices'),
    {
      ...node('preview', 'img', {}, hidden, 'link'),
      media: [
        {
          alt: null,
          assetId: null,
          kind: 'image',
          sourceRef: 'surface:preview',
          url: 'https://example.test/preview.png',
        },
      ],
    },
  ]);

  expect(find('link')).toMatchObject({
    props: { href: 'https://example.test/prices' },
    type: 'Link',
  });
});

test('leaves the visibility of tab panels to Tabs', () => {
  const { find, recognized } = recognize([
    node('tabs', 'div', {}, shown),
    node('list', 'div', { role: 'tablist' }, shown, 'tabs'),
    node('panel', 'div', { role: 'tabpanel' }, hidden, 'tabs'),
    written(node('text', 'p', {}, shown, 'panel'), 'Opening hours'),
  ]);

  expect(find('tabs')?.type).toBe('Tabs');
  expect(find('panel')).toMatchObject({ type: 'TabPanel' });
  expect(find('panel')?.props?.when).toBeUndefined();
  expect(find('text')).toMatchObject({ props: { html: 'Opening hours' }, type: 'RichText' });
  expect(recognized('panel')?.props.map((prop) => prop.name)).not.toContain(
    'unresolved:visibility',
  );
});

/*** Names the canonical identity of one test node. */
function id(name: string): string {
  return JSON.stringify(['home', `surface:${name}`]);
}

/*** Creates one source element with a red surface and the given per-viewport display. */
function node(
  name: string,
  tagName: string,
  attributes: Readonly<Record<string, string>>,
  displayFor: DisplayFor,
  parent: null | string = null,
): WebsiteObservedNode {
  const observations: WebsiteNodeObservation[] = viewportIds.map((viewportId) => {
    const display = displayFor(viewportId);
    return {
      ...observation,
      css: { ...css, backgroundColor: 'rgb(255, 0, 0)', display },
      viewportId,
    };
  });
  return {
    ...template,
    ancestorSourceRefs: parent === null ? [] : [`surface:${parent}`],
    dom: { attributes, childIndex: 0, tagName },
    observations,
    parentSourceRef: parent === null ? null : `surface:${parent}`,
    sourceRef: `surface:${name}`,
  };
}

/*** Adds one direct text run to a test node. */
function written(source: WebsiteObservedNode, text: string): WebsiteObservedNode {
  return {
    ...source,
    textRuns: [{ end: text.length, sourceRef: source.sourceRef, start: 0, text }],
  };
}

/*** Adds a label and an observed destination to a test node. */
function linked(source: WebsiteObservedNode, label: string): WebsiteObservedNode {
  return {
    ...written(source, label),
    links: [{ label, sourceRef: source.sourceRef, url: 'https://example.test/prices' }],
  };
}

/*** Recognizes the nodes and returns the emitted UI identities and the recognition records. */
function recognize(nodes: readonly WebsiteObservedNode[]) {
  const source: WebsiteObservationDocument = {
    ...document,
    pages: [{ ...page, nodes: [...nodes] }],
  };
  const [result] = recognizeWebsiteDocument(source).pages;
  return {
    find: (name: string) => uiNodes(result.root).find((item) => item.id === id(name)),
    nodeIds: uiNodes(result.root).map((item) => item.id),
    recognized: (name: string) => result.nodes.find((item) => item.id === id(name)),
  };
}

/*** Collects every node of an emitted UI tree. */
function uiNodes(root: UiNode): readonly UiNode[] {
  return [root, ...(root.children ?? []).flatMap(uiNodes)];
}
