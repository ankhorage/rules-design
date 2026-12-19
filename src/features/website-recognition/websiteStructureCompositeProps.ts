import type { SerializableValue } from '@ankhorage/contracts';
import type {
  WebsiteAuthoredDivider,
  WebsiteNodeObservation,
  WebsiteObservedNode,
} from '@ankhorage/contracts/website';

import { websiteAuthoredLiteral } from './websiteAuthoredLiteral.js';
import { websiteStructureMixedContent } from './websiteStructureMixedContent.js';

/*** Derives component-specific props from the existing source-backed hierarchy. */
export function componentCandidates(
  node: WebsiteObservedNode,
  type: string,
  children: readonly WebsiteObservedNode[],
): Readonly<Record<string, SerializableValue>> {
  if (type === 'Heading') return headingProps(node);
  if (type === 'Link') return linkTextStyleProps(node);
  if (type === 'Divider') return dividerProps(node);
  if (type === 'Icon') return iconProps(node);
  if (type === 'Grid') return gridProps(node.observations);
  if (type === 'DataTable') return dataTableProps(children);
  if (type === 'ProductCard') return productCardProps(children);
  if (type === 'MetricCard') return metricCardProps(children);
  if (type === 'Hero' || type === 'SectionHeader' || type === 'AccordionItem')
    return compositeTextProps(children);
  return tabProps(node, type);
}

/*** Preserves heading semantics separately from directly representable visual typography. */
function headingProps(node: WebsiteObservedNode): Readonly<Record<string, SerializableValue>> {
  const level = headingLevel(node.dom.tagName);
  return { ...(level === null ? {} : { level }), ...textStyleProps(node) };
}

/*** Retains only typography literals whose published enum values have an exact computed-CSS equivalent. */
function textStyleProps(node: WebsiteObservedNode): Readonly<Record<string, SerializableValue>> {
  const css = availableCss(node);
  if (css === null) return {};
  const align = new Map([
    ['center', 'center'],
    ['justify', 'justify'],
    ['left', 'left'],
    ['right', 'right'],
  ]).get(css.textAlign);
  const weight = canonicalFontWeight(css.fontWeight);
  return {
    ...(align === undefined ? {} : { align }),
    ...(css.fontStyle === 'italic' ? { italic: true } : {}),
    ...(weight === undefined ? {} : { weight }),
  };
}

/*** Retains link weight only, because link typography does not publish heading alignment or italic props. */
function linkTextStyleProps(
  node: WebsiteObservedNode,
): Readonly<Record<string, SerializableValue>> {
  const css = availableCss(node);
  if (css === null) return {};
  const weight = canonicalFontWeight(css.fontWeight);
  return weight === undefined ? {} : { weight };
}

/*** Maps only exact browser-computed numeric weights to the published weight vocabulary. */
function canonicalFontWeight(value: string): string | undefined {
  return new Map([
    ['400', 'regular'],
    ['500', 'medium'],
    ['600', 'semiBold'],
    ['700', 'bold'],
  ]).get(value);
}

/*** Maps Divider geometry, placement, and authored border facts only through published canonical props. */
function dividerProps(node: WebsiteObservedNode): Readonly<Record<string, SerializableValue>> {
  const observation = node.observations.find(
    (candidate) => candidate.availability.status === 'available' && candidate.css !== null,
  );
  if (observation?.css === null || observation === undefined) return {};
  const { authored, css, rect } = observation;
  const divider = authoredDividerProps(authored?.divider);
  return {
    ...dividerGeometry(rect),
    ...(css.position === 'absolute' || css.position === 'relative' || css.position === 'static'
      ? { position: css.position }
      : {}),
    ...divider,
  };
}

/*** Preserves a separator's observed line bounds only when both dimensions are positive. */
function dividerGeometry(
  rect: null | { readonly height: number; readonly width: number },
): Readonly<Record<string, SerializableValue>> {
  if (rect === null || rect.height <= 0 || rect.width <= 0) return {};
  return {
    maxHeight: rect.height,
    maxWidth: rect.width,
    minHeight: rect.height,
    minWidth: rect.width,
    orientation: rect.width >= rect.height ? 'horizontal' : 'vertical',
  };
}

