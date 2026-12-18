import type { WebsiteObservedNode } from '@ankhorage/contracts/website';

import type { RecognizedTreeNode } from './recognizeWebsiteStructure.js';

/*** Indexes observed children in DOM order for deterministic parent traversal. */
export function createChildNodesByParent(
  nodes: readonly WebsiteObservedNode[],
): ReadonlyMap<string, readonly WebsiteObservedNode[]> {
  const entries = nodes.reduce<ReadonlyMap<string, readonly WebsiteObservedNode[]>>(
    (childrenByParent, node) => {
      if (node.parentSourceRef === null) return childrenByParent;
      const siblings = childrenByParent.get(node.parentSourceRef) ?? [];
      return new Map(childrenByParent).set(node.parentSourceRef, [...siblings, node]);
    },
    new Map(),
  );
  return new Map(
    [...entries].map(([parentSourceRef, children]) => [
      parentSourceRef,
      [...children].sort(compareDomOrder),
    ]),
  );
}

/*** Orders source nodes by their observed sibling position and stable source reference. */
function compareDomOrder(left: WebsiteObservedNode, right: WebsiteObservedNode): number {
  return (
    left.dom.childIndex - right.dom.childIndex || left.sourceRef.localeCompare(right.sourceRef)
  );
}

/*** Retains the complete captured descendant hierarchy for composite prop projection. */
export function sourceDescendants(
  node: WebsiteObservedNode,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  visited: ReadonlySet<string> = new Set([node.sourceRef]),
): readonly WebsiteObservedNode[] {
  return (childNodesByParent.get(node.sourceRef) ?? []).flatMap((child) =>
    visited.has(child.sourceRef)
      ? []
      : [
          child,
          ...sourceDescendants(child, childNodesByParent, new Set([...visited, child.sourceRef])),
        ],
  );
}

/*** Excludes DOM nodes that never represent rendered page content from the UiNode tree. */
export function isNonRenderableTechnicalElement(node: WebsiteObservedNode): boolean {
  return new Set(['base', 'link', 'meta', 'script', 'style', 'template', 'title']).has(
    node.dom.tagName.toLowerCase(),
  );
}

/*** Tests whether a source reference participates in a parent-reference cycle. */
export function isCyclicSourceRef(
  node: WebsiteObservedNode,
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
): boolean {
  const visitedSourceRefs = new Set<string>();
  let currentSourceRef: null | string = node.sourceRef;
  while (currentSourceRef !== null) {
    if (visitedSourceRefs.has(currentSourceRef)) return currentSourceRef === node.sourceRef;
    visitedSourceRefs.add(currentSourceRef);
    currentSourceRef = nodesBySourceRef.get(currentSourceRef)?.parentSourceRef ?? null;
  }
  return false;
}

/*** Tests whether already emitted recognitions retain a source reference. */
export function containsSourceRef(
  recognitions: readonly RecognizedTreeNode[],
  sourceRef: string,
): boolean {
  return recognitions.some((recognition) =>
    recognition.nodes.some((node) => node.sourceRefs.includes(sourceRef)),
  );
}
