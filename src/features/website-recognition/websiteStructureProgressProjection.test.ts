import { expect, test } from 'bun:test';

import type { WebsiteObservedNode } from '@ankhorage/contracts/website';

import { websiteRecognitionProgressLinksDocument } from '../../../test/fixtures/websiteRecognitionProgressLinks';
import { recognizeWebsiteDocument } from '../recognition/recognizeWebsiteDocument';

const bar = '#progress';
const fill = '#progress > fill';
const transition = 'width 1s cubic-bezier(0.42, 0, 0.58, 1) 0s';

test('projects a fill that declares a width transition and was observed growing', () => {
  const progress = recognizeProgress(transition, [0, 70]);

  expect(progress.ui?.props).toMatchObject({ animated: true, max: 10, value: 7 });
});

test('reads an omitted transition property as the default all', () => {
  expect(recognizeProgress('0.6s', [0, 70]).ui?.props).toMatchObject({ animated: true });
});

test.each([
  ['declares no duration', 'all 0s ease 0s', [0, 70]],
  ['transitions only its color', 'background-color 1s ease 0s', [0, 70]],
  ['never changes width', transition, [70, 70]],
] as const)('leaves animation absent when the fill %s', (_case, declared, widths) => {
  expect(recognizeProgress(declared, widths).ui?.props).not.toHaveProperty('animated');
});

test('keeps fill and track paints as evidence instead of choosing a theme color', () => {
  const progress = recognizeProgress(transition, [0, 70]);
  const observed = (name: string) =>
    progress.recognized?.props.find((prop) => prop.name.endsWith(`:theme-color:${name}`))?.value;

  expect(observed('color')).toMatchObject({ observed: { color: 'rgb(217, 51, 58)' } });
  expect(observed('trackColor')).toMatchObject({ observed: { color: 'rgb(238, 238, 238)' } });
  expect(progress.ui?.props).not.toHaveProperty('color');
  expect(progress.ui?.props).not.toHaveProperty('trackColor');
});

test('identifies the painted fill of a full bar', () => {
  const progress = recognizeProgress(transition, [0, 100], '10');
  const color = progress.recognized?.props.find((prop) => prop.name.endsWith(':theme-color:color'));

  expect(progress.ui?.props).toMatchObject({ animated: true, max: 10, value: 10 });
  expect(color?.value).toMatchObject({ observed: { color: 'rgb(217, 51, 58)' } });
});

/*** Recognizes the progress fixture with painted boxes and two captured fill widths. */
function recognizeProgress(
  declared: string,
  [before, after]: readonly [number, number],
  value?: string,
) {
  const document = websiteRecognitionProgressLinksDocument();
  const [page] = document.pages;
  const nodes = page.nodes.map((node) => {
    if (node.sourceRef === bar)
      return captured(announcing(node, value), 'rgb(238, 238, 238)', [100, 100]);
    return node.sourceRef === fill
      ? captured(node, 'rgb(217, 51, 58)', [before, after], declared)
      : node;
  });
  const states = [...page.states, { id: 'triggered', name: 'Triggered' }];
  const [recognized] = recognizeWebsiteDocument({
    ...document,
    pages: [{ ...page, nodes, states }],
  }).pages;
  const id = `["home","${bar}"]`;
  return {
    recognized: recognized.nodes.find((node) => node.id === bar || node.id === id),
    ui: find(recognized.root, id),
  };
}

/*** Replaces the announced value of the fixture progressbar. */
function announcing(node: WebsiteObservedNode, value: string | undefined): WebsiteObservedNode {
  if (value === undefined) return node;
  return {
    ...node,
    dom: { ...node.dom, attributes: { ...node.dom.attributes, 'aria-valuenow': value } },
    observations: node.observations.map((observation) => ({
      ...observation,
      semanticAttributes: { ...observation.semanticAttributes, 'aria-valuenow': value },
    })),
  };
}

/*** Captures one painted box before and after its activation. */
function captured(
  node: WebsiteObservedNode,
  backgroundColor: string,
  widths: readonly [number, number],
  declared?: string,
): WebsiteObservedNode {
  const at = (stateId: string, width: number) =>
    node.observations.map((observation) => ({
      ...observation,
      css:
        observation.css === null
          ? null
          : {
              ...observation.css,
              backgroundColor,
              ...(declared === undefined ? {} : { transition: declared }),
            },
      rect: observation.rect === null ? null : { ...observation.rect, width },
      stateId,
    }));
  return { ...node, observations: [...at('default', widths[0]), ...at('triggered', widths[1])] };
}

/*** Finds one emitted UiNode by its page-qualified identity. */
function find(
  node: ReturnType<typeof recognizeWebsiteDocument>['pages'][number]['root'],
  id: string,
): typeof node | undefined {
  if (node.id === id) return node;
  return node.children?.map((child) => find(child, id)).find((child) => child !== undefined);
}
