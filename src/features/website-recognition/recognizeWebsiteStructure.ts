import type { UiNode } from '@ankhorage/contracts';
import type {
  WebsiteObservationDocument,
  WebsiteObservedNode,
  WebsitePageObservation,
  WebsitePageRecognition,
  WebsiteRecognizedNode,
} from '@ankhorage/contracts/website';

import { recognizeWebsiteStructureProps } from './recognizeWebsiteStructureProps.js';
import { recognizeWebsiteStructureComponentType } from './websiteStructureClassification.js';
import { websiteStructureEvidence } from './websiteStructureEvidence.js';
import { createWebsiteStructureTreeNode } from './websiteStructureTreeNodes.js';
/*** Recognizes source-linked canonical component trees from validated website observations. */
export function recognizeWebsiteStructure(
  document: WebsiteObservationDocument,
): readonly WebsitePageRecognition[] {
  return document.pages.map(recognizePage);
}
export interface RecognizedTreeNode {
  readonly node: WebsiteRecognizedNode;
  readonly nodes: readonly WebsiteRecognizedNode[];
  readonly uiNode: UiNode | null;
}
/*** Recognizes one page while retaining every source node in the canonical tree or node mapping. */
function recognizePage(page: WebsitePageObservation): WebsitePageRecognition {
  const nodesBySourceRef = new Map(page.nodes.map((node) => [node.sourceRef, node]));
  const childNodesByParent = createChildNodesByParent(page.nodes);
  const rootNodes = page.nodes.filter(
    (node) => node.parentSourceRef === null || !nodesBySourceRef.has(node.parentSourceRef),
  );
  const recognizedNodes = rootNodes.flatMap((node) =>
    recognizeTreeNode(node, nodesBySourceRef, childNodesByParent, node.parentSourceRef, [], []),
  );
  const allRecognitions = page.nodes.reduce(
    (recognitions, node) =>
      containsSourceRef(recognitions, node.sourceRef)
        ? recognitions
        : [
            ...recognitions,
            ...recognizeTreeNode(node, nodesBySourceRef, childNodesByParent, null, [], []),
          ],
    recognizedNodes,
  );

  return {
    id: page.id,
    nodes: allRecognitions.flatMap((recognition) => recognition.nodes),
    path: page.path,
    root: {
      children: pageRootChildren(allRecognitions),
      id: `${page.id}:root`,
      type: 'View',
    },
    url: page.url,
  };
}

/*** Adds one renderable View grouping without projecting observed landmarks as components. */
function pageRootChildren(recognitions: readonly RecognizedTreeNode[]): UiNode[] {
  return groupPageContentAsView(
    recognitions.flatMap((recognition) =>
      recognition.uiNode === null ? [] : [recognition.uiNode],
    ),
  );
}

/*** Preserves root DOM order in one generic renderable container. */
function groupPageContentAsView(nodes: readonly UiNode[]): UiNode[] {
  return [{ children: [...nodes], id: 'page:main', type: 'View' }];
}

