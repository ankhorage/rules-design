import type {
  WebsiteBoundingRect,
  WebsiteNodeObservation,
  WebsiteObservedNode,
} from '@ankhorage/contracts/website';

import { websiteStructureEvidence } from './websiteStructureEvidence.js';
import { websiteStructureMixedContent } from './websiteStructureMixedContent.js';

/*** Selects the one text node whose measured boxes prove it is rendered inside its progressbar. */
export function websiteStructureProgressLabel(
  progress: WebsiteObservedNode,
  sourceChildren: readonly WebsiteObservedNode[],
): null | WebsiteStructureProgressLabel {
  const textOwners = sourceChildren.filter(
    (child) =>
      child.textRuns.some((run) => run.text.trim() !== '') &&
      child.observations.some((observation) => isRendered(child, observation)),
  );
  const [label] = textOwners;
  if (textOwners.length !== 1) return null;
  const containers = containersOf(label, progress, sourceChildren);
  if (containers === null || !isRenderedInside(label, progress, containers)) return null;
  return { node: label, text: websiteStructureMixedContent(label, sourceChildren).text.trim() };
}

/*** Pairs the consumed source node with the text emitted through the canonical label property. */
interface WebsiteStructureProgressLabel {
  readonly node: WebsiteObservedNode;
  readonly text: string;
}

/*** Lists the elements from the label's parent through the progressbar, or null for broken lineage. */
function containersOf(
  node: WebsiteObservedNode,
  progress: WebsiteObservedNode,
  sourceChildren: readonly WebsiteObservedNode[],
): null | readonly WebsiteObservedNode[] {
  if (node.parentSourceRef === progress.sourceRef) return [progress];
  const parent = sourceChildren.find((child) => child.sourceRef === node.parentSourceRef);
  if (parent === undefined) return null;
  const ancestors = containersOf(parent, progress, sourceChildren);
  return ancestors === null ? null : [parent, ...ancestors];
}

/*** Requires containment in every viewport and state that renders either the label or the progressbar. */
function isRenderedInside(
  label: WebsiteObservedNode,
  progress: WebsiteObservedNode,
  containers: readonly WebsiteObservedNode[],
): boolean {
  const captures = [...progress.observations, ...label.observations].filter(
    (observation) =>
      isRendered(progress, matching(progress, observation)) ||
      isRendered(label, matching(label, observation)),
  );
  return (
    captures.length > 0 &&
    captures.every((capture) => {
      const inner = matching(label, capture);
      return containers.every((container) => {
        const outer = matching(container, capture);
        return (
          isRendered(label, inner) &&
          isRendered(container, outer) &&
          contains(outer?.rect ?? null, inner?.rect ?? null)
        );
      });
    })
  );
}

/*** Finds the same viewport and state so responsive captures are never mixed. */
function matching(
  node: WebsiteObservedNode,
  observation: WebsiteNodeObservation,
): undefined | WebsiteNodeObservation {
  return node.observations.find(
    (candidate) =>
      candidate.viewportId === observation.viewportId && candidate.stateId === observation.stateId,
  );
}

/*** Applies the shared visibility evidence to one capture of a node. */
function isRendered(
  node: WebsiteObservedNode,
  observation: undefined | WebsiteNodeObservation,
): boolean {
  return (
    observation !== undefined &&
    websiteStructureEvidence({ ...node, observations: [observation] }).availableObservation !== null
  );
}

/*** Compares measured boxes with a one-pixel allowance for subpixel layout rounding. */
function contains(outer: null | WebsiteBoundingRect, inner: null | WebsiteBoundingRect): boolean {
  return (
    outer !== null &&
    inner !== null &&
    inner.x >= outer.x - 1 &&
    inner.y >= outer.y - 1 &&
    inner.x + inner.width <= outer.x + outer.width + 1 &&
    inner.y + inner.height <= outer.y + outer.height + 1
  );
}
