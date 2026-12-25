import type { UiNode } from '@ankhorage/contracts';
import type {
  WebsiteObservationDocument,
  WebsiteObservedNode,
  WebsitePageObservation,
  WebsitePageRecognition,
  WebsiteRecognizedNode,
} from '@ankhorage/contracts/website';

import { recognizeWebsiteStructureProps } from './recognizeWebsiteStructureProps.js';
import {
  type SurfaceBreakpoint,
  websiteViewportBreakpoints,
} from './websiteResponsiveCondition.js';
import { websiteStructureBackgroundImageProjection } from './websiteStructureBackgroundImageProjection.js';
import { recognizeWebsiteStructureComponentType } from './websiteStructureClassification.js';
import { websiteStructureEvidence } from './websiteStructureEvidence.js';
import { websiteStructureHiddenControl } from './websiteStructureHiddenControl.js';
import {
  containsSourceRef,
  createChildNodesByParent,
  isCyclicSourceRef,
  isNonRenderableTechnicalElement,
  sourceDescendants,
} from './websiteStructureSourceIndex.js';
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
  readonly uiNodes: readonly UiNode[];
}
/*** Page-wide facts shared by every step of the source traversal. */
interface PageContext {
  readonly breakpoints: ReadonlyMap<string, SurfaceBreakpoint>;
  readonly hiddenControls: ReadonlySet<string>;
}
/*** Derives the page-wide facts once before the source traversal. */
function pageContext(page: WebsitePageObservation): PageContext {
  return {
    breakpoints: websiteViewportBreakpoints(page.viewports),
    hiddenControls: new Set(
      page.nodes
        .filter((node) => websiteStructureHiddenControl(node, page.viewports))
        .map((node) => node.sourceRef),
    ),
  };
}

/*** Recognizes one page while retaining every source node in the canonical tree or node mapping. */
function recognizePage(page: WebsitePageObservation): WebsitePageRecognition {
  const context = pageContext(page);
  const nodesBySourceRef = new Map(page.nodes.map((node) => [node.sourceRef, node]));
  const childNodesByParent = createChildNodesByParent(page.nodes);
  const rootNodes = page.nodes.filter(
    (node) => node.parentSourceRef === null || !nodesBySourceRef.has(node.parentSourceRef),
  );
  const recognizedNodes = rootNodes.flatMap((node) =>
    recognizeTreeNode(
      node,
      nodesBySourceRef,
      childNodesByParent,
      node.parentSourceRef,
      [],
      [],
      context,
    ),
  );
  const allRecognitions = page.nodes.reduce(
    (recognitions, node) =>
      containsSourceRef(recognitions, node.sourceRef)
        ? recognitions
        : [
            ...recognitions,
            ...recognizeTreeNode(node, nodesBySourceRef, childNodesByParent, null, [], [], context),
          ],
    recognizedNodes,
  );

  return {
    id: page.id,
    nodes: allRecognitions.flatMap((recognition) => recognition.nodes),
    path: page.path,
    root: {
      children: pageRootChildren(allRecognitions).map((child) =>
        websiteStructureBackgroundImageProjection(child, nodesBySourceRef, page.assets),
      ),
      id: `${page.id}:root`,
      type: 'View',
    },
    url: page.url,
  };
}

/*** Adds one renderable View grouping without projecting observed landmarks as components. */
function pageRootChildren(recognitions: readonly RecognizedTreeNode[]): UiNode[] {
  return groupPageContentAsView(recognitions.flatMap((recognition) => recognition.uiNodes));
}

/*** Preserves root DOM order in one generic renderable container. */
function groupPageContentAsView(nodes: readonly UiNode[]): UiNode[] {
  return [{ children: [...nodes], id: 'page:main', type: 'View' }];
}

/*** Recognizes one node and folds transparent wrappers into their meaningful descendants. */
function recognizeTreeNode(
  node: WebsiteObservedNode,
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  effectiveParentSourceRef: null | string,
  inheritedSourceRefs: readonly string[],
  ancestorSourceRefs: readonly string[],
  context: PageContext,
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
      context,
    );
  return recognizeRenderableTreeNode(
    node,
    children,
    nodesBySourceRef,
    childNodesByParent,
    effectiveParentSourceRef,
    inheritedSourceRefs,
    ancestorSourceRefs,
    context,
  );
}

/*** Traverses a visible source node, folding only proven-transparent wrappers. */
function recognizeRenderableTreeNode(
  node: WebsiteObservedNode,
  children: readonly WebsiteObservedNode[],
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  effectiveParentSourceRef: null | string,
  inheritedSourceRefs: readonly string[],
  ancestorSourceRefs: readonly string[],
  context: PageContext,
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
      context,
    );
  }
  const childRecognitions = recognizeChildren(
    children,
    nodesBySourceRef,
    childNodesByParent,
    node.sourceRef,
    [],
    [...ancestorSourceRefs, node.sourceRef],
    context,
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
      context,
    ),
  ];
}

/*** Traverses source children through one explicit effective parent mapping. */
function recognizeChildren(
  children: readonly WebsiteObservedNode[],
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  effectiveParentSourceRef: null | string,
  inheritedSourceRefs: readonly string[],
  ancestorSourceRefs: readonly string[],
  context: PageContext,
): readonly RecognizedTreeNode[] {
  return children.flatMap((child) =>
    recognizeTreeNode(
      child,
      nodesBySourceRef,
      childNodesByParent,
      effectiveParentSourceRef,
      inheritedSourceRefs,
      ancestorSourceRefs,
      context,
    ),
  );
}

/*** Preserves technical source diagnostics while promoting their renderable descendants. */
function recognizeTechnicalNode(
  node: WebsiteObservedNode,
  children: readonly WebsiteObservedNode[],
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  effectiveParentSourceRef: null | string,
  inheritedSourceRefs: readonly string[],
  ancestorSourceRefs: readonly string[],
  context: PageContext,
): readonly RecognizedTreeNode[] {
  const childRecognitions = children.flatMap((child) =>
    recognizeTreeNode(
      child,
      nodesBySourceRef,
      childNodesByParent,
      effectiveParentSourceRef,
      inheritedSourceRefs,
      [...ancestorSourceRefs, node.sourceRef],
      context,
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
      context,
      'Technical DOM element is retained only as source diagnostics.',
      false,
    ),
  ];
}

/*** Combines component classification, source lineage, and child mappings into one canonical node. */
function createRecognizedTreeNode(
  node: WebsiteObservedNode,
  parent: null | WebsiteObservedNode,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
  inheritedSourceRefs: readonly string[],
  sourceChildren: readonly WebsiteObservedNode[],
  children: readonly RecognizedTreeNode[],
  context: PageContext,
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
        : context.hiddenControls.has(node.sourceRef)
          ? 'Button control is hidden by display: none in every captured viewport and state.'
          : websiteStructureEvidence(node).availableObservation === null
            ? 'No available rendered observation exists for this source node.'
            : 'Visible source node has no canonical component mapping.'),
    context.breakpoints,
    renderable && !context.hiddenControls.has(node.sourceRef),
  );
}
