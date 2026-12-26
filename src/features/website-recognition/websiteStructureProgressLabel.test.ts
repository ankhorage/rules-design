import { expect, test } from 'bun:test';

import type { UiNode } from '@ankhorage/contracts';
import type { WebsiteNodeObservation, WebsiteObservedNode } from '@ankhorage/contracts/website';

import { websiteRecognitionProgressLinksDocument } from '../../../test/fixtures/websiteRecognitionProgressLinks';
import { recognizeWebsiteDocument } from '../recognition/recognizeWebsiteDocument';

const bar = '#progress';
const fill = '#progress > fill';
const label = '#progress > fill > label';

test.each([
  ['lies outside the progressbar', label, (node: WebsiteObservedNode) => moved(node, 10_000)],
  ['overflows its own fill', fill, (node: WebsiteObservedNode) => resized(node, 1)],
  [
    'sits in a fill without a measured box',
    fill,
    (node: WebsiteObservedNode) => ({
      ...node,
      observations: node.observations.map((observation) => ({ ...observation, rect: null })),
    }),
  ],
  [
    'leaves the progressbar in one captured viewport',
    label,
    (node: WebsiteObservedNode) => ({
      ...node,
      observations: [...node.observations, ...moved(node, 10_000).observations.slice(0, 1)].slice(
        1,
      ),
    }),
  ],
  [
    'is interactive',
    label,
    (node: WebsiteObservedNode) => ({
      ...node,
      links: [{ label: null, sourceRef: label, url: 'https://example.test/skill' }],
    }),
  ],
] as const)('retains an independent label that %s', (_case, sourceRef, change) => {
  const children = progressSiblings(sourceRef, change);

  expect(children.progress?.props).toEqual({ max: 10, value: 7 });
  expect(children.label).toMatchObject({ type: 'RichText' });
});

test('does not promote unmeasured progressbar text into the inside label', () => {
  const document = websiteRecognitionProgressLinksDocument();
  const [page] = document.pages;
  const nodes = page.nodes
    .filter((node) => !node.sourceRef.startsWith(fill))
    .map((node) =>
      node.sourceRef === bar
        ? { ...node, textRuns: [{ end: 3, sourceRef: `${bar}:text`, start: 0, text: '70%' }] }
        : node,
    );
  const [recognized] = recognizeWebsiteDocument({ ...document, pages: [{ ...page, nodes }] }).pages;

  expect(find(recognized.root, `["home","${bar}"]`)?.props).toEqual({ max: 10, value: 7 });
});

test('consumes the announced label while its animated fill still measures zero wide', () => {
  const children = animatedProgress({});

  expect(children.progress?.props).toEqual({
    label: 'Skill progress',
    labelPlacement: 'inside',
    max: 10,
    value: 7,
  });
  expect(children.label).toBeUndefined();
});

test('keeps the source position of a label which fills its flex container', () => {
  const evidence = labelPositionEvidence({ flexGrow: '1' });

  expect(evidence.map((prop) => prop.name)).toContain(
    'unresolved:default:desktop:label-presentation',
  );
  expect(evidence[0]?.value).toMatchObject({
    observed: { paddingLeft: '15px', paddingRight: '0px', textAlign: 'start' },
  });
});

test('states no label position for a box which does not fill its container', () => {
  expect(labelPositionEvidence({ flexGrow: '0' })).toEqual([]);
});

/*** Recognizes the consumed label of a flex fill and returns its position evidence. */
function labelPositionEvidence({ flexGrow }: { readonly flexGrow: string }) {
  const document = websiteRecognitionProgressLinksDocument();
  const [page] = document.pages;
  const padding = { bottom: '0px', left: '15px', right: '0px', top: '0px' };
  const nodes = page.nodes.map((node) => {
    if (node.sourceRef === fill) return styled(node, { display: 'flex' });
    return node.sourceRef === label
      ? styled(node, { flexGrow, padding, textAlign: 'start' })
      : node;
  });
  const [recognized] = recognizeWebsiteDocument({ ...document, pages: [{ ...page, nodes }] }).pages;
  return (
    recognized.nodes
      .find((node) => node.id === `["home","${bar}"]`)
      ?.props.filter((prop) => prop.name.endsWith(':label-presentation')) ?? []
  );
}

