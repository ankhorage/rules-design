import { isRecord } from '@ankhorage/utility/object';

import type { DesignGeometryPolicy } from '../../types/geometry.js';
import type { SpacingProximityObservation } from '../../types/spacingProximity.js';

/*** Overrides adapter-supplied permitted spacing with the trusted spacing scale. */
export function applyTrustedSpacingPolicy(
  observation: SpacingProximityObservation,
  policy: Pick<DesignGeometryPolicy, 'spacing'> | undefined,
): SpacingProximityObservation {
  if (policy === undefined || !isRecord(observation.value)) return observation;
  return {
    kind: observation.kind,
    value: {
      ...observation.value,
      permittedTokens: Object.entries(policy.spacing).map(([name, value]) => ({ name, value })),
      permittedValues: Object.values(policy.spacing),
    },
  };
}
