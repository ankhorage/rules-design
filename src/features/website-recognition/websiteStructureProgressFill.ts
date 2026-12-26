import type { WebsiteNodeObservation, WebsiteObservedNode } from '@ankhorage/contracts/website';

import { websiteStructureProgressValues } from './websiteStructureProgressValues.js';

const PERCENTAGE = /^(\d+(?:\.\d+)?)%$/u;

/*** Selects the descendant proven to be the fill: its width states the progressbar's own fraction. */
export function websiteStructureProgressFill(
  progress: WebsiteObservedNode,
  sourceChildren: readonly WebsiteObservedNode[],
): null | WebsiteObservedNode {
  const fraction = progressFraction(progress);
  if (fraction === null) return null;
  const candidates = sourceChildren.filter(
    (child) =>
      (fraction < 1 || isPainted(child)) &&
      (authorsFraction(child, fraction) || measuresFraction(child, progress, fraction)),
  );
  // Nested boxes can share the fraction; the one holding all the others is the fill.
  const outermost = candidates.filter(
    (child) => !candidates.some((other) => child.ancestorSourceRefs.includes(other.sourceRef)),
  );
  return outermost.length === 1 ? (outermost[0] ?? null) : null;
}

/*** Reads the filled share the source semantics announce; an empty bar identifies no fill. */
function progressFraction(progress: WebsiteObservedNode): null | number {
  const semantic = progress.observations.find(
    (item) => item.availability.status === 'available',
  )?.semanticAttributes;
  const values = websiteStructureProgressValues(progress, semantic ?? {});
  const max = 'max' in values ? values.max : 100;
  if (!('value' in values) || max <= 0) return null;
  const fraction = values.value / max;
  return fraction > 0 && fraction <= 1 ? fraction : null;
}

/***
 * A full bar shares its width with every transparent wrapper, so only a painted box can be its fill.
 */
function isPainted(node: WebsiteObservedNode): boolean {
  return node.observations.some(({ css }) => {
    const color = css?.backgroundColor ?? '';
    return color !== '' && color !== 'transparent' && !/^rgba\([^)]*,\s*0\s*\)$/u.test(color);
  });
}

/*** Accepts an authored percentage width that equals the announced share. */
function authorsFraction(node: WebsiteObservedNode, fraction: number): boolean {
  return node.observations.some((observation) => {
    const width = observation.authored?.layout.width;
    if (width?.status !== 'authored') return false;
    const literal = width.resolved?.status === 'resolved' ? width.resolved.value : width.value;
    const percentage = PERCENTAGE.exec(literal)?.[1];
    return percentage !== undefined && Math.abs(Number(percentage) / 100 - fraction) < 0.005;
  });
}

/*** Accepts a box measured at the announced share of the progressbar in the same capture. */
function measuresFraction(
  node: WebsiteObservedNode,
  progress: WebsiteObservedNode,
  fraction: number,
): boolean {
  return node.observations.some((observation) => {
    const bar = matching(progress, observation)?.rect;
    const width = observation.rect?.width;
    if (width === undefined || !bar || bar.width <= 0) return false;
    return Math.abs(width - bar.width * fraction) <= Math.max(2, bar.width * 0.02);
  });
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
