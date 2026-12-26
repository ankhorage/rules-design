import type {
  WebsiteNodeObservation,
  WebsiteObservedNode,
  WebsitePageObservation,
} from '@ankhorage/contracts/website';

const REVEALABLE_ROLES: ReadonlySet<string> = new Set(['menu', 'tabpanel']);

/***
 * Identifies every source node which is never rendered: each captured viewport and state computes
 * `display: none` on the node or on an ancestor. A subtree which the source declares revealable, as a
 * tab panel, a menu or an `aria-controls` target, stays, and a missing capture proves nothing.
 */
export function websiteStructureUnrenderedNodes(page: WebsitePageObservation): ReadonlySet<string> {
  const nodesBySourceRef = new Map(page.nodes.map((node) => [node.sourceRef, node]));
  const controlledIds = controlledElementIds(page.nodes);
  return new Set(
    page.nodes
      .filter((node) => {
        const lineage = lineageOf(node, nodesBySourceRef);
        return (
          isNeverDisplayed(node, lineage, page.viewports) &&
          !lineage.some((member) => isRevealable(member, controlledIds))
        );
      })
      .map((member) => member.sourceRef),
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

/*** Collects the element ids which a control of the page declares that it shows or hides. */
function controlledElementIds(nodes: readonly WebsiteObservedNode[]): ReadonlySet<string> {
  return new Set(
    nodes.flatMap((node) => attributeOf(node, 'aria-controls').split(/\s+/u).filter(Boolean)),
  );
}

/*** Recognizes a source element whose markup says that an interaction can show it. */
function isRevealable(node: WebsiteObservedNode, controlledIds: ReadonlySet<string>): boolean {
  const roles = [
    attributeOf(node, 'role'),
    ...node.observations.map((observation) => observation.semanticAttributes?.role),
  ];
  return (
    controlledIds.has(attributeOf(node, 'id')) ||
    roles.some((role) => typeof role === 'string' && REVEALABLE_ROLES.has(role))
  );
}

/*** Reads one authored DOM attribute, or the empty string when the source omits it. */
function attributeOf(node: WebsiteObservedNode, name: string): string {
  const entry = Object.entries(node.dom.attributes).find(([key]) => key === name);
  return String(entry?.[1] ?? '');
}
