import type { WebsiteObservedNode, WebsiteRecognizedProp } from '@ankhorage/contracts/website';

import type { RecognizedTreeNode } from './recognizeWebsiteStructure.js';
import { assembleWebsiteStructureUiNode } from './websiteStructureProjection.js';

/*** Creates a recognized tree node and retains all descendant source mappings. */
export function createWebsiteStructureTreeNode(
  node: WebsiteObservedNode,
  componentType: string,
  sourceRefs: readonly string[],
  props: readonly WebsiteRecognizedProp[],
  children: readonly RecognizedTreeNode[],
  sourceChildren: readonly WebsiteObservedNode[],
  unresolvedReason: string,
): RecognizedTreeNode {
  const unresolved = componentType === 'Unknown';
  const recognizedNode = {
    componentType,
    confidence: confidenceFor(componentType),
    id: node.sourceRef,
    props,
    responsive: [],
    sourceRefs,
    status: unresolved ? 'unresolved' : 'recognized',
    unresolved: unresolved ? { reason: unresolvedReason, sourceRefs } : null,
  } as const;
  return {
    node: recognizedNode,
    nodes: [recognizedNode, ...children.flatMap((child) => child.nodes)],
    uiNode: assembleWebsiteStructureUiNode(node, componentType, sourceChildren, children),
  };
}

/*** Assigns bounded confidence from the evidence class rather than an aesthetic assessment. */
function confidenceFor(componentType: string): number {
  if (componentType === 'Unknown') return 0;
  if (componentType === 'Grid' || componentType === 'Flex') return 0.98;
  if (componentType === 'Card') return 0.9;
  if (componentType === 'Container') return 0.8;
  return 1;
}
