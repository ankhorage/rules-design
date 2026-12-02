import type { SerializableValue, UiNode } from '@ankhorage/contracts';
import type { WebsiteObservedNode, WebsiteRecognizedProp } from '@ankhorage/contracts/website';
import { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';

import type { RecognizedTreeNode } from './recognizeWebsiteStructure.js';

/*** Creates a recognized tree node and retains all descendant source mappings. */
export function createWebsiteStructureTreeNode(
  node: WebsiteObservedNode,
  componentType: string,
  sourceRefs: readonly string[],
  props: readonly WebsiteRecognizedProp[],
  children: readonly RecognizedTreeNode[],
  unresolvedReason: string,
): RecognizedTreeNode {
  const unresolved = componentType === 'Unknown';
  const recognizedNode = {
    componentType,
    confidence: unresolved ? 0 : confidenceFor(componentType),
    id: node.sourceRef,
    props,
    responsive: [],
    sourceRefs,
    status: unresolved ? 'unresolved' : 'recognized',
    unresolved: unresolved ? { reason: unresolvedReason, sourceRefs } : null,
  } as const;
  return {
    node: recognizedNode,
    nodes: [recognizedNode, ...children.flatMap((child) => child.nodes)],
    uiNode: createWebsiteStructureUiNode(node, componentType, children),
  };
}

/*** Creates a stable source-derived UI node with ordered recognized children. */
function createWebsiteStructureUiNode(
  node: WebsiteObservedNode,
  componentType: string,
  children: readonly RecognizedTreeNode[],
): UiNode {
  const type = canonicalComponentType(node, componentType);
  const props = canonicalProps(node, type, children.length);
  return {
    ...(children.length === 0 ? {} : { children: children.map((child) => child.uiNode) }),
    id: node.sourceRef,
    ...(Object.keys(props).length === 0 ? {} : { props }),
    type,
  };
}

/*** Translates observed structural semantics to the published ZORA component vocabulary. */
function canonicalComponentType(node: WebsiteObservedNode, componentType: string): string {
  if (componentType !== 'Media')
    return canonicalZoraComponentTypes.has(componentType) ? componentType : 'View';
  if (node.media.every((media) => media.kind === 'image')) return 'Image';
  if (node.media.every((media) => media.kind === 'audio')) return 'Audio';
  if (node.media.every((media) => media.kind === 'video')) return 'Video';
  return 'View';
}

const canonicalZoraComponentTypes = new Set([
  'Accordion',
  'AccordionItem',
  'Audio',
  'Avatar',
  'Button',
  'Card',
  'DataTable',
  'Divider',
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
]);

/*** Projects observed content into the published ZORA props allowed by the selected component. */
function canonicalProps(
  node: WebsiteObservedNode,
  componentType: string,
  childCount: number,
): Readonly<Record<string, SerializableValue>> {
  const candidate = canonicalPropCandidate(node, componentType, childCount);
  const allowed =
    Object.entries(ZORA_COMPONENT_META).find(([name]) => name === componentType)?.[1].props ?? {};
  return Object.fromEntries(
    Object.entries(candidate).filter(([name]) => Object.hasOwn(allowed, name)),
  );
}

/*** Derives content props only for component types whose observed values have direct ZORA equivalents. */
function canonicalPropCandidate(
  node: WebsiteObservedNode,
  componentType: string,
  childCount: number,
): Readonly<Record<string, SerializableValue>> {
  const text = node.textRuns.map((run) => run.text).join('');
  if (componentType === 'Heading') return { level: Number(node.dom.tagName.slice(1)), text };
  if (componentType === 'RichText') return { html: text };
  if (componentType === 'Button') return { children: text };
  if (componentType === 'Grid') return gridProps(node, childCount);
  return linkedOrMediaProps(node, componentType);
}

/*** Translates observed links and media only when a component accepts their portable content shape. */
function linkedOrMediaProps(
  node: WebsiteObservedNode,
  componentType: string,
): Readonly<Record<string, SerializableValue>> {
  const link = node.links.at(0);
  if (componentType === 'Link' && link !== undefined)
    return { children: link.label, href: link.url };
  const media = node.media.at(0);
  if (media === undefined) return {};
  if (componentType === 'Image') return { alt: media.alt, source: { mediaId: media.assetId } };
  return componentType === 'Audio' || componentType === 'Video'
    ? { source: { mediaId: media.assetId } }
    : {};
}

/*** Emits grid columns only when the observed layout or rendered children establish a usable count. */
function gridProps(
  node: WebsiteObservedNode,
  childCount: number,
): Readonly<Record<string, SerializableValue>> {
  const template = node.observations.find((observation) => observation.css !== null)?.css
    .gridTemplateColumns;
  const repeat = /^repeat\(\s*(\d+)\s*,/.exec(template);
  const columns = repeat === null ? childCount : Number(repeat[1]);
  return columns > 0 ? { cols: columns } : {};
}

/*** Assigns bounded confidence from the evidence class rather than an aesthetic assessment. */
function confidenceFor(componentType: string): number {
  if (componentType === 'Grid' || componentType === 'Flex') return 0.98;
  if (componentType === 'Card') return 0.9;
  if (componentType === 'Container') return 0.8;
  return 1;
}
