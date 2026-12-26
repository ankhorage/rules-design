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
  ['a tab panel', { role: 'tabpanel' }],
  ['a menu', { role: 'menu' }],
  ['a controlled element', { id: 'answer' }],
] as const)('keeps the hidden content of %s', (_case, attributes) => {
  const { nodeIds } = recognize([
    node('toggle', 'button', { 'aria-controls': 'answer' }, shown),
    node('panel', 'div', attributes, hidden),
    node('control', 'button', {}, shown, 'panel'),
  ]);

  expect(nodeIds).toContain(id('panel'));
  expect(nodeIds).toContain(id('control'));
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

/*** Recognizes the nodes and returns the emitted UI identities and the recognition records. */
function recognize(nodes: readonly WebsiteObservedNode[]) {
  const source: WebsiteObservationDocument = {
    ...document,
    pages: [{ ...page, nodes: [...nodes] }],
  };
  const [result] = recognizeWebsiteDocument(source).pages;
  return {
    nodeIds: uiIds(result.root),
    recognized: (name: string) => result.nodes.find((item) => item.id === id(name)),
  };
}

/*** Collects every identity of an emitted UI tree. */
function uiIds(root: UiNode): readonly string[] {
  return [root.id, ...(root.children ?? []).flatMap(uiIds)];
}
