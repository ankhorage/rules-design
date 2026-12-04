import type { UiNode } from '@ankhorage/contracts';
import type {
  WebsiteObservationDocument,
  WebsiteObservedNode,
  WebsitePageObservation,
  WebsitePageRecognition,
  WebsiteRecognizedNode,
} from '@ankhorage/contracts/website';
import { evaluateRules } from '@ankhorage/rules';

import { createWebsiteRecognitionRuleSet } from './createWebsiteRecognitionRuleSet.js';
import { canonicalComponentType, isIcon } from './websiteStructureClassification.js';
import { recognizeWebsiteStructureProps } from './recognizeWebsiteStructureProps.js';
import { websiteStructureEvidence } from './websiteStructureEvidence.js';
import { recognizeWebsiteStructureSemanticComponentType } from './websiteStructureSemantics.js';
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
  readonly uiNode: UiNode;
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
  return groupPageContentAsView(recognitions.map((recognition) => recognition.uiNode));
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
  if (
    !isCyclicSourceRef(node, nodesBySourceRef) &&
    websiteStructureEvidence(node, children).isTransparentWrapper
  ) {
    return children.flatMap((child) =>
      recognizeTreeNode(
        child,
        nodesBySourceRef,
        childNodesByParent,
        effectiveParentSourceRef,
        [...inheritedSourceRefs, node.sourceRef],
        [...ancestorSourceRefs, node.sourceRef],
      ),
    );
  }
  const childRecognitions = children.flatMap((child) =>
    recognizeTreeNode(
      child,
      nodesBySourceRef,
      childNodesByParent,
      node.sourceRef,
      [],
      [...ancestorSourceRefs, node.sourceRef],
    ),
  );
  return [
    createRecognizedTreeNode(
      node,
      nodesBySourceRef.get(effectiveParentSourceRef ?? '') ?? null,
      childNodesByParent,
      nodesBySourceRef,
      inheritedSourceRefs,
      childRecognitions,
    ),
  ];
}

