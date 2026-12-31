import type { ResponsiveEvaluation } from '../../../types/responsive.js';

/*** Returns a passing responsive policy evaluation. */
export function passEvaluation(): ResponsiveEvaluation {
  return { failingIds: [], message: '', status: 'PASS' };
}
