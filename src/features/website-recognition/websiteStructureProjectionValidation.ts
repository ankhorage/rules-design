import type { SerializableValue } from '@ankhorage/contracts';
import type { WebsiteObservedNode } from '@ankhorage/contracts/website';
import type { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';

import { SURFACE_BREAKPOINTS } from './websiteResponsiveCondition.js';

/*** Validates one emitted value against the selected published ZORA prop schema. */
export function matchesCanonicalPropSchema(
  nodes: readonly WebsiteObservedNode[],
  value: SerializableValue,
  schema: (typeof ZORA_COMPONENT_META)[string]['props'][string],
): boolean {
  if (schema.responsive === true && isBreakpointRecord(value))
    return Object.values(value).every((entry) => matchesCanonicalPropSchema(nodes, entry, schema));
  if (isTextualSchema(schema.type))
    return typeof value === 'string' || (schema.type === 'spacing' && typeof value === 'number');
  if (schema.type === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (schema.type === 'boolean') return typeof value === 'boolean';
  if (schema.type === 'array') return Array.isArray(value);
  if (schema.type === 'enum') return schema.enum?.includes(value as number | string) ?? false;
  return schema.type === 'media' && isCompatibleMediaReference(nodes, value, schema.mediaKinds);
}

/*** Identifies metadata primitives whose observed representation is a portable string. */
function isTextualSchema(type: string): boolean {
  return type === 'string' || type === 'color' || type === 'spacing' || type === 'radius';
}

/*** Validates an observed source asset against the selected ZORA media constraint. */
function isCompatibleMediaReference(
  nodes: readonly WebsiteObservedNode[],
  value: SerializableValue,
  accepted: readonly ('audio' | 'file' | 'font' | 'image' | 'video')[] | undefined,
): boolean {
  return (
    isMediaReference(value) &&
    nodes
      .flatMap((node) => node.media)
      .some((media) => media.assetId === value.mediaId && mediaKindMatches(media.kind, accepted))
  );
}

/*** Narrows the public portable media-reference shape. */
function isMediaReference(value: SerializableValue): value is { readonly mediaId: string } {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    'mediaId' in value &&
    typeof value.mediaId === 'string'
  );
}

/*** Compares shared observed and published media-kind vocabularies. */
function mediaKindMatches(
  kind: WebsiteObservedNode['media'][number]['kind'],
  accepted: readonly ('audio' | 'file' | 'font' | 'image' | 'video')[] | undefined,
): boolean {
  return (
    (kind === 'audio' || kind === 'image' || kind === 'video') &&
    (accepted?.includes(kind) ?? false)
  );
}

/*** Recognizes a per-breakpoint object whose keys are all canonical Surface breakpoints. */
function isBreakpointRecord(
  value: SerializableValue,
): value is Readonly<Record<string, SerializableValue>> {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length > 0 &&
    Object.keys(value).every((key) => (SURFACE_BREAKPOINTS as readonly string[]).includes(key))
  );
}
