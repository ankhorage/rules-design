import type { SerializableValue, UiNode } from '@ankhorage/contracts';
import type { WebsiteObservedNode } from '@ankhorage/contracts/website';
import { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';

import type { RecognizedTreeNode } from './recognizeWebsiteStructure.js';
import type { SurfaceBreakpoint } from './websiteResponsiveCondition.js';
import { componentCandidates } from './websiteStructureCompositeProps.js';
import { consumesDescendantContent } from './websiteStructureContentConsumption.js';
import { websiteStructureEvidence } from './websiteStructureEvidence.js';
import { websiteStructureFlexFill } from './websiteStructureFlexFill.js';
import { websiteStructureFontGlyphProps } from './websiteStructureFontGlyphProps.js';
import { websiteStructureLayoutProps } from './websiteStructureLayoutProps.js';
import { websiteStructureMixedContent } from './websiteStructureMixedContent.js';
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
  'FontGlyph',
  'Grid',
  'Heading',
  'Hero',
  'Icon',
  'Image',
  'Link',
  'MetricCard',
  'ProductCard',
  'ProgressBar',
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
  breakpoints: ReadonlyMap<string, SurfaceBreakpoint>,
): readonly UiNode[] {
  if (componentType === 'ProgressBar') return progressUiNodes(node, sourceChildren, breakpoints);
  const childNodes = websiteStructureFlexFill(
    node,
    sourceChildren,
    children.flatMap((child) => child.uiNodes),
  );
  const canonicalType = canonicalComponentType(node, componentType);
  const canonicalPropsForNode = canonicalProps(node, canonicalType, sourceChildren, breakpoints);
  const consumesChildren = consumesDescendantContent(
    canonicalType,
    canonicalPropsForNode,
    sourceChildren,
  );
  const type =
    consumesChildren || acceptsChildren(canonicalType, childNodes) ? canonicalType : 'View';
  const emittedChildren = consumesChildren
    ? []
    : childNodes.some((child) => child.type === 'ProgressBar')
      ? acceptedChildren(type, childNodes)
      : childNodes;
  const retainsChildren = acceptsChildren(type, emittedChildren);
  const props =
    type === canonicalType
      ? canonicalPropsForNode
      : canonicalProps(node, type, sourceChildren, breakpoints);
  return [
    {
      ...(retainsChildren && emittedChildren.length > 0 ? { children: emittedChildren } : {}),
      id: node.sourceRef,
      ...(Object.keys(props).length > 0 ? { props } : {}),
      type,
    },
  ];
}

/*** Projects a semantic progress value and its visible source labels as separate canonical siblings. */
function progressUiNodes(
  node: WebsiteObservedNode,
  sourceChildren: readonly WebsiteObservedNode[],
  breakpoints: ReadonlyMap<string, SurfaceBreakpoint>,
): readonly UiNode[] {
  const props = canonicalProps(node, 'ProgressBar', sourceChildren, breakpoints);
  return [
    {
      ...(Object.keys(props).length > 0 ? { props } : {}),
      id: node.sourceRef,
      type: 'ProgressBar',
    },
    ...progressLabelNodes(sourceChildren, breakpoints),
  ];
}

/*** Promotes each deepest visible text descendant out of a decorative progress track. */
function progressLabelNodes(
  sourceChildren: readonly WebsiteObservedNode[],
  breakpoints: ReadonlyMap<string, SurfaceBreakpoint>,
): readonly UiNode[] {
  const textNodes = sourceChildren.filter(
    (child) =>
      websiteStructureEvidence(child).availableObservation !== null &&
      websiteStructureMixedContent(child, sourceChildren).text.trim() !== '',
  );
  const parentSourceRefs = new Set(
    textNodes.flatMap((child) => (child.parentSourceRef === null ? [] : [child.parentSourceRef])),
  );
  return textNodes
    .filter((child) => !parentSourceRefs.has(child.sourceRef))
    .map((child) => progressLabelUiNode(child, breakpoints));
}

/*** Emits a visible progress label through the published RichText contract. */
function progressLabelUiNode(
  node: WebsiteObservedNode,
  breakpoints: ReadonlyMap<string, SurfaceBreakpoint>,
): UiNode {
  const props = canonicalProps(node, 'RichText', [], breakpoints);
  return {
    ...(Object.keys(props).length > 0 ? { props } : {}),
    id: node.sourceRef,
    type: 'RichText',
  };
}

/*** Maps source classifications and media evidence to a published component identity. */
function canonicalComponentType(node: WebsiteObservedNode, componentType: string): string {
  if (componentType === 'Media' || ['Audio', 'Image', 'Video'].includes(componentType))
    return mediaComponentType(node) ?? 'View';
  return canonicalTypes.has(componentType) ? componentType : 'View';
}

