import type {
  ResponsiveElement,
  ResponsiveEvaluation,
  ResponsiveMatrix,
} from '../../types/responsive.js';

import { responsiveElementsOfKind } from './responsiveElementsOfKind.js';
import { failEvaluation } from './utils/failEvaluation.js';
import { incompleteEvaluation } from './utils/incompleteEvaluation.js';
import { passEvaluation } from './utils/passEvaluation.js';

/*** Assesses reading and visual order only when all measured text order values are available. */
export function evaluateResponsiveOrder(matrix: ResponsiveMatrix): ResponsiveEvaluation {
  const text = responsiveElementsOfKind(matrix, 'text');
  if (text.length === 0)
    return incompleteEvaluation('No reading and visual order measurements were supplied.');
  const incompleteOrder = text.filter(
    (element) => element.readingOrder === null || element.visualOrder === null,
  );
  if (incompleteOrder.length > 0) {
    return incompleteEvaluation(
      'Reading and visual order measurements are incomplete.',
      incompleteOrder.map((item) => item.id),
    );
  }
  const reordered = text
    .filter(hasOrder)
    .filter((element) => element.readingOrder !== element.visualOrder);
  return reordered.length === 0
    ? passEvaluation()
    : failEvaluation(
        'Visual order differs from reading order.',
        reordered.map((item) => item.id),
      );
}

/*** Narrows a text observation to complete reading and visual order measurements. */
function hasOrder(
  element: ResponsiveElement,
): element is ResponsiveElement & { readonly readingOrder: number; readonly visualOrder: number } {
  return element.readingOrder !== null && element.visualOrder !== null;
}
