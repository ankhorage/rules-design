import type { SerializableValue } from '@ankhorage/contracts';
import type { WebsiteObservedNode } from '@ankhorage/contracts/website';

/*** Derives component-specific props from the existing source-backed hierarchy. */
export function componentCandidates(
  node: WebsiteObservedNode,
  type: string,
  children: readonly WebsiteObservedNode[],
): Readonly<Record<string, SerializableValue>> {
  if (type === 'Heading') return { level: Number(node.dom.tagName.slice(1)) };
  if (type === 'Grid') return gridProps(node);
  if (type === 'DataTable') return dataTableProps(children);
  if (type === 'ProductCard') return productCardProps(children);
  if (type === 'MetricCard') return metricCardProps(children);
  if (type === 'Hero' || type === 'SectionHeader' || type === 'AccordionItem')
    return compositeTextProps(children);
  return tabProps(node, type);
}

/*** Emits grid columns only when measured CSS establishes a fixed count. */
function gridProps(node: WebsiteObservedNode): Readonly<Record<string, SerializableValue>> {
  const columns = node.observations
    .filter(
      (item) => item.availability.status === 'available' && item.css?.display.includes('grid'),
    )
    .flatMap((item) => (item.css === null ? [] : [gridColumnCount(item.css.gridTemplateColumns)]))
    .find((count): count is number => count !== null);
  return columns === undefined || columns < 1 ? {} : { cols: columns };
}

/*** Reads a fixed column count from a measured grid template. */
function gridColumnCount(template: string): number | null {
  const repeat = /^repeat\(\s*(\d+)\s*,/.exec(template);
  if (repeat !== null) return Number(repeat[1]);
  return template !== 'none' && /^\S+$/.test(template) ? 1 : null;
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
): Record<string, string> | null {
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
    ...(title === undefined ? {} : { title: nodeText(title) }),
    ...(description === undefined ? {} : { description: nodeText(description) }),
  };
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
