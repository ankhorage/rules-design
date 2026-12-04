import type { SerializableValue, UiNode } from '@ankhorage/contracts';
import type { WebsiteObservedNode, WebsiteRecognizedProp } from '@ankhorage/contracts/website';
import { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';

import type { RecognizedTreeNode } from './recognizeWebsiteStructure.js';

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

/*** Creates a stable source-derived UI node with metadata-validated observed props. */
function createWebsiteStructureUiNode(
  node: WebsiteObservedNode,
  componentType: string,
  children: readonly RecognizedTreeNode[],
): UiNode {
  const childNodes = children.map((child) => child.uiNode);
  const canonicalType = canonicalComponentType(node, componentType);
  const type = acceptsChildren(canonicalType, childNodes) ? canonicalType : 'View';
  const props = canonicalProps(node, type, childNodes);
  return {
    ...(childNodes.length === 0 ? {} : { children: childNodes }),
    id: node.sourceRef,
    ...(Object.keys(props).length === 0 ? {} : { props }),
    type,
  };
}

/*** Translates observed structural semantics to the published ZORA component vocabulary. */
function canonicalComponentType(node: WebsiteObservedNode, componentType: string): string {
  if (componentType === 'Media' || isMediaComponentType(componentType))
    return mediaComponentType(node) ?? 'View';
  return canonicalZoraComponentTypes.has(componentType) ? componentType : 'View';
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
  return ['Audio', 'Image', 'Video'].includes(componentType);
}

/*** Projects direct DOM, CSS, semantic, media, and descendant evidence through published metadata. */
function canonicalProps(
  node: WebsiteObservedNode,
  componentType: string,
  children: readonly UiNode[],
): Readonly<Record<string, SerializableValue>> {
  const component = zoraComponentMeta(componentType);
  if (component === null) return {};
  const candidates = observedCandidates(node, componentType, children);
  return Object.fromEntries(
    Object.entries(candidates).flatMap(([name, value]) => {
      const schema = component.props[name];
      return schema !== undefined && matchesPropSchema(node, value, schema) ? [[name, value]] : [];
    }),
  );
}

/*** Derives only values represented by captured website observations, never component defaults. */
function observedCandidates(
  node: WebsiteObservedNode,
  componentType: string,
  children: readonly UiNode[],
): Readonly<Record<string, SerializableValue>> {
  const text = node.textRuns
    .map((run) => run.text)
    .join('')
    .trim();
  const attributes = node.dom.attributes;
  const observation = node.observations.find((item) => item.availability.status === 'available');
  const semantic = observation?.semanticAttributes ?? {};
  const css = observation?.css;
  const rect = observation?.rect;
  const firstMedia = node.media[0];
  const image = node.media.find((item) => item.kind === 'image');
  const source =
    firstMedia?.assetId === null || firstMedia === undefined
      ? undefined
      : { mediaId: firstMedia.assetId };
  const imageSource =
    image?.assetId === null || image === undefined ? undefined : { mediaId: image.assetId };
  const link = node.links[0];
  const base: Record<string, SerializableValue | undefined> = {
    ...(text === ''
      ? {}
      : {
          text,
          children: text,
          html: text,
          title: text,
          label: text,
          description: text,
          value: text,
          name: text,
          accessibilityLabel: semantic['aria-label'] ?? attributes['aria-label'] ?? text,
        }),
    ...(source === undefined ? {} : { source }),
    ...(imageSource === undefined ? {} : { poster: imageSource, fallbackSource: imageSource }),
    ...(firstMedia === undefined
      ? {}
      : {
          alt: firstMedia.alt ?? undefined,
          imageUrl: firstMedia.url,
          imageAlt: firstMedia.alt ?? undefined,
        }),
    ...(link === undefined
      ? {}
      : {
          href: link.url,
          children: link.label ?? text,
          target: attributes.target,
          download: attributes.download === '' || attributes.download === 'true',
        }),
    ...(rect === null || rect === undefined
      ? {}
      : {
          width: rect.width,
          height: rect.height,
          aspectRatio: rect.height === 0 ? undefined : rect.width / rect.height,
        }),
    ...(semantic['aria-valuenow'] === undefined ? {} : { value: semantic['aria-valuenow'] }),
    ...(semantic['aria-valuemax'] === undefined ? {} : { max: semantic['aria-valuemax'] }),
    ...(css === undefined || css === null ? {} : cssCandidates(css)),
  };
  const direct = componentCandidates(componentType, base, node, children);
  return Object.fromEntries(
    Object.entries({ ...base, ...direct }).filter(([, value]) => value !== undefined),
  ) as Readonly<Record<string, SerializableValue>>;
}

/*** Selects composition-specific values whose meaning is unambiguous from the observed node. */
function componentCandidates(
  componentType: string,
  base: Readonly<Record<string, SerializableValue | undefined>>,
  node: WebsiteObservedNode,
  children: readonly UiNode[],
): Readonly<Record<string, SerializableValue | undefined>> {
  const text = node.textRuns
    .map((run) => run.text)
    .join('')
    .trim();
  if (componentType === 'Heading') return { level: Number(node.dom.tagName.slice(1)), text };
  if (componentType === 'Grid') return { ...base, ...gridProps(node) };
  if (
    componentType === 'Hero' ||
    componentType === 'AccordionItem' ||
    componentType === 'SectionHeader' ||
    componentType === 'Card' ||
    componentType === 'MetricCard' ||
    componentType === 'ProductCard'
  )
    return { ...base, title: text || descendantText(children) };
  if (componentType === 'Tab') return { ...base, label: text };
  return base;
}

/*** Concatenates descendant textual component props when a container has no own text evidence. */
function descendantText(children: readonly UiNode[]): string | undefined {
  const values = children
    .flatMap((child) => [child.props?.text, child.props?.children, ...descendantProps(child)])
    .filter((value): value is string => typeof value === 'string');
  return values.length === 0 ? undefined : values.join(' ');
}

/*** Collects text props recursively without creating or changing child compositions. */
function descendantProps(node: UiNode): readonly unknown[] {
  return (node.children ?? []).flatMap((child) => [
    child.props?.text,
    child.props?.children,
    ...descendantProps(child),
  ]);
}

/*** Maps computed layout evidence only where ZORA uses the same portable CSS vocabulary. */
function cssCandidates(
  css: NonNullable<WebsiteObservedNode['observations'][number]['css']>,
): Readonly<Record<string, SerializableValue | undefined>> {
  const gap = numericCss(css.gap);
  const borderWidth = numericCss(css.borderWidth);
  return {
    ...(css.display.includes('flex')
      ? {
          direction: css.flexDirection === 'row' ? 'row' : 'column',
          align: css.alignItems,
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
  };
}

/*** Reads an exact pixel measurement without coercing relative or expression-based CSS values. */
function numericCss(value: string): number | undefined {
  const match = /^(?:-?\d+(?:\.\d+)?)px$/.exec(value.trim());
  return match === null ? undefined : Number(match[0].slice(0, -2));
}

/*** Emits fixed grid columns only when measured CSS establishes a count. */
function gridProps(node: WebsiteObservedNode): Readonly<Record<string, SerializableValue>> {
  const columns = node.observations
    .filter(
      (item) =>
        item.availability.status === 'available' && (item.css?.display.includes('grid') ?? false),
    )
    .flatMap((item) => (item.css === null ? [] : [gridColumnCount(item.css.gridTemplateColumns)]))
    .find((count): count is number => count !== null);
  return columns === undefined || columns < 1 ? {} : { cols: columns };
}

/*** Reads a fixed column count from a computed grid template without guessing from children. */
function gridColumnCount(template: string): number | null {
  const repeat = /^repeat\(\s*(\d+)\s*,/.exec(template);
  if (repeat !== null) return Number(repeat[1]);
  return template !== 'none' && /^\S+$/.test(template) ? 1 : null;
}

/*** Retrieves one published ZORA component contract without trusting an arbitrary registry key. */
function zoraComponentMeta(componentType: string) {
  return (
    Object.values(ZORA_COMPONENT_META).find((component) => component.name === componentType) ?? null
  );
}

/*** Validates every emitted primitive, enum, media, array, spacing, radius, and color value. */
function matchesPropSchema(
  node: WebsiteObservedNode,
  value: SerializableValue,
  schema: (typeof ZORA_COMPONENT_META)[string]['props'][string],
): boolean {
  if (
    schema.type === 'string' ||
    schema.type === 'color' ||
    schema.type === 'spacing' ||
    schema.type === 'radius'
  )
    return typeof value === 'string' || (schema.type === 'spacing' && typeof value === 'number');
  if (schema.type === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (schema.type === 'boolean') return typeof value === 'boolean';
  if (schema.type === 'array') return Array.isArray(value);
  if (schema.type === 'enum') return schema.enum?.includes(value as string | number) ?? false;
  if (schema.type === 'media')
    return (
      isMediaReference(value) &&
      node.media.some(
        (media) =>
          media.assetId === value.mediaId && mediaKindMatches(media.kind, schema.mediaKinds),
      )
    );
  return false;
}

/*** Narrows the published portable media reference shape. */
function isMediaReference(value: SerializableValue): value is { readonly mediaId: string } {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    'mediaId' in value &&
    typeof value.mediaId === 'string'
  );
}

/*** Compares observation media only after narrowing it to the published media vocabulary. */
function mediaKindMatches(
  kind: WebsiteObservedNode['media'][number]['kind'],
  accepted: readonly ('audio' | 'file' | 'font' | 'image' | 'video')[] | undefined,
): boolean {
  return (
    (kind === 'audio' || kind === 'image' || kind === 'video') &&
    (accepted?.includes(kind) ?? false)
  );
}

/*** Ensures every direct child is accepted by the selected published ZORA component metadata. */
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
