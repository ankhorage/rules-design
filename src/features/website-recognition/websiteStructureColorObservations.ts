import type { WebsiteNodeObservation, WebsiteObservedNode } from '@ankhorage/contracts/website';

/*** Selects the observations whose colors may be compared across viewports.
 *
 * These are the available observations of the reference observation's state. A viewport proven to
 * emulate the other color scheme is left out, so a light/dark difference is never read as a viewport
 * difference. An unrecorded scheme proves no other situation and therefore stays comparable.
 */
export function websiteStructureColorObservations(
  node: WebsiteObservedNode,
  reference: undefined | WebsiteNodeObservation = node.observations.find(isCaptured),
): readonly WebsiteNodeObservation[] {
  if (reference === undefined) return [];
  const scheme = emulatedScheme(reference);
  return node.observations.filter(
    (observation) =>
      isCaptured(observation) &&
      observation.stateId === reference.stateId &&
      (scheme === 'unknown' || [scheme, 'unknown'].includes(emulatedScheme(observation))),
  );
}

/*** Recognizes an observation that carries rendered evidence. */
function isCaptured(observation: WebsiteNodeObservation): boolean {
  return observation.availability.status === 'available' && observation.css !== null;
}

/*** Reads the color scheme the browser emulated, when it was recorded. */
function emulatedScheme(observation: WebsiteNodeObservation): 'dark' | 'light' | 'unknown' {
  return observation.authored?.colorScheme.emulated ?? 'unknown';
}