/*** Projects only unconditional solid authored borders because Divider cannot represent other border styles. */
function authoredDividerProps(
  divider: undefined | WebsiteAuthoredDivider,
): Readonly<Record<string, SerializableValue>> {
  if (websiteAuthoredLiteral(divider?.style) !== 'solid') return {};
  const color = websiteAuthoredLiteral(divider?.color);
  const thickness = pixelNumber(websiteAuthoredLiteral(divider?.width) ?? '');
  return {
    ...(color === null || isTransparent(color) ? {} : { color }),
    ...(thickness === null ? {} : { thickness }),
  };
}

/*** Retains image-backed icon appearance only when its square measured size is exact evidence. */
function iconProps(node: WebsiteObservedNode): Readonly<Record<string, SerializableValue>> {
  const observation = node.observations.find(
    (candidate) => candidate.availability.status === 'available' && candidate.css !== null,
  );
  if (observation?.css === null || observation === undefined) return {};
  const { css, rect } = observation;
  return {
    ...(isTransparent(css.color) ? {} : { color: css.color }),
    ...(rect !== null && rect.width === rect.height && rect.width > 0 ? { size: rect.width } : {}),
  };
}

/*** Reads native heading semantics without treating visual text styling as a heading level. */
function headingLevel(tagName: string): null | number {
  const match = /^h([1-6])$/iu.exec(tagName);
  return match?.[1] === undefined ? null : Number(match[1]);
}

/*** Retrieves one complete computed style from available source evidence. */
function availableCss(node: WebsiteObservedNode) {
  return (
    node.observations.find(
      (observation) => observation.availability.status === 'available' && observation.css !== null,
    )?.css ?? null
  );
}

/*** Parses the exact numeric pixel form accepted by canonical thickness props. */
function pixelNumber(value: string): null | number {
  const match = /^(\d+(?:\.\d+)?)px$/u.exec(value);
  return match?.[1] === undefined ? null : Number(match[1]);
}

/*** Rejects transparent browser color literals without assigning an unobserved fallback. */
function isTransparent(value: string): boolean {
  return value === 'transparent' || /^rgba\([^)]*,\s*0\s*\)$/u.test(value);
}

/*** Projects viewport-specific component evidence without fabricating a cross-viewport default. */
export function componentCandidatesForObservation(
  node: WebsiteObservedNode,
  type: string,
  observation: WebsiteNodeObservation,
): Readonly<Record<string, SerializableValue>> {
  return type === 'Grid' ? gridProps([observation]) : {};
}

/*** Emits grid columns only when measured CSS establishes a fixed count. */
function gridProps(
  observations: readonly WebsiteNodeObservation[],
): Readonly<Record<string, SerializableValue>> {
  const measurements = observations
    .filter(
      (item) => item.availability.status === 'available' && item.css?.display.includes('grid'),
    )
    .flatMap((item) => (item.css === null ? [] : [item.css]));
  const css = measurements.at(0);
  if (css === undefined) return {};
  const columns = gridColumnCount(css.gridTemplateColumns);
  return {
    ...(columns === null ? {} : { cols: columns }),
    ...(css.gap === 'normal' ? {} : { gap: css.gap }),
  };
}

/*** Reads a fixed column count from a measured grid template. */
function gridColumnCount(template: string): null | number {
  const repeat = /^repeat\(\s*(\d+)\s*,/.exec(template);
  if (repeat !== null) return Number(repeat[1]);
  const tracks = topLevelGridTracks(template);
  return tracks.length === 0 ? null : tracks.length;
}

/*** Splits browser-computed grid tracks only at whitespace outside CSS function syntax. */
function topLevelGridTracks(template: string): readonly string[] {
  const trimmed = template.trim();
  if (trimmed === '' || trimmed === 'none' || trimmed === 'subgrid') return [];
  const result: string[] = [];
  let depth = 0;
  let start = 0;
  for (const [index, character] of [...trimmed].entries()) {
    if (character === '(') depth += 1;
    if (character === ')') depth -= 1;
    if (/\s/u.test(character) && depth === 0) {
      const track = trimmed.slice(start, index).trim();
      if (track !== '') result.push(track);
      start = index + 1;
    }
  }
  const track = trimmed.slice(start).trim();
  return track === '' || depth !== 0 ? [] : [...result, track];
}

/*** Extracts DataTable rows and columns only from semantic table descendants. */
function dataTableProps(
  children: readonly WebsiteObservedNode[],
): Readonly<Record<string, SerializableValue>> {
  const headers = children.filter((node) => node.dom.tagName.toLowerCase() === 'th').map(nodeText);
  const columns = headers.map((header, index) => ({
    accessor: tableField(header, index),
    header,
    id: tableField(header, index),
  }));
  const rows = children
    .filter((node) => node.dom.tagName.toLowerCase() === 'tr')
    .map((row) => tableRow(row, children, columns))
    .filter((row): row is Record<string, string> => row !== null);
  return columns.length === 0 || rows.length === 0 ? {} : { columns, rows };
}

/*** Makes a deterministic field identifier from observed header text. */
function tableField(header: string, index: number): string {
  const normalized = header
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '_')
    .replace(/^_|_$/gu, '');
  return normalized === '' ? `column_${index + 1}` : normalized;
}

