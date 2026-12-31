import type {
  DesignGeometryAssessment,
  DesignGeometryObservation,
  DesignGeometryPolicy,
} from '../../types/geometry.js';

import { incompleteAssessment } from './utils/incompleteAssessment.js';
import { isMeasurement } from './utils/isMeasurement.js';

/*** Detects layout shifts between measured states, for example an unreserved selection border. */
export function assessStateStability(
  observation: DesignGeometryObservation,
  policy: DesignGeometryPolicy,
): DesignGeometryAssessment {
  const { states } = observation.value;
  if (!Array.isArray(states) || states.length < 2 || !states.every(isState)) {
    return incompleteAssessment();
  }
  const [rest, ...others] = states;
  const violations = others.flatMap((state) =>
    [
      { actual: state.width, axis: 'width', expected: rest.width },
      { actual: state.height, axis: 'height', expected: rest.height },
    ].flatMap(({ actual, axis, expected }) =>
      Math.abs(actual - expected) > policy.tolerance
        ? [
            {
              actual,
              correction: 'Reserve border and indicator space in every state.',
              expected,
              relationship: `${axis} stays stable in state ${state.state}`,
            },
          ]
        : [],
    ),
  );
  return { complete: true, violations };
}

/*** Narrows one measured state box. */
function isState(
  value: unknown,
): value is { readonly height: number; readonly state: string; readonly width: number } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'state' in value &&
    typeof value.state === 'string' &&
    'width' in value &&
    isMeasurement(value.width) &&
    'height' in value &&
    isMeasurement(value.height)
  );
}
