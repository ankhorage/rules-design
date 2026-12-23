import type { WebsiteNodeObservation, WebsiteObservedNode } from '@ankhorage/contracts/website';

/*** Extracts numeric ARIA or native progress values from source semantics. */
export function websiteStructureProgressValues(
  node: WebsiteObservedNode,
  semantic: NonNullable<WebsiteNodeObservation['semanticAttributes']>,
): Readonly<Record<string, number>> {
  const value = numericValue(semantic['aria-valuenow'] ?? node.dom.attributes.value);
  const max = numericValue(semantic['aria-valuemax'] ?? node.dom.attributes.max);
  return { ...(max === undefined ? {} : { max }), ...(value === undefined ? {} : { value }) };
}

/*** Accepts only exact numeric semantic values. */
function numericValue(value: boolean | null | number | string | undefined): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  return typeof value === 'string' && /^-?\d+(?:\.\d+)?$/u.test(value) ? Number(value) : undefined;
}
