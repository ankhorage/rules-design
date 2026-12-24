import type {
  SerializableValue,
  UiComponentColorDomain,
  UiComponentPropFieldSchema,
  UiComponentPropSchema,
  UiComponentPropValueSchema,
} from '@ankhorage/contracts';
import type { WebsiteObservedNode } from '@ankhorage/contracts/website';
import { isRecord } from '@ankhorage/utility/object';
import type { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';

import { SURFACE_BREAKPOINTS } from './websiteResponsiveCondition.js';

const OPAQUE_HEX = /^#(?:[\da-f]{3}|[\da-f]{6})$/iu;

interface ValidationContext {
  readonly definitions: UiComponentPropSchema['definitions'];
  readonly nodes: readonly WebsiteObservedNode[];
}

/*** Validates one emitted value against the selected published ZORA prop schema. */
export function matchesCanonicalPropSchema(
  nodes: readonly WebsiteObservedNode[],
  value: SerializableValue,
  schema: (typeof ZORA_COMPONENT_META)[string]['props'][string],
): boolean {
  const context = { definitions: schema.definitions, nodes };
  // Component colors have no per-viewport form, whatever a schema declares.
  return schema.responsive === true && schema.type !== 'color' && isBreakpointRecord(value)
    ? Object.values(value).every((entry) => matchesValueSchema(context, entry, schema))
    : matchesValueSchema(context, value, schema);
}

/*** Validates one value at any depth, following a published reference to its definition. */
function matchesValueSchema(
  context: ValidationContext,
  value: SerializableValue,
  declared: UiComponentPropValueSchema,
): boolean {
  const schema = declared.ref === undefined ? declared : context.definitions?.[declared.ref];
  if (schema === undefined) return false;
  if (schema.type === 'color') return matchesColor(value, schema.colorDomain);
  if (schema.type === 'array') return matchesArray(context, value, schema);
  if (schema.type === 'object' || schema.type === 'action')
    return matchesObject(context, value, schema);
  return matchesScalar(context.nodes, value, schema);
}

/*** Validates a value without nested structure against its published primitive or media type. */
function matchesScalar(
  nodes: readonly WebsiteObservedNode[],
  value: SerializableValue,
  schema: UiComponentPropValueSchema,
): boolean {
  if (isTextualSchema(schema.type))
    return typeof value === 'string' || (schema.type === 'spacing' && typeof value === 'number');
  if (schema.type === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (schema.type === 'boolean') return typeof value === 'boolean';
  if (schema.type === 'enum') return schema.enum?.includes(value as number | string) ?? false;
  return schema.type === 'media' && isCompatibleMediaReference(nodes, value, schema.mediaKinds);
}

/*** Accepts an observed literal only where the published color domain admits it.
 *
 * Structured swatch references, with or without alpha, name a theme color. Factual recognition
 * holds no theme and therefore no definition of that name, so no structured color is valid here.
 */
function matchesColor(
  value: SerializableValue,
  domain: UiComponentColorDomain | undefined,
): boolean {
  if (typeof value !== 'string') return false;
  return (
    domain === undefined ||
    domain.scalar === 'paint' ||
    (domain.scalar === 'opaqueHex' && OPAQUE_HEX.test(value)) ||
    (domain.roles?.some((role) => role === value) ?? false)
  );
}

/*** Validates every element of an array whose element or keyed item shape is published. */
function matchesArray(
  context: ValidationContext,
  value: SerializableValue,
  schema: UiComponentPropValueSchema,
): boolean {
  if (!Array.isArray(value)) return false;
  const items = value as readonly SerializableValue[];
  const { elementSchema, itemSchema } = schema;
  if (elementSchema !== undefined)
    return items.every((item) => matchesValueSchema(context, item, elementSchema));
  return (
    itemSchema === undefined || items.every((item) => matchesFields(context, item, itemSchema))
  );
}

/*** Validates a structured value through its published fields or discriminated variant. */
function matchesObject(
  context: ValidationContext,
  value: SerializableValue,
  schema: UiComponentPropValueSchema,
): boolean {
  const { discriminator, fields, variants } = schema;
  if (discriminator === undefined || variants === undefined)
    return fields !== undefined && matchesFields(context, value, fields);
  if (!isRecord(value)) return false;
  const { [discriminator]: kind, ...rest } = value as Readonly<Record<string, SerializableValue>>;
  const variant = variants.find((candidate) => candidate.value === kind);
  return variant !== undefined && matchesFields(context, rest, variant.fields);
}

/*** Requires every key to be published, every value to match and every required field to exist. */
function matchesFields(
  context: ValidationContext,
  value: SerializableValue,
  fields: readonly UiComponentPropFieldSchema[],
): boolean {
  if (!isRecord(value)) return false;
  const record = value as Readonly<Record<string, SerializableValue>>;
  return (
    Object.entries(record).every(([key, entry]) => {
      const field = fields.find((candidate) => candidate.key === key);
      return field !== undefined && matchesValueSchema(context, entry, field.schema);
    }) && fields.every((field) => field.required !== true || Object.hasOwn(record, field.key))
  );
}

/*** Identifies metadata primitives whose observed representation is a portable string. */
function isTextualSchema(type: string): boolean {
  return type === 'string' || type === 'spacing' || type === 'radius';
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
