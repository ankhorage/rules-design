import type { SerializableValue } from '@ankhorage/contracts';
import type {
  WebsiteAuthoredValue,
  WebsiteBackgroundOrigin,
  WebsiteColorSchemeEvidence,
  WebsiteForegroundOrigin,
  WebsiteSchemeDependence,
} from '@ankhorage/contracts/website';

type WebsiteAuthoredStyleEvidence =
  | WebsiteAuthoredValue
  | WebsiteBackgroundOrigin
  | WebsiteColorSchemeEvidence
  | WebsiteForegroundOrigin;

/*** Converts published authored-style evidence to the recognition DTO's exact serializable shape. */
export function websiteAuthoredStyleValue(value: WebsiteAuthoredStyleEvidence): SerializableValue {
  if ('emulated' in value) return colorSchemeValue(value);
  if ('status' in value) return authoredValue(value);
  if (value.kind === 'transparent' || value.kind === 'unknown') return { kind: value.kind };
  if (value.kind === 'explicit') {
    return {
      kind: value.kind,
      ...(value.scheme === undefined ? {} : { scheme: schemeValue(value.scheme) }),
      value: value.value,
    };
  }
  if (value.kind === 'inherited') {
    return {
      kind: value.kind,
      ...(value.scheme === undefined ? {} : { scheme: schemeValue(value.scheme) }),
    };
  }
  return {
    declaration: authoredValue(value.declaration),
    kind: value.kind,
    reference: value.reference,
    ...(value.scheme === undefined ? {} : { scheme: schemeValue(value.scheme) }),
  };
}

/*** Converts the declaration's known and unknown forms without inventing a resolved value. */
function authoredValue(value: WebsiteAuthoredValue): SerializableValue {
  return value.status === 'unknown'
    ? { status: value.status }
    : {
        condition: value.condition,
        ...(value.resolved === undefined ? {} : { resolved: resolvedValue(value.resolved) }),
        status: value.status,
        value: value.value,
      };
}

/*** Converts a custom-property substitution while retaining an unresolved source as unknown. */
function resolvedValue(
  value: Exclude<WebsiteAuthoredValue, { readonly status: 'unknown' }>['resolved'],
): SerializableValue {
  if (value === undefined) throw new TypeError('Expected a resolved authored value.');
  return value.status === 'unknown'
    ? { status: value.status }
    : { condition: value.condition, status: value.status, value: value.value };
}

/*** Converts one observed color-scheme verdict and its actual browser-captured values. */
function schemeValue(value: WebsiteSchemeDependence): SerializableValue {
  return {
    ...(value.status === 'unproven' ? { reason: value.reason } : {}),
    ...(value.observed === undefined
      ? {}
      : {
          observed: {
            context: value.observed.context,
            dark: value.observed.dark,
            light: value.observed.light,
          },
        }),
    status: value.status,
  };
}

/*** Converts source color-scheme capture context without treating omitted fields as observed. */
function colorSchemeValue(value: WebsiteColorSchemeEvidence): SerializableValue {
  return {
    declared: authoredValue(value.declared),
    emulated: value.emulated,
    variants: value.variants === null ? null : [...value.variants],
  };
}
