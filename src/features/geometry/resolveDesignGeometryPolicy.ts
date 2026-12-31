import { resolveZoraGeometryPolicy } from '@ankhorage/zora/theme';

import { DESIGN_GEOMETRY_TOLERANCE } from '../../constants/geometry.js';
import type { DesignGeometryPolicy } from '../../types/geometry.js';

/***
 * Resolves the trusted geometry policy of one theme. ZORA owns every design value; Rules-Design
 * owns only the measurement tolerance.
 */
export function resolveDesignGeometryPolicy(
  theme: Parameters<typeof resolveZoraGeometryPolicy>[0],
): DesignGeometryPolicy {
  return { ...resolveZoraGeometryPolicy(theme), tolerance: DESIGN_GEOMETRY_TOLERANCE };
}
