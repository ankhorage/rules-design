import type {
  WebsiteComputedCss,
  WebsiteObservedNode,
  WebsiteRecognizedProp,
} from '@ankhorage/contracts/website';

import { websiteAuthoredLiteral } from './websiteAuthoredLiteral.js';
import { websiteStructureAuthoredMargin } from './websiteStructureAuthoredMargin.js';
import { websiteStructureDividerProps } from './websiteStructureDividerProps.js';

/*** Retains source-linked structural and computed design evidence for later canonical projection. */
export function recognizeWebsiteStructureProps(
  node: WebsiteObservedNode,
): readonly WebsiteRecognizedProp[] {
  const textRuns = node.textRuns.map((textRun) => ({
    end: textRun.end,
    sourceRef: textRun.sourceRef,
    start: textRun.start,
    text: textRun.text,
  }));
  const links = node.links.map((link) => ({
    label: link.label,
    sourceRef: link.sourceRef,
    url: link.url,
  }));
  const media = node.media.map((item) => ({
    alt: item.alt,
    assetId: item.assetId,
    kind: item.kind,
    sourceRef: item.sourceRef,
    url: item.url,
  }));
  const headingLevel = headingLevelFor(node.dom.tagName);
  return [
    ...(textRuns.length === 0 ? [] : [recognizedProp('textRuns', textRuns)]),
    ...(links.length === 0 ? [] : [recognizedProp('links', links)]),
    ...(media.length === 0 ? [] : [recognizedProp('media', media)]),
    ...(headingLevel === null ? [] : [recognizedProp('level', headingLevel)]),
    ...computedDesignProps(node),
    ...topBorderProps(node),
  ];
}

/*** Retains a border the source paints on the top edge only, which no all-sides border prop can state. */
function topBorderProps(node: WebsiteObservedNode): readonly WebsiteRecognizedProp[] {
  const painted = {
    ...node,
    observations: node.observations
      .filter((observation) => observation.availability.status === 'available')
      .map(withPaintedSides),
  };
  const topOnly = painted.observations.every(
    (observation) => Object.keys(observation.authored?.divider.sides ?? {}).join() === 'top',
  );
  if (!topOnly) return [];
  const { color, thickness } = websiteStructureDividerProps(painted);
  return typeof color === 'string' && typeof thickness === 'number'
    ? [recognizedProp('borderTopColor', color), recognizedProp('borderTopWidth', `${thickness}px`)]
    : [];
}

/*** Drops the sides authored with a zero width, which paint nothing. */
function withPaintedSides(
  observation: WebsiteObservedNode['observations'][number],
): WebsiteObservedNode['observations'][number] {
  const { authored } = observation;
  if (authored?.divider.sides === undefined) return observation;
  const sides = Object.fromEntries(
    Object.entries(authored.divider.sides).filter(
      ([, border]) => !/^0(?:px)?$/u.test(websiteAuthoredLiteral(border.width) ?? ''),
    ),
  );
  return { ...observation, authored: { ...authored, divider: { ...authored.divider, sides } } };
}

const DESIGN_PROPERTIES = [
  'borderRadius',
  'boxShadow',
  'color',
  'fontFamily',
  'fontSize',
  'fontWeight',
  'gap',
  'letterSpacing',
  'lineHeight',
  'margin',
  'padding',
  'textAlign',
] as const satisfies readonly (keyof WebsiteComputedCss)[];

/*** Retains complete available computed declarations instead of reducing design evidence to text alone.
 * Margin sides with authored placement evidence keep that declaration instead of the capture pixels.
 */
function computedDesignProps(node: WebsiteObservedNode): readonly WebsiteRecognizedProp[] {
  const observation = node.observations.find(
    (item) => item.availability.status === 'available' && item.css !== null,
  );
  const css = observation?.css;
  if (css === undefined || css === null) return [];
  const margin = { ...css.margin, ...websiteStructureAuthoredMargin(observation?.authored) };
  return DESIGN_PROPERTIES.map((name) =>
    recognizedProp(name, computedValue({ ...css, margin }, name)),
  );
}

/*** Converts the contract's structured CSS edges to a serializable recognition value. */
function computedValue(
  css: WebsiteComputedCss,
  name: (typeof DESIGN_PROPERTIES)[number],
): WebsiteRecognizedProp['value'] {
  switch (name) {
    case 'borderRadius':
      return css.borderRadius;
    case 'boxShadow':
      return css.boxShadow;
    case 'color':
      return css.color;
    case 'fontFamily':
      return css.fontFamily;
    case 'fontSize':
      return css.fontSize;
    case 'fontWeight':
      return css.fontWeight;
    case 'gap':
      return css.gap;
    case 'letterSpacing':
      return css.letterSpacing;
    case 'lineHeight':
      return css.lineHeight;
    case 'margin':
      return { ...css.margin };
    case 'padding':
      return { ...css.padding };
    case 'textAlign':
      return css.textAlign;
  }
}

/*** Creates one serializable recognition prop while retaining the exact source value. */
function recognizedProp(
  name: string,
  value: WebsiteRecognizedProp['value'],
): WebsiteRecognizedProp {
  return { name, originalValues: [value], value };
}

/*** Extracts an explicit heading level only from an observed heading tag. */
function headingLevelFor(tagName: string): null | number {
  return /^h[1-6]$/i.test(tagName) ? Number(tagName[1]) : null;
}
