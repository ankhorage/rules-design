import type { SerializableValue, UiNode } from '@ankhorage/contracts';
import type { WebsiteObservedNode } from '@ankhorage/contracts/website';
import { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';

import type { RecognizedTreeNode } from './recognizeWebsiteStructure.js';
import { componentCandidates } from './websiteStructureCompositeProps.js';
import { websiteStructureLayoutProps } from './websiteStructureLayoutProps.js';
import { matchesCanonicalPropSchema } from './websiteStructureProjectionValidation.js';

const canonicalTypes = new Set([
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
/*** Projects source-backed recognitions into the published renderable UiNode contract. */
export function assembleWebsiteStructureUiNode(
  node: WebsiteObservedNode,
  componentType: string,
  sourceChildren: readonly WebsiteObservedNode[],
  children: readonly RecognizedTreeNode[],
): UiNode {
  const childNodes = children.flatMap((child) => (child.uiNode === null ? [] : [child.uiNode]));
  const canonicalType = canonicalComponentType(node, componentType);
  const canonicalPropsForNode = canonicalProps(node, canonicalType, sourceChildren);
  const consumesChildren = consumesDescendantContent(
    canonicalType,
    canonicalPropsForNode,
    sourceChildren,
  );
  const type =
    consumesChildren || acceptsChildren(canonicalType, childNodes) ? canonicalType : 'View';
  const emittedChildren = consumesChildren ? [] : childNodes;
  const retainsChildren = acceptsChildren(type, emittedChildren);
  const props =
    type === canonicalType ? canonicalPropsForNode : canonicalProps(node, type, sourceChildren);
  return {
    ...(retainsChildren && emittedChildren.length > 0 ? { children: emittedChildren } : {}),
    id: node.sourceRef,
    ...(Object.keys(props).length > 0 ? { props } : {}),
    type,
  };
}

/*** Keeps leaf component identities when their observed descendants are fully represented by props. */
function consumesDescendantContent(
  componentType: string,
  props: Readonly<Record<string, SerializableValue>>,
  sourceChildren: readonly WebsiteObservedNode[],
): boolean {
  if (componentType === 'Heading')
    return sourceChildren.length === 0 && typeof props.text === 'string';
  if (componentType === 'RichText')
    return typeof props.html === 'string' && richTextPreservesDescendants(sourceChildren);
  if (componentType === 'Link')
    return (
      sourceChildren.length === 0 &&
      typeof props.children === 'string' &&
      typeof props.href === 'string'
    );
  if (componentType === 'Hero' || componentType === 'SectionHeader')
    return sourceChildren.length === 0 && typeof props.title === 'string';
  return false;
}

/*** Confirms that RichText HTML retains every descendant's captured textual content and no media or action. */
function richTextPreservesDescendants(descendants: readonly WebsiteObservedNode[]): boolean {
  return descendants.every(
    (descendant) =>
      descendant.media.length === 0 &&
      descendant.links.length === 0 &&
      !isActionElement(descendant.dom.tagName),
  );
}

/*** Identifies native elements whose behavior cannot be represented by RichText's text-only projection. */
function isActionElement(tagName: string): boolean {
  return new Set(['a', 'button', 'input', 'select', 'textarea']).has(tagName.toLowerCase());
}

/*** Maps source classifications and media evidence to a published component identity. */
function canonicalComponentType(node: WebsiteObservedNode, componentType: string): string {
  if (componentType === 'Media' || ['Audio', 'Image', 'Video'].includes(componentType))
    return mediaComponentType(node) ?? 'View';
  return canonicalTypes.has(componentType) ? componentType : 'View';
}

/*** Maps homogeneous observed media to the exact ZORA media component. */
function mediaComponentType(node: WebsiteObservedNode): string | null {
  if (node.media.length === 0) return null;
  if (node.media.every((media) => media.kind === 'image')) return 'Image';
  if (node.media.every((media) => media.kind === 'audio')) return 'Audio';
  if (node.media.every((media) => media.kind === 'video')) return 'Video';
  return null;
}

/*** Filters source-observed candidates through the selected published prop schema. */
function canonicalProps(
  node: WebsiteObservedNode,
  componentType: string,
  sourceChildren: readonly WebsiteObservedNode[],
): Readonly<Record<string, SerializableValue>> {
  const component = zoraComponentMeta(componentType);
  if (component === null) return {};
  return Object.fromEntries(
    Object.entries(observedCandidates(node, componentType, sourceChildren)).flatMap(
      ([name, value]) => {
        const schema = Object.entries(component.props).find(([propName]) => propName === name)?.[1];
        return schema !== undefined &&
          matchesCanonicalPropSchema([node, ...sourceChildren], value, schema)
          ? [[name, value]]
          : [];
      },
    ),
  );
}

/*** Combines directly captured evidence with source-hierarchy-specific composite projection. */
function observedCandidates(
  node: WebsiteObservedNode,
  componentType: string,
  sourceChildren: readonly WebsiteObservedNode[],
): Readonly<Record<string, SerializableValue>> {
  return {
    ...textCandidates(node, componentType, sourceChildren),
    ...mediaCandidates(node, sourceChildren),
    ...linkCandidates(node, sourceChildren),
    ...progressCandidates(node),
    ...websiteStructureLayoutProps(node),
    ...componentCandidates(node, componentType, sourceChildren),
  };
}

/*** Projects direct textual evidence without manufacturing defaults. */
function textCandidates(
  node: WebsiteObservedNode,
  componentType: string,
  sourceChildren: readonly WebsiteObservedNode[],
): Readonly<Record<string, SerializableValue>> {
  const text = descendantText(node, sourceChildren);
  if (text === '') return {};
  const { attributes } = node.dom;
  const semantic = semanticAttributes(node);
  return {
    accessibilityLabel:
      typeof semantic['aria-label'] === 'string'
        ? semantic['aria-label']
        : attributes['aria-label'],
    children: text,
    description: text,
    html: componentType === 'RichText' ? richTextHtml(node, sourceChildren) : text,
    label: text,
    name: text,
    text,
    title: text,
    value: text,
  };
}

/*** Reads captured text in source hierarchy order without treating node-local offsets as global positions. */
function descendantText(
  node: WebsiteObservedNode,
  descendants: readonly WebsiteObservedNode[],
): string {
  return [node, ...descendants]
    .flatMap((candidate) => candidate.textRuns)
    .map((run) => run.text)
    .join('')
    .trim();
}

/*** Emits supported inline formatting in captured hierarchy order, retaining the unresolved text-node interleaving limit. */
function richTextHtml(
  node: WebsiteObservedNode,
  descendants: readonly WebsiteObservedNode[],
): string {
  // Offsets are local to their source node. The observation contract does not establish where a
  // container's own text interleaves with descendant text, so container runs precede descendants.
  return [node, ...descendants]
    .flatMap((candidate) => candidate.textRuns.map((run) => ({ node: candidate, run })))
    .map(({ node: owner, run }) => inlineHtml(owner, run.text))
    .join('');
}

/*** Renders only tag semantics and measured inline emphasis supported by RichText. */
function inlineHtml(node: WebsiteObservedNode, text: string): string {
  const tagName = node.dom.tagName.toLowerCase();
  const css = node.observations.find((item) => item.availability.status === 'available')?.css;
  const content = escapeHtml(text);
  if (tagName === 'strong' || tagName === 'b' || css?.fontWeight === 'bold')
    return `<strong>${content}</strong>`;
  if (tagName === 'em' || tagName === 'i' || css?.fontStyle === 'italic')
    return `<em>${content}</em>`;
  if (tagName === 'u' || css?.textDecoration.includes('underline')) return `<u>${content}</u>`;
  return content;
}

/*** Escapes captured text before placing it in the RichText HTML contract. */
function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/*** Projects media owned by the node or its direct source-backed hierarchy. */
function mediaCandidates(
  node: WebsiteObservedNode,
  children: readonly WebsiteObservedNode[],
): Readonly<Record<string, SerializableValue>> {
  const media = [node, ...children].flatMap((candidate) => candidate.media);
  if (media.length === 0) return {};
  const [firstMedia] = media;
  const image = media.find((candidate) => candidate.kind === 'image');
  const source = mediaReference(firstMedia);
  const imageSource = mediaReference(image);
  return {
    ...(source === undefined ? {} : { source }),
    ...(imageSource === undefined ? {} : { poster: imageSource }),
    ...(firstMedia.alt === null ? {} : { alt: firstMedia.alt, imageAlt: firstMedia.alt }),
    imageUrl: firstMedia.url,
  };
}

/*** Converts an observed asset identity to the public media reference shape. */
function mediaReference(
  media: WebsiteObservedNode['media'][number] | undefined,
): SerializableValue | undefined {
  return media?.assetId === null || media === undefined ? undefined : { mediaId: media.assetId };
}

/*** Projects a source-observed link without inferring a destination. */
function linkCandidates(
  node: WebsiteObservedNode,
  sourceChildren: readonly WebsiteObservedNode[],
): Readonly<Record<string, SerializableValue>> {
  if (node.links.length === 0) return {};
  const [link] = node.links;
  const { attributes } = node.dom;
  return {
    children: link.label ?? descendantText(node, sourceChildren),
    ...(attributes.download === '' || attributes.download === 'true' ? { download: true } : {}),
    href: link.url,
    target: attributes.target,
  };
}

/*** Extracts numeric ARIA or native progress values from source semantics. */
function progressCandidates(
  node: WebsiteObservedNode,
): Readonly<Record<string, SerializableValue>> {
  const semantic = semanticAttributes(node);
  const value = numericValue(semantic['aria-valuenow'] ?? node.dom.attributes.value);
  const max = numericValue(semantic['aria-valuemax'] ?? node.dom.attributes.max);
  return { ...(max === undefined ? {} : { max }), ...(value === undefined ? {} : { value }) };
}

/*** Accepts only exact numeric semantic values. */
function numericValue(value: string | number | boolean | null | undefined): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  return typeof value === 'string' && /^-?\d+(?:\.\d+)?$/u.test(value) ? Number(value) : undefined;
}

/*** Retrieves available semantic attributes without mixing unavailable observations. */
function semanticAttributes(node: WebsiteObservedNode) {
  return (
    node.observations.find((item) => item.availability.status === 'available')
      ?.semanticAttributes ?? {}
  );
}

/*** Reads captured text without adding separators not present in source. */
function nodeText(node: WebsiteObservedNode): string {
  return node.textRuns
    .map((run) => run.text)
    .join('')
    .trim();
}

/*** Retrieves one published metadata contract by component identity. */
function zoraComponentMeta(componentType: string) {
  return (
    Object.values(ZORA_COMPONENT_META).find((component) => component.name === componentType) ?? null
  );
}

/*** Ensures emitted child UiNodes are accepted by their selected published parent. */
function acceptsChildren(componentType: string, children: readonly UiNode[]): boolean {
  const component = zoraComponentMeta(componentType);
  return (
    component !== null && children.every((child) => component.allowedChildren.includes(child.type))
  );
}