/*** Maps homogeneous observed media to the exact ZORA media component. */
function mediaComponentType(node: WebsiteObservedNode): null | string {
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
  breakpoints: ReadonlyMap<string, SurfaceBreakpoint>,
): Readonly<Record<string, SerializableValue>> {
  const component = zoraComponentMeta(componentType);
  if (component === null) return {};
  if (componentType === 'FontGlyph') return websiteStructureFontGlyphProps(node);
  return Object.fromEntries(
    Object.entries(observedCandidates(node, componentType, sourceChildren, breakpoints)).flatMap(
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
  breakpoints: ReadonlyMap<string, SurfaceBreakpoint>,
): Readonly<Record<string, SerializableValue>> {
  if (componentType === 'FontGlyph') return websiteStructureFontGlyphProps(node);
  const layout = websiteStructureLayoutProps(node, sourceChildren, breakpoints);
  return {
    ...textCandidates(node, componentType, sourceChildren),
    ...mediaCandidates(node, sourceChildren),
    ...linkCandidates(node, sourceChildren),
    ...progressCandidates(node),
    ...componentLayoutProps(componentType, layout),
    ...componentCandidates(node, componentType, sourceChildren),
  };
}

/*** Maps authored divider dimensions to its canonical bounds without freezing one capture rectangle. */
function componentLayoutProps(
  componentType: string,
  layout: Readonly<Record<string, SerializableValue>>,
): Readonly<Record<string, SerializableValue>> {
  if (componentType !== 'Divider') return layout;
  const { height, maxHeight, maxWidth, minHeight, minWidth, width, ...remaining } = layout;
  return {
    ...remaining,
    ...(Object.hasOwn(layout, 'minWidth')
      ? { minWidth }
      : Object.hasOwn(layout, 'width')
        ? { minWidth: width }
        : {}),
    ...(Object.hasOwn(layout, 'maxWidth')
      ? { maxWidth }
      : Object.hasOwn(layout, 'width')
        ? { maxWidth: width }
        : {}),
    ...(Object.hasOwn(layout, 'minHeight')
      ? { minHeight }
      : Object.hasOwn(layout, 'height')
        ? { minHeight: height }
        : {}),
    ...(Object.hasOwn(layout, 'maxHeight')
      ? { maxHeight }
      : Object.hasOwn(layout, 'height')
        ? { maxHeight: height }
        : {}),
  };
}

/*** Projects direct textual evidence without manufacturing defaults. */
function textCandidates(
  node: WebsiteObservedNode,
  componentType: string,
  sourceChildren: readonly WebsiteObservedNode[],
): Readonly<Record<string, SerializableValue>> {
  const content = websiteStructureMixedContent(node, sourceChildren);
  const { text } = content;
  if (text === '') return {};
  const { attributes } = node.dom;
  const semantic = semanticAttributes(node);
  return {
    accessibilityLabel:
      typeof semantic['aria-label'] === 'string'
        ? semantic['aria-label']
        : attributes['aria-label'],
    children: text,
    ...(componentType === 'Card' ? {} : { description: text }),
    html: componentType === 'RichText' ? content.html : text,
    label: text,
    name: text,
    text,
    ...(componentType === 'Card' ? {} : { title: text }),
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
    ...(imageSource === undefined ? {} : { poster: imageSource }),
    ...(firstMedia.alt === null ? {} : { alt: firstMedia.alt, imageAlt: firstMedia.alt }),
    imageUrl: firstMedia.url,
  };
}

/*** Converts an observed asset identity to the public media reference shape. */
function mediaReference(
  media: undefined | WebsiteObservedNode['media'][number],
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
  const reconstructedLabel = websiteStructureMixedContent(node, sourceChildren).text;
  return {
    children:
      link.label === null || link.label.trim() === '' ? reconstructedLabel.trim() : link.label,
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
function numericValue(value: boolean | null | number | string | undefined): number | undefined {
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

/*** Retrieves one published metadata contract by component identity. */
function zoraComponentMeta(componentType: string) {
  return (
    Object.values(ZORA_COMPONENT_META).find((component) => component.name === componentType) ?? null
  );
}

/*** Ensures emitted child UiNodes are accepted by their selected published parent. */
function acceptsChildren(componentType: string, children: readonly UiNode[]): boolean {
  return acceptedChildren(componentType, children).length === children.length;
}

/*** Retains only published child identities when an owner-blocked ProgressBar has visible siblings. */
function acceptedChildren(componentType: string, children: readonly UiNode[]): UiNode[] {
  const component = zoraComponentMeta(componentType);
  return component === null
    ? []
    : children.filter((child) => component.allowedChildren.includes(child.type));
}
