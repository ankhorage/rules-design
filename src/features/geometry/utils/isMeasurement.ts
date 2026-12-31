/*** Narrows a finite non-negative logical-unit measurement. */
export function isMeasurement(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}
