import type { ResponsiveEvaluation } from '../../../types/responsive.js';

/*** Returns a failed responsive policy evaluation with its measured subjects. */
export function failEvaluation(
  message: string,
  failingIds: readonly string[],
): ResponsiveEvaluation {
  return { failingIds, message, status: 'FAIL' };
}
