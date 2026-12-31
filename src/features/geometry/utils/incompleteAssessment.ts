import type { DesignGeometryAssessment } from '../../../types/geometry.js';

/*** Represents evidence that cannot support any verdict. */
export function incompleteAssessment(): DesignGeometryAssessment {
  return { complete: false, violations: [] };
}
