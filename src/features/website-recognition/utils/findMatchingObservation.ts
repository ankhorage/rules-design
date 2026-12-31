import type { WebsiteNodeObservation, WebsiteObservedNode } from '@ankhorage/contracts/website';

/*** Finds the same viewport and state so responsive captures are never mixed. */
export function findMatchingObservation(
  node: WebsiteObservedNode,
  observation: WebsiteNodeObservation,
): undefined | WebsiteNodeObservation {
  return node.observations.find(
    (candidate) =>
      candidate.viewportId === observation.viewportId && candidate.stateId === observation.stateId,
  );
}
