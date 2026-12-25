import type { WebsiteNodeObservation, WebsiteObservedNode } from '@ankhorage/contracts/website';

/*** Selects the observations whose colors must agree before one component color is projected.
 *
 * These are all available observations of the reference observation's state, across viewports and
 * emulated color schemes. Component props state one color for every one of those situations, so a
 * color proven by only some of them is never projected.
 */
export function websiteStructureColorObservations(
  node: WebsiteObservedNode,
  reference: undefined | WebsiteNodeObservation = node.observations.find(isCaptured),
): readonly WebsiteNodeObservation[] {
  if (reference === undefined) return [];
  return node.observations.filter(
    (observation) => isCaptured(observation) && observation.stateId === reference.stateId,
  );
}

/*** Recognizes an observation that carries rendered evidence. */
function isCaptured(observation: WebsiteNodeObservation): boolean {
  return observation.availability.status === 'available' && observation.css !== null;
}
