import { expect, test } from 'bun:test';

import type { UiNode } from '@ankhorage/contracts';
import type {
  WebsiteNodeObservation,
  WebsiteObservationDocument,
  WebsiteObservedNode,
} from '@ankhorage/contracts/website';

import { createVisibleCardAndDividerDocument } from '../../../test/fixtures/websiteRecognition';
import { recognizeWebsiteDocument } from '../recognition/recognizeWebsiteDocument.ts';

const CONTROL = 'surface:control';
const CONTROL_ID = JSON.stringify(['home', CONTROL]);
const document = createVisibleCardAndDividerDocument();
const [page] = document.pages;
const [template] = page.nodes;
const [observation] = template.observations;
const viewportIds = page.viewports.map(({ id }) => id);
const { css: capturedCss } = observation;
if (capturedCss === null) throw new Error('Fixture node must carry computed CSS.');
const css = capturedCss;

type Display = 'block' | 'none';

test.each([
  ['a button element', 'button', {}],
  ['a button input', 'input', { type: 'submit' }],
  ['an element with the button role', 'a', { role: 'button' }],
] as const)('emits no UI node for %s hidden in every capture', (_case, tagName, attributes) => {
  const { nodeIds, recognized } = recognize(control(tagName, attributes, () => 'none'));

  expect(nodeIds).not.toContain(CONTROL_ID);
  expect(recognized).toMatchObject({ status: 'unresolved' });
});

test('keeps a button shown in one viewport only', () => {
  const [first] = viewportIds;
  const { nodeIds } = recognize(
    control('button', {}, (viewportId) => (viewportId === first ? 'block' : 'none')),
  );

  expect(nodeIds).toContain(CONTROL_ID);
});

test('keeps a button when a viewport was not captured', () => {
  const node = control('button', {}, () => 'none');
  const { nodeIds } = recognize({ ...node, observations: node.observations.slice(1) });

  expect(nodeIds).toContain(CONTROL_ID);
});

test('keeps other hidden empty elements', () => {
  const { nodeIds } = recognize(control('div', {}, () => 'none'));

  expect(nodeIds).toContain(CONTROL_ID);
});

/*** Creates one childless source control with a red surface and the given per-viewport display. */
function control(
  tagName: string,
  attributes: Readonly<Record<string, string>>,
  displayFor: (viewportId: string) => Display,
): WebsiteObservedNode {
  const observations: WebsiteNodeObservation[] = viewportIds.map((viewportId) => {
    const display = displayFor(viewportId);
    return {
      ...observation,
      css: { ...css, backgroundColor: 'rgb(255, 0, 0)', display },
      rect: display === 'none' ? { height: 0, width: 0, x: 0, y: 0 } : observation.rect,
      viewportId,
    };
  });
  return {
    ...template,
    dom: { ...template.dom, attributes, tagName },
    links: [],
    media: [],
    observations,
    parentSourceRef: template.sourceRef,
    sourceRef: CONTROL,
    textRuns: [],
  };
}

/*** Recognizes the fixture page with the control appended below its root. */
function recognize(node: WebsiteObservedNode) {
  const input: WebsiteObservationDocument = {
    ...document,
    pages: [{ ...page, nodes: [...page.nodes, node] }],
  };
  const [recognized] = recognizeWebsiteDocument(input).pages;
  return {
    nodeIds: ids(recognized.root),
    recognized: recognized.nodes.find((item) => item.id === CONTROL_ID),
  };
}

/*** Collects every emitted UI node identity. */
function ids(node: UiNode): readonly string[] {
  return [node.id, ...(node.children ?? []).flatMap(ids)];
}
