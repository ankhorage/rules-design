import type {
  WebsiteDesignNodeRecognition,
  WebsiteDesignPropertyObservation,
} from '../../types/websiteDesignRecognition.js';

/*** Collects one structural node's design samples, owner first, ahead of its folded wrappers.
 * A wrapper's foreground origin never stands in for evidence an observed owner lacks, while a
 * structural node without an observed owner retains the evidence of the sources it was built from.
 */
export function collectWebsiteDesignProperties(
  ownerDesign: readonly WebsiteDesignNodeRecognition[],
  inheritedDesign: readonly WebsiteDesignNodeRecognition[],
): readonly WebsiteDesignPropertyObservation[] {
  const ownedSamples = new Set(
    ownerDesign.flatMap((node) => node.colors.filter(isForegroundOrigin).map(sampleKey)),
  );
  const inherited = inheritedDesign
    .flatMap(designProperties)
    .filter(
      (observation) =>
        ownerDesign.length === 0 ||
        !isForegroundOrigin(observation) ||
        ownedSamples.has(sampleKey(observation)),
    );
  return [...ownerDesign.flatMap(designProperties), ...inherited];
}

/*** Lists every factual channel that contributes assembled node properties. */
function designProperties(
  node: WebsiteDesignNodeRecognition,
): readonly WebsiteDesignPropertyObservation[] {
  return [
    ...node.colors,
    ...node.typography,
    ...node.layout,
    ...node.animation,
    ...node.responsive,
  ];
}

/*** Identifies an authored foreground-origin sample. */
function isForegroundOrigin(observation: WebsiteDesignPropertyObservation): boolean {
  return observation.name === 'foregroundOrigin';
}

/*** Identifies the viewport and state a sample was observed in. */
function sampleKey(observation: WebsiteDesignPropertyObservation): string {
  return JSON.stringify([observation.viewportId, observation.stateId]);
}
