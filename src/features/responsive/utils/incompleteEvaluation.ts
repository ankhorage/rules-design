import type { ResponsiveEvaluation } from '../../../types/responsive.js';

/*** Returns an incomplete responsive policy evaluation when measurements are absent. */
export function incompleteEvaluation(
  message: string,
  failingIds: readonly string[] = [],
): ResponsiveEvaluation {
  return { failingIds, message, status: 'INCOMPLETE' };
}