test.each([
  ['the progressbar does not announce', { valueText: '70% (Something else)' }],
  ['renders outside the progressbar line', { label: (node: WebsiteObservedNode) => dropped(node) }],
  [
    'is interactive',
    {
      label: (node: WebsiteObservedNode) => ({
        ...node,
        links: [{ label: null, sourceRef: label, url: 'https://example.test/skill' }],
      }),
    },
  ],
  [
    'sits in a hidden fill',
    { fill: (node: WebsiteObservedNode) => styled(node, { opacity: '0' }) },
  ],
  [
    'carries media',
    {
      label: (node: WebsiteObservedNode) => ({
        ...node,
        media: [
          {
            alt: null,
            assetId: 'icon',
            kind: 'image' as const,
            sourceRef: label,
            url: 'https://example.test/icon.png',
          },
        ],
      }),
    },
  ],
] as const)('keeps a separate label that %s under a zero-width fill', (_case, change) => {
  const children = animatedProgress(change);

  expect(children.progress?.props).toEqual({ max: 10, value: 7 });
  expect(children.label).toBeDefined();
});

/*** Recognizes a progressbar captured before its fill animation, with states observing only the bar. */
function animatedProgress(change: {
  readonly valueText?: string;
  readonly fill?: (node: WebsiteObservedNode) => WebsiteObservedNode;
  readonly label?: (node: WebsiteObservedNode) => WebsiteObservedNode;
}): { readonly label: UiNode | undefined; readonly progress: UiNode | undefined } {
  const document = websiteRecognitionProgressLinksDocument();
  const [page] = document.pages;
  const nodes = page.nodes.map((node) => {
    if (node.sourceRef === bar)
      return {
        ...node,
        dom: {
          ...node.dom,
          attributes: { 'aria-valuetext': change.valueText ?? '70% (Skill progress)' },
        },
        observations: [
          ...node.observations,
          ...node.observations.map((observation) => ({ ...observation, stateId: 'triggered' })),
        ],
      };
    if (node.sourceRef === fill) return (change.fill ?? ((item) => item))(resized(node, 0));
    return node.sourceRef === label ? (change.label ?? ((item) => item))(node) : node;
  });
  const states = [...page.states, { id: 'triggered', name: 'Triggered' }];
  const [recognized] = recognizeWebsiteDocument({
    ...document,
    pages: [{ ...page, nodes, states }],
  }).pages;
  return {
    label: find(recognized.root, `["home","${label}"]`),
    progress: find(recognized.root, `["home","${bar}"]`),
  };
}

/*** Moves every captured box below the progressbar. */
function dropped(node: WebsiteObservedNode): WebsiteObservedNode {
  return {
    ...node,
    observations: node.observations.map((observation) => ({
      ...observation,
      rect:
        observation.rect === null ? null : { ...observation.rect, y: observation.rect.y + 10_000 },
    })),
  };
}

/*** Overrides computed style in every capture. */
function styled(
  node: WebsiteObservedNode,
  css: Partial<NonNullable<WebsiteNodeObservation['css']>>,
): WebsiteObservedNode {
  return {
    ...node,
    observations: node.observations.map((observation) => ({
      ...observation,
      css: observation.css === null ? null : { ...observation.css, ...css },
    })),
  };
}

/*** Recognizes the progress fixture with one source node replaced. */
function progressSiblings(
  sourceRef: string,
  change: (node: WebsiteObservedNode) => WebsiteObservedNode,
): { readonly label: UiNode | undefined; readonly progress: UiNode | undefined } {
  const document = websiteRecognitionProgressLinksDocument();
  const [page] = document.pages;
  const [recognized] = recognizeWebsiteDocument({
    ...document,
    pages: [
      {
        ...page,
        nodes: page.nodes.map((node) => (node.sourceRef === sourceRef ? change(node) : node)),
      },
    ],
  }).pages;
  return {
    label: find(recognized.root, `["home","${label}"]`),
    progress: find(recognized.root, `["home","${bar}"]`),
  };
}

/*** Shifts every captured box horizontally. */
function moved(node: WebsiteObservedNode, offset: number): WebsiteObservedNode {
  return {
    ...node,
    observations: node.observations.map((observation) => ({
      ...observation,
      rect:
        observation.rect === null ? null : { ...observation.rect, x: observation.rect.x + offset },
    })),
  };
}

/*** Replaces every captured width. */
function resized(node: WebsiteObservedNode, width: number): WebsiteObservedNode {
  return {
    ...node,
    observations: node.observations.map((observation) => ({
      ...observation,
      rect: observation.rect === null ? null : { ...observation.rect, width },
    })),
  };
}

/*** Finds a renderable node by source identity. */
function find(node: UiNode, id: string): UiNode | undefined {
  return node.id === id
    ? node
    : (node.children ?? []).map((child) => find(child, id)).find((match) => match !== undefined);
}
