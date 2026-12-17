import { expect, test } from 'bun:test';

import type { UiNode } from '@ankhorage/contracts';
import type { WebsiteComputedCss, WebsiteObservedNode } from '@ankhorage/contracts/website';

import { createDocument } from '../../../test/fixtures/websiteRecognition';

import { websiteStructureFlexFill } from './websiteStructureFlexFill.ts';

const [baseNode] = createDocument('static').pages[0].nodes;
const [baseObservation] = baseNode.observations;
const { css: baseCss } = baseObservation;
if (baseCss === null) throw new Error('Fixture node must carry computed CSS.');

test('gives the only full-width child of a flex row a flex share', () => {
  const row = observed('row', null, { display: 'flex', flexDirection: 'row' }, 1440, 10);
  const child = observed('row/child', 'row', { display: 'block' }, 1420);

  const result = websiteStructureFlexFill(row, [child], [view('row/child')]);

  expect(result[0]?.props).toEqual({ flex: 1 });
});

test('ignores whitespace-only direct text and keeps authored flex values', () => {
  const row = {
    ...observed('row', null, { display: 'flex', flexDirection: 'row' }, 1000),
    textRuns: [{ end: 3, sourceRef: 'row', start: 0, text: '\n  ' }],
  };
  const child = observed('row/child', 'row', { display: 'block' }, 1000);

  expect(websiteStructureFlexFill(row, [child], [view('row/child')])[0]?.props).toEqual({
    flex: 1,
  });
  expect(
    websiteStructureFlexFill(row, [child], [view('row/child', { flex: 3 })])[0]?.props,
  ).toEqual({
    flex: 3,
  });
});

test('does not size children that share the row, are narrower, or sit next to text', () => {
  const row = observed('row', null, { display: 'flex', flexDirection: 'row' }, 1000);
  const first = observed('row/a', 'row', { display: 'block' }, 500);
  const second = observed('row/b', 'row', { display: 'block' }, 500);
  const narrow = observed('row/c', 'row', { display: 'block' }, 400);
  const withText = {
    ...row,
    textRuns: [{ end: 5, sourceRef: 'row', start: 0, text: 'Hello' }],
  };
  const full = observed('row/d', 'row', { display: 'block' }, 1000);

  expect(websiteStructureFlexFill(row, [first, second], [view('row/a'), view('row/b')])).toEqual([
    view('row/a'),
    view('row/b'),
  ]);
  expect(websiteStructureFlexFill(row, [narrow], [view('row/c')])).toEqual([view('row/c')]);
  expect(websiteStructureFlexFill(withText, [full], [view('row/d')])).toEqual([view('row/d')]);
});

test('leaves columns and components without a flex prop untouched', () => {
  const column = observed('col', null, { display: 'flex', flexDirection: 'column' }, 1000);
  const row = observed('row', null, { display: 'flex', flexDirection: 'row' }, 1000);
  const child = observed('x/child', 'row', { display: 'block' }, 1000);
  const columnChild = { ...child, parentSourceRef: 'col' };
  const card: UiNode = { id: 'x/child', type: 'Card' };

  expect(websiteStructureFlexFill(column, [columnChild], [view('x/child')])).toEqual([
    view('x/child'),
  ]);
  expect(websiteStructureFlexFill(row, [child], [card])).toEqual([card]);
});

test('treats missing, unpaired or contradictory measurements as no proof of full width', () => {
  const row = observed('row', null, { display: 'flex', flexDirection: 'row' }, 1000);
  const full = observed('row/child', 'row', { display: 'block' }, 1000);
  const [rowObservation] = row.observations;
  const [fullObservation] = full.observations;
  const nodes = [view('row/child')];

  const otherState = { ...full, observations: [{ ...fullObservation, stateId: 'hover' }] };
  const otherViewport = { ...full, observations: [{ ...fullObservation, viewportId: 'mobile' }] };
  const missing = {
    ...full,
    observations: [
      {
        ...fullObservation,
        availability: { missing: { code: 'x', message: 'x' }, status: 'missing' as const },
        css: null,
        rect: null,
      },
    ],
  };
  const unmeasured = { ...full, observations: [] };
  const narrowOnMobile = {
    ...full,
    observations: [
      fullObservation,
      {
        ...fullObservation,
        rect: { height: 100, width: 300, x: 0, y: 0 },
        viewportId: 'mobile',
      },
    ],
  };
  const rowOnTwoViewports = {
    ...row,
    observations: [rowObservation, { ...rowObservation, viewportId: 'mobile' }],
  };

  for (const child of [otherState, otherViewport, missing, unmeasured]) {
    expect(websiteStructureFlexFill(row, [child], nodes)).toEqual(nodes);
  }
  expect(websiteStructureFlexFill(rowOnTwoViewports, [narrowOnMobile], nodes)).toEqual(nodes);
  expect(websiteStructureFlexFill(rowOnTwoViewports, [full], nodes)).toEqual(nodes);
});

test('keeps a row that is a column in another viewport', () => {
  const row = observed('row', null, { display: 'flex', flexDirection: 'row' }, 1000);
  const child = observed('row/child', 'row', { display: 'block' }, 1000);
  const [rowObservation] = row.observations;
  const [childObservation] = child.observations;
  const responsiveRow = {
    ...row,
    observations: [
      rowObservation,
      {
        ...rowObservation,
        css: { ...rowObservation.css, flexDirection: 'column' },
        viewportId: 'mobile',
      },
    ],
  } as WebsiteObservedNode;
  const responsiveChild = {
    ...child,
    observations: [childObservation, { ...childObservation, viewportId: 'mobile' }],
  };

  expect(websiteStructureFlexFill(responsiveRow, [responsiveChild], [view('row/child')])).toEqual([
    view('row/child'),
  ]);
});

/*** Creates a UiNode View with optional props. */
function view(id: string, props?: UiNode['props']): UiNode {
  return { id, type: 'View', ...(props === undefined ? {} : { props }) };
}

/*** Creates an observed flex-layout node with a measured border box in the first viewport. */
function observed(
  sourceRef: string,
  parentSourceRef: null | string,
  css: Partial<WebsiteComputedCss>,
  width: number,
  padding = 0,
): WebsiteObservedNode {
  const edge = `${String(padding)}px`;
  return {
    ...baseNode,
    media: [],
    observations: [
      {
        ...baseObservation,
        css: Object.assign({}, baseCss, css, {
          padding: { bottom: '0px', left: edge, right: edge, top: '0px' },
          position: 'static',
        }),
        rect: { height: 100, width, x: 0, y: 0 },
      },
    ],
    parentSourceRef,
    sourceRef,
    textRuns: [],
  };
}
