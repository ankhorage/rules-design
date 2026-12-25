import type {
  WebsiteBoundingRect,
  WebsiteNodeObservation,
  WebsiteObservedNode,
} from '@ankhorage/contracts/website';

import { websiteStructureEvidence } from './websiteStructureEvidence.js';
import { websiteStructureMixedContent } from './websiteStructureMixedContent.js';

/*** Selects the one text node proven to be the label rendered inside its progressbar. */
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
  if (containers === null) return null;
  const text = websiteStructureMixedContent(label, sourceChildren).text.trim();
  return isAnnouncedFillLabel(label, text, progress, containers) ||
    isRenderedInside(label, progress, containers)
    ? { node: label, text }
    : null;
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

/***
 * Accepts a label which the progressbar announces in `aria-valuetext` and which its fill structure wraps.
 * A fill that is still animating may measure zero wide, so the fill's own box is not evidence here.
 * Wherever the label itself was measured it must still render within the progressbar's line.
 */
function isAnnouncedFillLabel(
  label: WebsiteObservedNode,
  text: string,
  progress: WebsiteObservedNode,
  containers: readonly WebsiteObservedNode[],
): boolean {
  const fills = containers.filter((container) => container !== progress);
  if (fills.length === 0 || !announces(progress, text)) return false;
  const captures = label.observations.filter((capture) =>
    isRendered(progress, matching(progress, capture)),
  );
  return (
    captures.length > 0 &&
    captures.every(
      (capture) =>
        isRendered(label, capture) &&
        startsWithin(matching(progress, capture)?.rect ?? null, capture.rect) &&
        fills.every((fill) => !isHidden(matching(fill, capture))),
    )
  );
}

/*** Matches the label against the value text the source exposes for the progressbar. */
function announces(progress: WebsiteObservedNode, text: string): boolean {
  const values = [
    progress.dom.attributes['aria-valuetext'],
    ...progress.observations.map((item) => item.semanticAttributes?.['aria-valuetext']),
  ];
  const label = collapseWhitespace(text);
  return values.some(
    (value) => typeof value === 'string' && collapseWhitespace(value).includes(label),
  );
}

/*** Compares announced and rendered text independently of source indentation. */
function collapseWhitespace(value: string): string {
  return value.replace(/\s+/gu, ' ').trim();
}

/*** Identifies a fill that suppresses its content rather than merely measuring narrow. */
function isHidden(observation: undefined | WebsiteNodeObservation): boolean {
  const css = observation?.css;
  return (
    css?.display === 'none' ||
    css?.visibility === 'hidden' ||
    css?.visibility === 'collapse' ||
    css?.opacity === '0'
  );
}

/*** Requires the label to begin inside the progressbar and not leave its line. */
function startsWithin(
  outer: null | WebsiteBoundingRect,
  inner: null | WebsiteBoundingRect,
): boolean {
  return (
    outer !== null &&
    inner !== null &&
    inner.x >= outer.x - 1 &&
    inner.x <= outer.x + outer.width + 1 &&
    inner.y >= outer.y - 1 &&
    inner.y + inner.height <= outer.y + outer.height + 1
  );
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
