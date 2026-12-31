import type {
  DesignGeometryAssessment,
  DesignGeometryObservation,
  DesignGeometryPolicy,
  DesignGeometryViolation,
} from '../../types/geometry.js';

import { incompleteAssessment } from './utils/incompleteAssessment.js';
import { isMeasurement } from './utils/isMeasurement.js';

interface Rect {
  readonly height: number;
  readonly width: number;
  readonly x: number;
  readonly y: number;
}

interface Target {
  readonly actionId: string;
  readonly bounds: Rect;
  readonly clipped: boolean;
  readonly id: string;
}

/*** Detects overlapping independent hit regions and regions clipped below the general floor. */
export function assessTargetSeparation(
  observation: DesignGeometryObservation,
  policy: DesignGeometryPolicy,
): DesignGeometryAssessment {
  const { targets } = observation.value;
  if (!Array.isArray(targets) || targets.length === 0) return incompleteAssessment();
  const parsed = targets.map(parseTarget);
  const known = parsed.filter((target): target is Target => target !== undefined);
  const clipping = known.flatMap((target): readonly DesignGeometryViolation[] => {
    const smallest = Math.min(target.bounds.width, target.bounds.height);
    return target.clipped && smallest < policy.targets.floor - policy.tolerance
      ? [
          {
            actual: smallest,
            correction: 'Remove the fixed size or clip so the hit region stays reachable.',
            expected: `at least ${policy.targets.floor}`,
            relationship: `effective hit region of ${target.id} is not clipped below the floor`,
          },
        ]
      : [];
  });
  const overlaps = known.flatMap((target, index) =>
    known
      .slice(index + 1)
      .filter((other) => other.actionId !== target.actionId)
      .flatMap((other): readonly DesignGeometryViolation[] => {
        const overlap = intersect(target.bounds, other.bounds);
        const depth = Math.min(overlap.width, overlap.height);
        return depth > policy.tolerance
          ? [
              {
                actual: depth,
                correction: 'Add real layout space between the targets or merge their action.',
                expected: 0,
                relationship: `hit regions of ${target.id} and ${other.id} do not overlap`,
              },
            ]
          : [];
      }),
  );
  return { complete: known.length === parsed.length, violations: [...clipping, ...overlaps] };
}

/*** Parses one target; clipping must be declared, with null meaning not clipped. */
function parseTarget(value: unknown): Target | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { id, actionId, hitBounds, clipBounds } = value as Readonly<Record<string, unknown>>;
  if (typeof id !== 'string' || typeof actionId !== 'string' || !isRect(hitBounds))
    return undefined;
  if (clipBounds === null) return { actionId, bounds: hitBounds, clipped: false, id };
  if (!isRect(clipBounds)) return undefined;
  const bounds = intersect(hitBounds, clipBounds);
  const clipped = bounds.width < hitBounds.width || bounds.height < hitBounds.height;
  return { actionId, bounds, clipped, id };
}

/*** Intersects two rectangles into a non-negative region. */
function intersect(left: Rect, right: Rect): Rect {
  const x = Math.max(left.x, right.x);
  const y = Math.max(left.y, right.y);
  return {
    height: Math.max(0, Math.min(left.y + left.height, right.y + right.height) - y),
    width: Math.max(0, Math.min(left.x + left.width, right.x + right.width) - x),
    x,
    y,
  };
}

/*** Narrows a measured rectangle. */
function isRect(value: unknown): value is Rect {
  if (typeof value !== 'object' || value === null) return false;
  const { x, y, width, height } = value as Readonly<Record<string, unknown>>;
  return Number.isFinite(x) && Number.isFinite(y) && isMeasurement(width) && isMeasurement(height);
}
