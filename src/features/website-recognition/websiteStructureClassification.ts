import type { WebsiteObservedNode } from '@ankhorage/contracts/website';
import { evaluateRules } from '@ankhorage/rules';
import { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';

import { createWebsiteRecognitionRuleSet } from './createWebsiteRecognitionRuleSet.js';
import { websiteFontGlyphEvidence } from './websiteFontGlyphEvidence.js';
import { websiteStructureBackgroundImage } from './websiteStructureBackgroundImage.js';
import { websiteStructureEvidence } from './websiteStructureEvidence.js';
import { recognizeWebsiteStructureSemanticComponentType } from './websiteStructureSemantics.js';

/*** Classifies one observed node using the most specific evidence owned by its DOM container. */
export function recognizeWebsiteStructureComponentType(
  node: WebsiteObservedNode,
  parent: null | WebsiteObservedNode,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
): string {
  const evidence = websiteStructureEvidence(node);
  if (evidence.availableObservation === null) return 'Unknown';
  const { css } = evidence.availableObservation;
  if (css === null) return 'Unknown';
  if (isStandaloneFontGlyph(node)) return canonicalComponentType('FontGlyph');
  if (evidence.hasDividerEvidence) return canonicalComponentType('Divider');
  const semanticType = recognizeWebsiteStructureSemanticComponentType(node, parent);
  if (semanticType !== null) return semanticType;
  return recognizeMeasuredComponentType(node, parent, childNodesByParent, css.display);
}

/*** Recognizes only an unambiguous, non-semantic icon-font source without decomposing normal text. */
function isStandaloneFontGlyph(node: WebsiteObservedNode): boolean {
  const tagName = node.dom.tagName.toLowerCase();
  return (
    websiteFontGlyphEvidence(node).length === 1 &&
    node.links.length === 0 &&
    node.textRuns.every((run) => run.text.trim() === '') &&
    !semanticTextTags.has(tagName) &&
    Object.entries(node.dom.attributes).every(
      ([name, value]) => !name.startsWith('aria-') || (name === 'aria-hidden' && value === 'true'),
    )
  );
}

/*** Orders composite evidence from specific component ownership to generic layout recognition. */
function recognizeMeasuredComponentType(
  node: WebsiteObservedNode,
  parent: null | WebsiteObservedNode,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  display: string,
): string {
  const evidence = websiteStructureEvidence(node);
  const children = childNodesByParent.get(node.sourceRef) ?? [];
  const descendants = descendantNodes(node, childNodesByParent);
  if (isTabs(children)) return canonicalComponentType('Tabs');
  if (isAccordion(children, childNodesByParent)) return canonicalComponentType('Accordion');
  if (isAccordionItem(node, children)) return canonicalComponentType('AccordionItem');
  if (isAvatar(node, descendants)) return canonicalComponentType('Avatar');
  if (isIcon(node)) return canonicalComponentType('Icon');
  if (isProductCard(node, parent, childNodesByParent, descendants))
    return canonicalComponentType('ProductCard');
  if (isMetricCard(node, parent, childNodesByParent, descendants))
    return canonicalComponentType('MetricCard');
  if (isHero(node, children)) return canonicalComponentType('Hero');
  return recognizeBoxComponentType(node, parent, childNodesByParent, display);
}

/*** Separates a Card surface from section headers, grids and plain Views. */
function recognizeBoxComponentType(
  node: WebsiteObservedNode,
  parent: null | WebsiteObservedNode,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  display: string,
): string {
  // Only View publishes background layers, so a proven background image is never projected as a Card.
  const hasBackgroundImage = websiteStructureBackgroundImage(node) !== null;
  if (!hasBackgroundImage && isCard(node, parent, childNodesByParent))
    return canonicalComponentType('Card');
  if (isSectionHeader(childNodesByParent.get(node.sourceRef) ?? []))
    return canonicalComponentType('SectionHeader');
  if (display.includes('grid')) return canonicalComponentType('Grid');
  return hasBackgroundImage || websiteStructureEvidence(node).hasVisualRole
    ? canonicalComponentType('View')
    : 'Unknown';
}

/*** Limits emitted identities to the requested published ZORA metadata entries. */
function canonicalComponentType(componentType: string): string {
  return canonicalZoraComponents.has(componentType) ? componentType : 'Unknown';
}

/*** Recognizes SVG iconography only when explicit accessible semantics establish its component role. */
function isIcon(node: WebsiteObservedNode): boolean {
  const evidence = websiteStructureEvidence(node);
  const hasSvg =
    node.dom.tagName.toLowerCase() === 'svg' ||
    node.media.some((media) => /\.svg(?:[?#]|$)/iu.test(media.url));
  return (
    hasSvg &&
    (node.dom.attributes['aria-hidden'] === 'true' ||
      (evidence.role === 'img' && evidence.accessibleName !== null))
  );
}

/*** Collects descendants once while rejecting malformed source cycles. */
function descendantNodes(
  node: WebsiteObservedNode,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
): readonly WebsiteObservedNode[] {
  const visit = (sourceRef: string, visited: ReadonlySet<string>): readonly WebsiteObservedNode[] =>
    (childNodesByParent.get(sourceRef) ?? []).flatMap((child) =>
      visited.has(child.sourceRef)
        ? []
        : [child, ...visit(child.sourceRef, new Set([...visited, child.sourceRef]))],
    );
  return visit(node.sourceRef, new Set([node.sourceRef]));
}

/*** Recognizes the direct common owner of a tab list and its panels. */
function isTabs(children: readonly WebsiteObservedNode[]): boolean {
  const roles = children.map((child) => websiteStructureEvidence(child).role);
  return roles.includes('tablist') && roles.includes('tabpanel');
}

/*** Recognizes an Accordion only from directly owned native disclosure items. */
function isAccordion(
  children: readonly WebsiteObservedNode[],
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
): boolean {
  return (
    children.filter((child) =>
      isAccordionItem(child, childNodesByParent.get(child.sourceRef) ?? []),
    ).length > 1
  );
}

/*** Recognizes one native disclosure item with its direct summary control. */
function isAccordionItem(
  node: WebsiteObservedNode,
  children: readonly WebsiteObservedNode[],
): boolean {
  return (
    node.dom.tagName.toLowerCase() === 'details' &&
    children.some((child) => child.dom.tagName.toLowerCase() === 'summary')
  );
}

/*** Recognizes an Avatar as a circular visible container whose descendant is image media. */
function isAvatar(node: WebsiteObservedNode, descendants: readonly WebsiteObservedNode[]): boolean {
  return (
    websiteStructureEvidence(node).isCircular &&
    descendants.some((candidate) => candidate.media.some((media) => media.kind === 'image'))
  );
}

/*** Recognizes a Hero from direct primary-heading, supporting-content, and media ownership. */
function isHero(node: WebsiteObservedNode, children: readonly WebsiteObservedNode[]): boolean {
  return (
    websiteStructureEvidence(node).hasVisualRole &&
    children.some((child) => child.dom.tagName.toLowerCase() === 'h1') &&
    children.some(isHeroSupportingContent) &&
    children.some((child) => child.media.length > 0)
  );
}

/*** Requires hero support to come from a node other than the heading itself. */
function isHeroSupportingContent(node: WebsiteObservedNode): boolean {
  const tagName = node.dom.tagName.toLowerCase();
  return (
    !/^h[1-6]$/iu.test(tagName) &&
    (node.textRuns.some((run) => run.text.trim() !== '') ||
      node.links.length > 0 ||
      tagName === 'button')
  );
}

/*** Recognizes a compact direct heading-and-copy grouping that does not own media. */
function isSectionHeader(children: readonly WebsiteObservedNode[]): boolean {
  return (
    children.some((child) => /^h[1-6]$/iu.test(child.dom.tagName)) &&
    children.some((child) => ['p', 'small'].includes(child.dom.tagName.toLowerCase())) &&
    !children.some((child) => child.media.length > 0)
  );
}

/*** Requires product-specific price and image evidence in addition to the canonical Card surface. */
function isProductCard(
  node: WebsiteObservedNode,
  parent: null | WebsiteObservedNode,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  descendants: readonly WebsiteObservedNode[],
): boolean {
  return (
    isCard(node, parent, childNodesByParent) &&
    descendants.some((candidate) => candidate.media.some((media) => media.kind === 'image')) &&
    textFor([node, ...descendants]).some(isPrice)
  );
}

/*** Requires a labeled measurement, rather than an arbitrary numeral, inside a canonical Card. */
function isMetricCard(
  node: WebsiteObservedNode,
  parent: null | WebsiteObservedNode,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  descendants: readonly WebsiteObservedNode[],
): boolean {
  const text = textFor([node, ...descendants]);
  return (
    isCard(node, parent, childNodesByParent) && !text.some(isPrice) && text.some(isMeaningfulMetric)
  );
}

/*** Identifies explicit currency evidence without interpreting arbitrary numeric strings as prices. */
function isPrice(value: string): boolean {
  return /(?:\p{Sc}\s*\d|\d[\d.,]*\s*(?:€|\$|£|¥|USD|EUR|CHF))/iu.test(value);
}

/*** Identifies a numeric value paired with a percentage, unit, or explicit metric label. */
function isMeaningfulMetric(value: string): boolean {
  return /\d[\d.,]*\s*(?:%|users|visits|sales|orders|items|ms|kb|mb|gb)\b|\b(?:users|visits|sales|orders|items)\s*[:=-]?\s*\d/iu.test(
    value,
  );
}

/*** Retains observed text as evidence without assigning source text to a canonical prop. */
function textFor(nodes: readonly WebsiteObservedNode[]): readonly string[] {
  return nodes.flatMap((candidate) => candidate.textRuns.map((run) => run.text));
}

/*** Evaluates the versioned canonical Card rule before committing a primary module type. */
function isCard(
  node: WebsiteObservedNode,
  parent: null | WebsiteObservedNode,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
): boolean {
  const evaluation = evaluateRules(
    { childNodesByParent, node, parent },
    createWebsiteRecognitionRuleSet().rules,
    { scope: { id: node.sourceRef, kind: 'website-node' } },
  );
  return evaluation.results.some((result) => result.status === 'PASS');
}

const canonicalZoraComponents = new Set(
  [
    'Accordion',
    'AccordionItem',
    'Audio',
    'Avatar',
    'Button',
    'Card',
    'DataTable',
    'Divider',
    'FontGlyph',
    'Grid',
    'Heading',
    'Hero',
    'Icon',
    'Image',
    'Link',
    'MetricCard',
    'ProductCard',
    'Progress',
    'RichText',
    'SectionHeader',
    'Tab',
    'TabList',
    'TabPanel',
    'Tabs',
    'ThemeModeToggle',
    'Video',
    'View',
  ].filter((name) =>
    Object.values(ZORA_COMPONENT_META).some((component) => component.name === name),
  ),
);

const semanticTextTags = new Set([
  'a',
  'button',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'label',
  'p',
  'strong',
]);
