import type { SerializableValue, UiNode } from '@ankhorage/contracts';
import type { WebsiteObservedNode } from '@ankhorage/contracts/website';
import { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';

import type { RecognizedTreeNode } from './recognizeWebsiteStructure.js';
import { componentCandidates } from './websiteStructureCompositeProps.js';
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
const absorbingTypes = new Set([
  'Avatar',
  'DataTable',
  'Hero',
  'MetricCard',
  'ProductCard',
  'SectionHeader',
]);

/*** Projects source-backed recognitions into the published renderable UiNode contract. */
export function assembleWebsiteStructureUiNode(
  node: WebsiteObservedNode,
  componentType: string,
  sourceChildren: readonly WebsiteObservedNode[],
  children: readonly RecognizedTreeNode[],
): UiNode {
  const childNodes = children.map((child) => child.uiNode);
  const canonicalType = canonicalComponentType(node, componentType);
  const retainsChildren = acceptsChildren(canonicalType, childNodes);
  const type = retainsChildren || absorbingTypes.has(canonicalType) ? canonicalType : 'View';
  const props = canonicalProps(node, type, sourceChildren);
  return {
    ...(retainsChildren && childNodes.length > 0 ? { children: childNodes } : {}),
    id: node.sourceRef,
    ...(Object.keys(props).length > 0 ? { props } : {}),
    type,
  };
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
    ...textCandidates(node),
    ...mediaCandidates(node, sourceChildren),
    ...linkCandidates(node),
    ...layoutCandidates(node),
    ...progressCandidates(node),
    ...componentCandidates(node, componentType, sourceChildren),
  };
}

/*** Projects direct textual evidence without manufacturing defaults. */
function textCandidates(node: WebsiteObservedNode): Readonly<Record<string, SerializableValue>> {
  const text = nodeText(node);
  if (text === '') return {};
  const { attributes } = node.dom;
  const semantic = semanticAttributes(node);
  return {
    accessibilityLabel:
      typeof semantic['aria-label'] === 'string'
        ? semantic['aria-label']
        : (attributes['aria-label'] ?? text),
    children: text,
    description: text,
    html: text,
    label: text,
    name: text,
    text,
    title: text,
    value: text,
  };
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
    ...(imageSource === undefined ? {} : { fallbackSource: imageSource, poster: imageSource }),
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
function linkCandidates(node: WebsiteObservedNode): Readonly<Record<string, SerializableValue>> {
  if (node.links.length === 0) return {};
  const [link] = node.links;
  const { attributes } = node.dom;
  return {
    children: link.label ?? nodeText(node),
    download: attributes.download === '' || attributes.download === 'true',
    href: link.url,
    target: attributes.target,
  };
}

/*** Maps measured CSS only where ZORA shares the exact portable vocabulary. */
function layoutCandidates(node: WebsiteObservedNode): Readonly<Record<string, SerializableValue>> {
  const observation = node.observations.find((item) => item.availability.status === 'available');
  if (observation === undefined || observation.css === null) return {};
  const { css, rect } = observation;
  const gap = numericCss(css.gap);
  const borderWidth = numericCss(css.borderWidth);
  return {
    ...(css.display.includes('flex')
      ? {
          align: css.alignItems,
          direction: css.flexDirection === 'row' ? 'row' : 'column',
          justify: css.justifyContent,
          wrap: css.flexWrap,
        }
      : {}),
    ...(css.display.includes('grid') ? { align: css.alignItems, justify: css.justifyContent } : {}),
    ...(gap === undefined ? {} : { gap }),
    ...(borderWidth === undefined ? {} : { borderWidth, thickness: borderWidth }),
    ...(css.backgroundColor === 'transparent' ? {} : { bg: css.backgroundColor }),
    ...(css.borderColor === 'transparent'
      ? {}
      : { borderColor: css.borderColor, color: css.borderColor }),
    ...(css.overflow === 'hidden' ? { overflow: 'hidden' } : {}),
    ...(rect === null
      ? {}
      : {
          aspectRatio: rect.height === 0 ? undefined : rect.width / rect.height,
          height: rect.height,
          width: rect.width,
        }),
  };
}

/*** Reads exact pixel measurements without coercing CSS expressions. */
function numericCss(value: string): number | undefined {
  const match = /^(?:-?\d+(?:\.\d+)?)px$/.exec(value.trim());
  return match === null ? undefined : Number(match[0].slice(0, -2));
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