/*** Indexes observed children in DOM order for deterministic parent traversal. */
function createChildNodesByParent(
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

/*** Recognizes one node and folds transparent wrappers into their meaningful descendants. */
function recognizeTreeNode(
  node: WebsiteObservedNode,
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  effectiveParentSourceRef: string | null,
  inheritedSourceRefs: readonly string[],
  ancestorSourceRefs: readonly string[],
): readonly RecognizedTreeNode[] {
  if (ancestorSourceRefs.includes(node.sourceRef)) {
    return [];
  }
  const children = childNodesByParent.get(node.sourceRef) ?? [];
  if (isNonRenderableTechnicalElement(node))
    return recognizeTechnicalNode(
      node,
      children,
      nodesBySourceRef,
      childNodesByParent,
      effectiveParentSourceRef,
      inheritedSourceRefs,
      ancestorSourceRefs,
    );
  return recognizeRenderableTreeNode(
    node,
    children,
    nodesBySourceRef,
    childNodesByParent,
    effectiveParentSourceRef,
    inheritedSourceRefs,
    ancestorSourceRefs,
  );
}

/*** Traverses a visible source node, folding only proven-transparent wrappers. */
function recognizeRenderableTreeNode(
  node: WebsiteObservedNode,
  children: readonly WebsiteObservedNode[],
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  effectiveParentSourceRef: string | null,
  inheritedSourceRefs: readonly string[],
  ancestorSourceRefs: readonly string[],
): readonly RecognizedTreeNode[] {
  if (
    !isCyclicSourceRef(node, nodesBySourceRef) &&
    websiteStructureEvidence(node, children).isTransparentWrapper
  ) {
    return recognizeChildren(
      children,
      nodesBySourceRef,
      childNodesByParent,
      effectiveParentSourceRef,
      [...inheritedSourceRefs, node.sourceRef],
      [...ancestorSourceRefs, node.sourceRef],
    );
  }
  const childRecognitions = recognizeChildren(
    children,
    nodesBySourceRef,
    childNodesByParent,
    node.sourceRef,
    [],
    [...ancestorSourceRefs, node.sourceRef],
  );
  return [
    createRecognizedTreeNode(
      node,
      nodesBySourceRef.get(effectiveParentSourceRef ?? '') ?? null,
      childNodesByParent,
      nodesBySourceRef,
      inheritedSourceRefs,
      sourceDescendants(node, childNodesByParent),
      childRecognitions,
    ),
  ];
}

/*** Traverses source children through one explicit effective parent mapping. */
function recognizeChildren(
  children: readonly WebsiteObservedNode[],
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  effectiveParentSourceRef: string | null,
  inheritedSourceRefs: readonly string[],
  ancestorSourceRefs: readonly string[],
): readonly RecognizedTreeNode[] {
  return children.flatMap((child) =>
    recognizeTreeNode(
      child,
      nodesBySourceRef,
      childNodesByParent,
      effectiveParentSourceRef,
      inheritedSourceRefs,
      ancestorSourceRefs,
    ),
  );
}

/*** Preserves technical source diagnostics while promoting their renderable descendants. */
function recognizeTechnicalNode(
  node: WebsiteObservedNode,
  children: readonly WebsiteObservedNode[],
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  effectiveParentSourceRef: string | null,
  inheritedSourceRefs: readonly string[],
  ancestorSourceRefs: readonly string[],
): readonly RecognizedTreeNode[] {
  const childRecognitions = children.flatMap((child) =>
    recognizeTreeNode(
      child,
      nodesBySourceRef,
      childNodesByParent,
      effectiveParentSourceRef,
      inheritedSourceRefs,
      [...ancestorSourceRefs, node.sourceRef],
    ),
  );
  return [
    ...childRecognitions,
    createRecognizedTreeNode(
      node,
      nodesBySourceRef.get(effectiveParentSourceRef ?? '') ?? null,
      childNodesByParent,
      nodesBySourceRef,
      inheritedSourceRefs,
      sourceDescendants(node, childNodesByParent),
      [],
      'Technical DOM element is retained only as source diagnostics.',
      false,
    ),
  ];
}

/*** Retains the complete captured descendant hierarchy for composite prop projection. */
function sourceDescendants(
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

/*** Combines component classification, source lineage, and child mappings into one canonical node. */
function createRecognizedTreeNode(
  node: WebsiteObservedNode,
  parent: WebsiteObservedNode | null,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
  inheritedSourceRefs: readonly string[],
  sourceChildren: readonly WebsiteObservedNode[],
  children: readonly RecognizedTreeNode[],
  reason?: string,
  renderable = true,
): RecognizedTreeNode {
  const cyclic = isCyclicSourceRef(node, nodesBySourceRef);
  const componentType = cyclic
    ? 'Unknown'
    : recognizeWebsiteStructureComponentType(node, parent, childNodesByParent);
  const props = recognizeWebsiteStructureProps(node);
  return createWebsiteStructureTreeNode(
    node,
    componentType,
    [...inheritedSourceRefs, node.sourceRef],
    props,
    children,
    sourceChildren,
    reason ??
      (cyclic
        ? 'Source hierarchy contains a cycle.'
        : websiteStructureEvidence(node).availableObservation === null
          ? 'No available rendered observation exists for this source node.'
          : 'Visible source node has no canonical component mapping.'),
    renderable,
  );
}

/*** Excludes DOM nodes that never represent rendered page content from the UiNode tree. */
function isNonRenderableTechnicalElement(node: WebsiteObservedNode): boolean {
  return new Set(['base', 'link', 'meta', 'script', 'style', 'template', 'title']).has(
    node.dom.tagName.toLowerCase(),
  );
}

/*** Tests whether a source reference participates in a parent-reference cycle. */
function isCyclicSourceRef(
  node: WebsiteObservedNode,
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
): boolean {
  const visitedSourceRefs = new Set<string>();
  let currentSourceRef: string | null = node.sourceRef;
  while (currentSourceRef !== null) {
    if (visitedSourceRefs.has(currentSourceRef)) return currentSourceRef === node.sourceRef;
    visitedSourceRefs.add(currentSourceRef);
    currentSourceRef = nodesBySourceRef.get(currentSourceRef)?.parentSourceRef ?? null;
  }
  return false;
}

/*** Tests whether already emitted recognitions retain a source reference. */
function containsSourceRef(
  recognitions: readonly RecognizedTreeNode[],
  sourceRef: string,
): boolean {
  return recognitions.some((recognition) =>
    recognition.nodes.some((node) => node.sourceRefs.includes(sourceRef)),
  );
}
