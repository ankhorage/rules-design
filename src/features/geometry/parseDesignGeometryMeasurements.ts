import { isRecord } from '@ankhorage/utility/object';

import type {
  DesignGeometryContext,
  DesignGeometryObservation,
  DesignGeometryRuleId,
} from '../../types/geometry.js';

import { isMeasurement } from './utils/isMeasurement.js';

/*** Parses a complete versioned sequence of raw geometry observations. */
export function parseDesignGeometryMeasurements(
  value: unknown,
): readonly DesignGeometryObservation[] | undefined {
  if (!isRecord(value) || value.schemaVersion !== 1 || !Array.isArray(value.observations)) {
    return undefined;
  }
  const observations = value.observations.map(parseObservation);
  return observations.every((item) => item !== undefined) ? observations : undefined;
}

/*** Parses one observation without accepting adapter-owned expectations or verdicts. */
function parseObservation(value: unknown): DesignGeometryObservation | undefined {
  if (!isRecord(value) || !isRecord(value.value)) return undefined;
  const context = parseContext(value.context);
  return typeof value.kind !== 'string' ||
    typeof value.subjectId !== 'string' ||
    value.subjectId.length === 0 ||
    context === undefined
    ? undefined
    : {
        context,
        kind: value.kind as DesignGeometryRuleId,
        subjectId: value.subjectId,
        value: value.value,
      };
}

/*** Parses the optional measurement conditions, rejecting malformed ones. */
function parseContext(value: unknown): DesignGeometryContext | undefined {
  if (value === undefined) return {};
  if (!isRecord(value)) return undefined;
  const { availableWidth, density, inputMethod } = value;
  if (availableWidth !== undefined && !isMeasurement(availableWidth)) return undefined;
  if (density !== undefined && typeof density !== 'string') return undefined;
  if (inputMethod !== undefined && typeof inputMethod !== 'string') return undefined;
  return {
    ...(availableWidth === undefined ? {} : { availableWidth }),
    ...(density === undefined ? {} : { density }),
    ...(inputMethod === undefined ? {} : { inputMethod }),
  };
}
