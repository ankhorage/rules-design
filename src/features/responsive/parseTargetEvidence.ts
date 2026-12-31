import type { ResponsiveElement } from '../../types/responsive.js';

/*** Parses optional effective-target evidence; malformed evidence rejects the measurement. */
export function parseTargetEvidence(
  value: Readonly<Record<string, unknown>>,
): null | Pick<ResponsiveElement, 'hitBounds' | 'targetExceptionBasis'> {
  const { hitBounds, targetExceptionBasis } = value;
  if (hitBounds !== undefined && !isSize(hitBounds)) return null;
  if (targetExceptionBasis !== undefined && typeof targetExceptionBasis !== 'string') return null;
  return {
    ...(hitBounds === undefined ? {} : { hitBounds }),
    ...(targetExceptionBasis === undefined ? {} : { targetExceptionBasis }),
  };
}

/*** Checks finite positive hit dimensions. */
function isSize(value: unknown): value is { readonly height: number; readonly width: number } {
  if (typeof value !== 'object' || value === null) return false;
  const { height, width } = value as Readonly<Record<string, unknown>>;
  return [height, width].every((item) => typeof item === 'number' && item > 0 && item < Infinity);
}
