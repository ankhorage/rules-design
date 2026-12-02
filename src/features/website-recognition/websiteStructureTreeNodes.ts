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
  const childNodes = children.map((child) => child.uiNode);
  const canonicalType = canonicalComponentType(node, componentType);
  const type = acceptsChildren(canonicalType, childNodes) ? canonicalType : 'View';
  const props = canonicalProps(node, type);
  return {
    ...(childNodes.length === 0 ? {} : { children: childNodes }),
    id: node.sourceRef,
    ...(Object.keys(props).length === 0 ? {} : { props }),
    type,
  };
}

/*** Translates observed structural semantics to the published ZORA component vocabulary. */
function canonicalComponentType(node: WebsiteObservedNode, componentType: string): string {
  if (componentType === 'Media' || isMediaComponentType(componentType)) {
    const mediaType = mediaComponentType(node);
    return mediaType ?? 'View';
  }
  if (canonicalZoraComponentTypes.has(componentType)) return componentType;
  return 'View';
}

/*** Maps homogeneous non-empty source media evidence to its supported renderable component. */
function mediaComponentType(node: WebsiteObservedNode): string | null {
  if (node.media.length === 0) return null;
  if (node.media.every((media) => media.kind === 'image')) return 'Image';
  if (node.media.every((media) => media.kind === 'audio')) return 'Audio';
  if (node.media.every((media) => media.kind === 'video')) return 'Video';
  return null;
}

/*** Identifies component identities whose rendering requires compatible source media evidence. */
function isMediaComponentType(componentType: string): boolean {
  return componentType === 'Audio' || componentType === 'Image' || componentType === 'Video';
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
): Readonly<Record<string, SerializableValue>> {
  const candidate = canonicalPropCandidate(node, componentType);
  const component = zoraComponentMeta(componentType);
  if (component === null) return {};
  return Object.fromEntries(
    Object.entries(candidate).flatMap(([name, value]) => {
      const schema = Object.entries(component.props).find(([propName]) => propName === name)?.[1];
      return schema !== undefined && matchesPropSchema(node, value, schema) ? [[name, value]] : [];
    }),
  );
}

/*** Retrieves one published ZORA component contract without trusting an arbitrary registry key. */
function zoraComponentMeta(componentType: string) {
  return (
    Object.values(ZORA_COMPONENT_META).find((component) => component.name === componentType) ?? null
  );
}

/*** Derives content props only for component types whose observed values have direct ZORA equivalents. */
function canonicalPropCandidate(
  node: WebsiteObservedNode,
  componentType: string,
): Readonly<Record<string, SerializableValue>> {
  const text = node.textRuns.map((run) => run.text).join('');
  if (componentType === 'Heading') return { level: Number(node.dom.tagName.slice(1)), text };
  if (componentType === 'RichText') return { html: text };
  if (componentType === 'Button') return { children: text };
  if (componentType === 'Grid') return gridProps(node);
  return linkedOrMediaProps(node, componentType);
}

/*** Validates emitted prop values against the published ZORA schema for the selected component. */
function matchesPropSchema(
  node: WebsiteObservedNode,
  value: SerializableValue,
  schema: (typeof ZORA_COMPONENT_META)[string]['props'][string],
): boolean {
  if (schema.type === 'string') return typeof value === 'string';
  if (schema.type === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (schema.type === 'boolean') return typeof value === 'boolean';
  if (schema.type === 'enum') return schema.enum?.includes(value as string | number) ?? false;
  if (schema.type === 'media')
    return (
      isMediaReference(value) &&
      node.media.some(
        (media) =>
          media.assetId === value.mediaId &&
          (schema.mediaKinds?.some((kind) => kind === media.kind) ?? false),
      )
    );
  return false;
}

/*** Tests the portable media-reference shape accepted by ZORA media props. */
function isMediaReference(value: SerializableValue): value is { readonly mediaId: string } {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.entries(value).some(
      ([name, candidate]) => name === 'mediaId' && typeof candidate === 'string',
    )
  );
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

/*** Emits grid columns only when a measured CSS grid template establishes a fixed count. */
function gridProps(node: WebsiteObservedNode): Readonly<Record<string, SerializableValue>> {
  const columns = node.observations
    .filter(
      (observation) =>
        observation.availability.status === 'available' &&
        (observation.css?.display.includes('grid') ?? false),
    )
    .flatMap((observation) =>
      observation.css === null ? [] : [gridColumnCount(observation.css.gridTemplateColumns)],
    )
    .find((count): count is number => count !== null);
  return columns !== undefined && columns > 0 ? { cols: columns } : {};
}

/*** Reads a fixed column count from an observed CSS template without using child cardinality. */
function gridColumnCount(template: string | undefined): number | null {
  if (template === undefined || template === 'none') return null;
  const repeat = /^repeat\(\s*(\d+)\s*,/.exec(template);
  if (repeat !== null) return Number(repeat[1]);
  return /^\S+$/.test(template) ? 1 : null;
}

/*** Ensures every emitted child is accepted by the selected published ZORA component metadata. */
function acceptsChildren(componentType: string, children: readonly UiNode[]): boolean {
  const component = zoraComponentMeta(componentType);
  return (
    component !== null && children.every((child) => component.allowedChildren.includes(child.type))
  );
}

/*** Assigns bounded confidence from the evidence class rather than an aesthetic assessment. */
function confidenceFor(componentType: string): number {
  if (componentType === 'Grid' || componentType === 'Flex') return 0.98;
  if (componentType === 'Card') return 0.9;
  if (componentType === 'Container') return 0.8;
  return 1;
}