/*** Combines component classification, source lineage, and child mappings into one canonical node. */
function createRecognizedTreeNode(
  node: WebsiteObservedNode,
  parent: WebsiteObservedNode | null,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
  inheritedSourceRefs: readonly string[],
  children: readonly RecognizedTreeNode[],
): RecognizedTreeNode {
  const cyclic = isCyclicSourceRef(node, nodesBySourceRef);
  const componentType = cyclic
    ? 'Unknown'
    : recognizeComponentType(node, parent, childNodesByParent);
  const props = recognizeWebsiteStructureProps(node);
  return createWebsiteStructureTreeNode(
    node,
    componentType,
    [...inheritedSourceRefs, node.sourceRef],
    props,
    children,
    cyclic
      ? 'Source hierarchy contains a cycle.'
      : websiteStructureEvidence(node).availableObservation === null
        ? 'No available rendered observation exists for this source node.'
        : 'Visible source node has no canonical component mapping.',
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

/*** Maps observed DOM semantics and measured layout traits to already representable UI components. */
function recognizeComponentType(
  node: WebsiteObservedNode,
  parent: WebsiteObservedNode | null,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
): string {
  const observation = websiteStructureEvidence(node).availableObservation;
  if (observation === null) return 'Unknown';
  const semanticType = recognizeWebsiteStructureSemanticComponentType(node, parent);
  if (semanticType !== null) return canonicalComponentType(semanticType);
  const { css } = observation;
  if (css === null) return 'Unknown';
  if (websiteStructureEvidence(node).hasDividerEvidence) return canonicalComponentType('Divider');
  const descendants = descendantNodes(node, childNodesByParent);
  if (isTabs(node, descendants)) return canonicalComponentType('Tabs');
  if (isAccordion(node, descendants)) return canonicalComponentType('Accordion');
  if (isAccordionItem(node, descendants)) return canonicalComponentType('AccordionItem');
  if (isAvatar(node, descendants)) return canonicalComponentType('Avatar');
  if (isIcon(node)) return canonicalComponentType('Icon');
  if (isHero(node, descendants)) return canonicalComponentType('Hero');
  if (isSectionHeader(node, descendants)) return canonicalComponentType('SectionHeader');
  if (isProductCard(node, parent, childNodesByParent, descendants))
    return canonicalComponentType('ProductCard');
  if (isMetricCard(node, parent, childNodesByParent, descendants))
    return canonicalComponentType('MetricCard');
  if (isCard(node, parent, childNodesByParent)) return canonicalComponentType('Card');
  if (css.display.includes('grid')) return canonicalComponentType('Grid');
  return websiteStructureEvidence(node).hasVisualRole ? canonicalComponentType('View') : 'Unknown';
}

/*** Collects a source node's descendants in DOM order without traversing a malformed cycle twice. */
function descendantNodes(
  node: WebsiteObservedNode,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
): readonly WebsiteObservedNode[] {
  const visit = (sourceRef: string, visited: ReadonlySet<string>): readonly WebsiteObservedNode[] =>
    (childNodesByParent.get(sourceRef) ?? []).flatMap((child) =>
      visited.has(child.sourceRef)
        ? []
        : [child, ...visit(child.sourceRef, new Set([...visited, child.sourceRef]))],
    );
  return visit(node.sourceRef, new Set([node.sourceRef]));
}

/*** Recognizes a Tabs owner only when both tab-list and panel roles are present below it. */
function isTabs(node: WebsiteObservedNode, descendants: readonly WebsiteObservedNode[]): boolean {
  const roles = [node, ...descendants].map((candidate) => websiteStructureEvidence(candidate).role);
  return roles.includes('tablist') && roles.includes('tabpanel');
}

/*** Recognizes a multi-item Accordion only from semantic details elements with summary controls. */
function isAccordion(
  node: WebsiteObservedNode,
  descendants: readonly WebsiteObservedNode[],
): boolean {
  return (
    [node, ...descendants].filter((candidate) => candidate.dom.tagName.toLowerCase() === 'details')
      .length > 1
  );
}

/*** Recognizes one Accordion item only when native disclosure semantics include a summary. */
function isAccordionItem(
  node: WebsiteObservedNode,
  descendants: readonly WebsiteObservedNode[],
): boolean {
  return (
    node.dom.tagName.toLowerCase() === 'details' &&
    descendants.some((candidate) => candidate.dom.tagName.toLowerCase() === 'summary')
  );
}

/*** Recognizes an Avatar as a circular visible container whose descendant is image media. */
function isAvatar(node: WebsiteObservedNode, descendants: readonly WebsiteObservedNode[]): boolean {
  return (
    websiteStructureEvidence(node).isCircular &&
    descendants.some((candidate) => candidate.media.some((media) => media.kind === 'image'))
  );
}

/*** Recognizes a Hero only from a heading, supporting copy/actions, and media in one visible region. */
function isHero(node: WebsiteObservedNode, descendants: readonly WebsiteObservedNode[]): boolean {
  const evidence = websiteStructureEvidence(node);
  const hasHeading = descendants.some((candidate) => /^h[1-6]$/iu.test(candidate.dom.tagName));
  const hasCopyOrAction = descendants.some(
    (candidate) =>
      candidate.textRuns.length > 0 ||
      candidate.links.length > 0 ||
      candidate.dom.tagName.toLowerCase() === 'button',
  );
  const hasMedia = descendants.some((candidate) => candidate.media.length > 0);
  return evidence.hasVisualRole && hasHeading && hasCopyOrAction && hasMedia;
}

/*** Recognizes a SectionHeader as a compact heading-and-copy grouping without hero media. */
function isSectionHeader(
  node: WebsiteObservedNode,
  descendants: readonly WebsiteObservedNode[],
): boolean {
  const hasHeading = descendants.some((candidate) => /^h[1-6]$/iu.test(candidate.dom.tagName));
  const hasCopy = descendants.some((candidate) =>
    ['p', 'small'].includes(candidate.dom.tagName.toLowerCase()),
  );
  return hasHeading && hasCopy && !descendants.some((candidate) => candidate.media.length > 0);
}

/*** Requires product-specific price and image evidence in addition to the generic Card surface. */
function isProductCard(
  node: WebsiteObservedNode,
  parent: WebsiteObservedNode | null,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  descendants: readonly WebsiteObservedNode[],
): boolean {
  return (
    isCard(node, parent, childNodesByParent) &&
    descendants.some((candidate) => candidate.media.some((media) => media.kind === 'image')) &&
    textFor([node, ...descendants]).some((text) =>
      /(?:\p{Sc}\s*\d|\d[\d.,]*\s*(?:€|\$|£|¥|USD|EUR|CHF))/iu.test(text),
    )
  );
}

/*** Requires a numeric non-price summary inside a Card before recognizing a MetricCard. */
function isMetricCard(
  node: WebsiteObservedNode,
  parent: WebsiteObservedNode | null,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  descendants: readonly WebsiteObservedNode[],
): boolean {
  const text = textFor([node, ...descendants]);
  return (
    isCard(node, parent, childNodesByParent) &&
    !text.some((value) => /(?:\p{Sc}\s*\d|\d[\d.,]*\s*(?:€|\$|£|¥|USD|EUR|CHF))/iu.test(value)) &&
    text.some((value) =>
      /\d(?:[\d.,]*)(?:%|\s*(?:users|visits|sales|orders|items|ms|kb|mb|gb))?\b/iu.test(value),
    )
  );
}

/*** Retains observed text as evidence without assigning source text to a canonical prop. */
function textFor(nodes: readonly WebsiteObservedNode[]): readonly string[] {
  return nodes.flatMap((candidate) => candidate.textRuns.map((run) => run.text));
}

/*** Evaluates the versioned canonical Card rule before committing a primary module type. */
function isCard(
  node: WebsiteObservedNode,
  parent: WebsiteObservedNode | null,
  childNodesByParent: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
): boolean {
  const evaluation = evaluateRules(
    { childNodesByParent, node, parent },
    createWebsiteRecognitionRuleSet().rules,
    { scope: { id: node.sourceRef, kind: 'website-node' } },
  );
  return evaluation.results.some((result) => result.status === 'PASS');
}
