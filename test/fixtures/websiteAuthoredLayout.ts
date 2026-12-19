import type {
  WebsiteAuthoredStyle,
  WebsiteAuthoredValue,
  WebsiteBackgroundOrigin,
  WebsiteComputedCss,
  WebsiteObservedNode,
  WebsiteResolvedAuthoredValue,
} from '@ankhorage/contracts/website';

import { createDocument } from './websiteRecognition';

const [baseNode] = createDocument('static').pages[0].nodes;
const [baseObservation] = baseNode.observations;
const { css: baseCss } = baseObservation;
if (baseCss === null) throw new Error('Fixture node must carry computed CSS.');

/*** Creates an observed node whose first available observation carries the given computed layout. */
export function layoutNode(
  css: Partial<WebsiteComputedCss>,
  rect: { readonly height: number; readonly width: number } = { height: 10, width: 10 },
): WebsiteObservedNode {
  return {
    ...baseNode,
    media: [],
    observations: [
      { ...baseObservation, css: Object.assign({}, baseCss, css), rect: { ...rect, x: 0, y: 0 } },
    ],
  };
}

/*** Creates a node whose observation carries authored evidence; unspecified declarations are unknown. */
export function authoredNode(
  css: Partial<WebsiteComputedCss>,
  layout: Partial<WebsiteAuthoredStyle['layout']>,
  rect?: { readonly height: number; readonly width: number },
  background: WebsiteBackgroundOrigin = { kind: 'unknown' },
): WebsiteObservedNode {
  const node = layoutNode(css, rect);
  const unknown = { status: 'unknown' } as const;
  const authored: WebsiteAuthoredStyle = {
    background,
    colorScheme: { declared: unknown, emulated: 'light', variants: null },
    divider: { color: unknown, style: unknown, width: unknown },
    layout: {
      alignItems: unknown,
      aspectRatio: unknown,
      flexBasis: unknown,
      flexDirection: unknown,
      flexGrow: unknown,
      flexShrink: unknown,
      flexWrap: unknown,
      gap: unknown,
      gridTemplateColumns: unknown,
      height: unknown,
      justifyContent: unknown,
      maxWidth: unknown,
      minWidth: unknown,
      objectFit: unknown,
      objectPosition: unknown,
      width: unknown,
      ...layout,
    },
  };
  return { ...node, observations: node.observations.map((item) => ({ ...item, authored })) };
}

/*** Creates one authored declaration, optionally under a media condition and with its `var()` resolution. */
export function authoredValue(
  value: string,
  condition: null | string = null,
  resolved?: WebsiteResolvedAuthoredValue,
): WebsiteAuthoredValue {
  return { condition, status: 'authored', value, ...(resolved === undefined ? {} : { resolved }) };
}

/*** Creates one media reference of the given kind. */
export function mediaOf(kind: 'image'): WebsiteObservedNode['media'] {
  return [
    { alt: null, assetId: null, kind, sourceRef: 'media:test', url: 'https://example.test/a.png' },
  ];
}
