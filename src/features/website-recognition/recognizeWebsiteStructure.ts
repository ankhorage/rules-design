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
import { websiteStructureConcealedChildren } from './websiteStructureConcealedChildren.js';
import { websiteStructureEvidence } from './websiteStructureEvidence.js';
import { websiteStructureNotDisplayedType } from './websiteStructureNotDisplayedType.js';
import {
  containsSourceRef,
  createChildNodesByParent,
  isCyclicSourceRef,
  isNonRenderableTechnicalElement,
  sourceDescendants,
} from './websiteStructureSourceIndex.js';
import { createWebsiteStructureTreeNode } from './websiteStructureTreeNodes.js';
import { websiteStructureUnrenderedNodes } from './websiteStructureUnrenderedNodes.js';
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
  readonly unrendered: ReturnType<typeof websiteStructureUnrenderedNodes>;
}
/*** Records the state which the UI tree can only state as a fixed gate. */
const concealedState = {
  name: 'unresolved:visibility',
  originalValues: ['none'],
  value: {
    code: 'not-displayed-in-any-capture',
    message:
      'display: none in every captured viewport and state. A script may display it; the UI tree cannot express when, so View.when keeps it concealed.',
  },
};

/*** Derives the page-wide facts once before the source traversal. */
function pageContext(page: WebsitePageObservation): PageContext {
  return {
    breakpoints: websiteViewportBreakpoints(page.viewports),
    unrendered: websiteStructureUnrenderedNodes(page),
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
      children: pageRootChildren(allRecognitions, context.unrendered.concealed).map((child) =>
        websiteStructureBackgroundImageProjection(child, nodesBySourceRef, page.assets),
      ),
      id: `${page.id}:root`,
      type: 'View',
    },
    url: page.url,
  };
}

/*** Adds one renderable View grouping without projecting observed landmarks as components. */
function pageRootChildren(
  recognitions: readonly RecognizedTreeNode[],
  concealed: ReadonlySet<string>,
): UiNode[] {
  return groupPageContentAsView(
    websiteStructureConcealedChildren(
      'View',
      recognitions.flatMap((recognition) => recognition.uiNodes),
      concealed,
    ),
  );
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
  const { concealed, notDisplayed, omitted, tabPanels } = context.unrendered;
  const componentType =
    cyclic || omitted.has(node.sourceRef)
      ? 'Unknown'
      : notDisplayed.has(node.sourceRef)
        ? websiteStructureNotDisplayedType(node, parent, tabPanels.has(node.sourceRef))
        : recognizeWebsiteStructureComponentType(node, parent, childNodesByParent);
  const props = [
    ...recognizeWebsiteStructureProps(node),
    ...(concealed.has(node.sourceRef) ? [concealedState] : []),
  ];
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
        : notDisplayed.has(node.sourceRef)
          ? 'Source node is never displayed in the captures: display: none on it or an ancestor.'
          : websiteStructureEvidence(node).availableObservation === null
            ? 'No available rendered observation exists for this source node.'
            : 'Visible source node has no canonical component mapping.'),
    { breakpoints: context.breakpoints, concealed },
    renderable && !omitted.has(node.sourceRef),
  );
}
