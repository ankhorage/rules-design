import type {
  WebsiteNodeObservation,
  WebsiteObservedNode,
  WebsitePageObservation,
} from '@ankhorage/contracts/website';

import { websiteStructureEvidence } from './websiteStructureEvidence.js';
import {
  createChildNodesByParent,
  isNonRenderableTechnicalElement,
  sourceDescendants,
} from './websiteStructureSourceIndex.js';

/***
 * Sorts the source nodes which no capture displays: every captured viewport and state computes
 * `display: none` on the node or on an ancestor, and a missing capture proves nothing. This does not
 * prove that a script never displays them, so a subtree holding text, a link or media is concealed
 * rather than dropped. Only a subtree with nothing to keep is omitted. A tab panel beside its tab list
 * is shown and hidden by Tabs, so its own display conceals nothing.
 */
export function websiteStructureUnrenderedNodes(
  page: WebsitePageObservation,
): WebsiteStructureUnrenderedNodes {
  const nodesBySourceRef = new Map(page.nodes.map((node) => [node.sourceRef, node]));
  const childNodesByParent = createChildNodesByParent(page.nodes);
  const tabPanels = new Set(
    [...childNodesByParent.values()].flatMap(tabOwnedPanels).map((node) => node.sourceRef),
  );
  const facts = page.nodes.map((node) => {
    const lineage = lineageOf(node, nodesBySourceRef);
    const gating = lineage.filter((member) => !tabPanels.has(member.sourceRef));
    return {
      concealable: isNeverDisplayed(node, gating, page.viewports),
      holdsContent: [node, ...sourceDescendants(node, childNodesByParent)].some(holdsContent),
      notDisplayed: isNeverDisplayed(node, lineage, page.viewports),
      sourceRef: node.sourceRef,
    };
  });
  const sourceRefs = (matches: (fact: (typeof facts)[number]) => boolean): ReadonlySet<string> =>
    new Set(facts.filter(matches).map((fact) => fact.sourceRef));
  return {
    concealed: sourceRefs((fact) => fact.concealable && fact.holdsContent),
    notDisplayed: sourceRefs((fact) => fact.notDisplayed),
    omitted: sourceRefs((fact) => fact.concealable && !fact.holdsContent),
    tabPanels,
  };
}

/*** Page-wide visibility facts, each a set of source references. */
interface WebsiteStructureUnrenderedNodes {
  readonly concealed: ReadonlySet<string>;
  readonly notDisplayed: ReadonlySet<string>;
  readonly omitted: ReadonlySet<string>;
  readonly tabPanels: ReadonlySet<string>;
}

/*** Selects the panels among siblings which also include their tab list. */
function tabOwnedPanels(siblings: readonly WebsiteObservedNode[]): readonly WebsiteObservedNode[] {
  const roleOf = (node: WebsiteObservedNode) => websiteStructureEvidence(node).role;
  return siblings.some((node) => roleOf(node) === 'tablist')
    ? siblings.filter((node) => roleOf(node) === 'tabpanel')
    : [];
}

/*** Recognizes source content which an emitted node can carry: text, a destination or media. */
function holdsContent(node: WebsiteObservedNode): boolean {
  return (
    !isNonRenderableTechnicalElement(node) &&
    (node.links.length > 0 ||
      node.media.length > 0 ||
      node.textRuns.some((run) => run.text.trim() !== ''))
  );
}

/*** Lists a node followed by its captured ancestors, stopping at a parent-reference cycle. */
function lineageOf(
  node: WebsiteObservedNode,
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
  visited: ReadonlySet<string> = new Set(),
): readonly WebsiteObservedNode[] {
  if (visited.has(node.sourceRef)) return [];
  const parent = nodesBySourceRef.get(node.parentSourceRef ?? '');
  return parent === undefined
    ? [node]
    : [node, ...lineageOf(parent, nodesBySourceRef, new Set([...visited, node.sourceRef]))];
}

/*** Requires complete captures in which the node or one of its ancestors is never displayed. */
function isNeverDisplayed(
  node: WebsiteObservedNode,
  lineage: readonly WebsiteObservedNode[],
  viewports: WebsitePageObservation['viewports'],
): boolean {
  return (
    node.observations.length > 0 &&
    viewports.every(({ id }) =>
      node.observations.some((observation) => observation.viewportId === id),
    ) &&
    node.observations.every(
      (observation) =>
        observation.availability.status === 'available' &&
        lineage.some((member) => isDisplayNone(member, observation)),
    )
  );
}

/*** Reads the computed display of one node in the matching viewport and state. */
function isDisplayNone(node: WebsiteObservedNode, at: WebsiteNodeObservation): boolean {
  return node.observations.some(
    (observation) =>
      observation.viewportId === at.viewportId &&
      observation.stateId === at.stateId &&
      observation.availability.status === 'available' &&
      observation.css?.display === 'none',
  );
}
