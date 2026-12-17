import type { WebsiteRecognizedProp, WebsiteResponsiveVariant } from '@ankhorage/contracts/website';

import type { WebsiteDesignPropertyObservation } from '../../types/websiteDesignRecognition.js';

/*** Selects the first declared viewport and state as the stable non-responsive property baseline. */
export function websiteDesignBaseProperties(
  observations: readonly WebsiteDesignPropertyObservation[],
  viewportId: string | undefined,
  stateId: string | undefined,
): readonly WebsiteRecognizedProp[] {
  return observations
    .filter(
      (observation) => observation.viewportId === viewportId && observation.stateId === stateId,
    )
    .map((observation) => websiteDesignPropertyFromObservation(observation, stateId));
}

/*** Groups every non-baseline measured property by viewport without fabricating breakpoints. */
export function websiteDesignResponsiveVariants(
  observations: readonly WebsiteDesignPropertyObservation[],
  baseViewportId: string | undefined,
  baseStateId: string | undefined,
): readonly WebsiteResponsiveVariant[] {
  return [
    ...Map.groupBy(
      observations.filter(
        (observation) =>
          observation.viewportId !== baseViewportId || observation.stateId !== baseStateId,
      ),
      (observation) => observation.viewportId,
    ),
  ]
    .map(([viewportId, properties]) => ({
      props: properties.map((observation) =>
        websiteDesignPropertyFromObservation(observation, baseStateId),
      ),
      viewportId,
    }))
    .toSorted((left, right) => left.viewportId.localeCompare(right.viewportId));
}

/*** Converts factual style samples to property names that retain state identity when it is not baseline. */
function websiteDesignPropertyFromObservation(
  observation: WebsiteDesignPropertyObservation,
  baselineStateId: string | undefined,
): WebsiteRecognizedProp {
  return {
    name:
      observation.stateId === baselineStateId
        ? observation.name
        : `state:${observation.stateId}:${observation.name}`,
    originalValues: [observation.value],
    value: observation.value,
  };
}