/*** Builds a row only when its directly observed cells match the observed headers. */
function tableRow(
  row: WebsiteObservedNode,
  nodes: readonly WebsiteObservedNode[],
  columns: readonly { readonly accessor: string }[],
): null | Record<string, string> {
  const cells = nodes
    .filter(
      (node) => node.parentSourceRef === row.sourceRef && node.dom.tagName.toLowerCase() === 'td',
    )
    .map(nodeText);
  return cells.length === columns.length
    ? Object.fromEntries(columns.map((column, index) => [column.accessor, cells.at(index) ?? '']))
    : null;
}

/*** Maps observed product text and image evidence to ProductCard content props. */
function productCardProps(
  children: readonly WebsiteObservedNode[],
): Readonly<Record<string, SerializableValue>> {
  if (children.length === 0) return {};
  const texts = children.map(nodeText).filter((text) => text !== '');
  const title = children.find((node) => /^h[1-6]$/u.test(node.dom.tagName)) ?? children[0];
  const image = children.flatMap((node) => node.media).find((media) => media.kind === 'image');
  const price = texts.find((text) =>
    /(?:\p{Sc}\s*\d|\d[\d.,]*\s*(?:€|\$|£|¥|USD|EUR|CHF))/iu.test(text),
  );
  return {
    title: nodeText(title),
    ...(image === undefined ? {} : { imageAlt: image.alt ?? undefined, imageUrl: image.url }),
    ...(price === undefined ? {} : { price }),
  };
}

/*** Maps one labeled observed measurement to MetricCard props. */
function metricCardProps(
  children: readonly WebsiteObservedNode[],
): Readonly<Record<string, SerializableValue>> {
  const texts = children.map(nodeText).filter((text) => text !== '');
  const value = texts.find((text) => /\d/u.test(text));
  const label = texts.find((text) => text !== value);
  return { ...(label === undefined ? {} : { label }), ...(value === undefined ? {} : { value }) };
}

/*** Projects observed heading and copy descendants into named composite content. */
function compositeTextProps(
  children: readonly WebsiteObservedNode[],
): Readonly<Record<string, SerializableValue>> {
  const title = children.find((node) => /^h[1-6]$/u.test(node.dom.tagName));
  const description = children.find((node) =>
    ['p', 'small'].includes(node.dom.tagName.toLowerCase()),
  );
  return {
    ...(title === undefined ? {} : { title: descendantText(title, children) }),
    ...(description === undefined ? {} : { description: descendantText(description, children) }),
  };
}

/*** Reconstructs one composite field from its complete observed descendant hierarchy. */
function descendantText(
  node: WebsiteObservedNode,
  descendants: readonly WebsiteObservedNode[],
): string {
  return websiteStructureMixedContent(node, descendants).text.trim();
}

/*** Retains explicit tab values without deriving state from document order. */
function tabProps(
  node: WebsiteObservedNode,
  type: string,
): Readonly<Record<string, SerializableValue>> {
  if (type !== 'Tab' && type !== 'TabPanel') return {};
  const semantic = node.observations.find(
    (item) => item.availability.status === 'available',
  )?.semanticAttributes;
  const value =
    typeof semantic?.value === 'string'
      ? semantic.value
      : (node.dom.attributes['data-value'] ?? node.dom.attributes.id);
  return typeof value === 'string' ? { value } : {};
}

/*** Reads captured text without adding separators not present in source. */
function nodeText(node: WebsiteObservedNode): string {
  return node.textRuns
    .map((run) => run.text)
    .join('')
    .trim();
}
