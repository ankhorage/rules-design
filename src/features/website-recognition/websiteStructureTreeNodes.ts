import type { WebsiteObservedNode, WebsiteRecognizedProp } from '@ankhorage/contracts/website';

import type { RecognizedTreeNode } from './recognizeWebsiteStructure.js';
import type { SurfaceBreakpoint } from './websiteResponsiveCondition.js';
import { componentCandidatesForObservation } from './websiteStructureCompositeProps.js';
import { websiteStructureMixedContent } from './websiteStructureMixedContent.js';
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
  breakpoints: ReadonlyMap<string, SurfaceBreakpoint>,
  renderable = true,
): RecognizedTreeNode {
  const unresolved = componentType === 'Unknown';
  const recognizedNode = {
    componentType,
    confidence: confidenceFor(componentType),
    id: node.sourceRef,
    props: [...props, ...mixedContentOrderProps(node, sourceChildren)],
    responsive: responsiveProps(node, componentType),
    sourceRefs,
    status: unresolved ? 'unresolved' : 'recognized',
    unresolved: unresolved ? { reason: unresolvedReason, sourceRefs } : null,
  } as const;
  return {
    node: recognizedNode,
    nodes: [recognizedNode, ...children.flatMap((child) => child.nodes)],
    uiNodes: renderable
      ? assembleWebsiteStructureUiNode(node, componentType, sourceChildren, children, breakpoints)
      : [],
  };
}

/*** Retains the absence of complete direct-text and element order evidence without discarding captured content. */
function mixedContentOrderProps(
  node: WebsiteObservedNode,
  sourceChildren: readonly WebsiteObservedNode[],
): readonly WebsiteRecognizedProp[] {
  const content = websiteStructureMixedContent(node, sourceChildren);
  return content.exact
    ? []
    : [
        {
          name: 'mixedContentOrder',
          originalValues: ['uncertain'],
          value: 'uncertain',
        },
      ];
}

/*** Retains each measured responsive component override in the published recognition contract. */
function responsiveProps(node: WebsiteObservedNode, componentType: string) {
  return node.observations.flatMap((observation) => {
    if (observation.availability.status !== 'available') return [];
    const props = componentCandidatesForObservation(node, componentType, observation);
    return Object.keys(props).length === 0
      ? []
      : [
          {
            props: Object.entries(props).map(([name, value]) => ({
              name,
              originalValues: [value],
              value,
            })),
            viewportId: observation.viewportId,
          },
        ];
  });
}

/*** Assigns bounded confidence from the evidence class rather than an aesthetic assessment. */
function confidenceFor(componentType: string): number {
  if (componentType === 'Unknown') return 0;
  if (componentType === 'Grid' || componentType === 'Flex') return 0.98;
  if (componentType === 'Card') return 0.9;
  if (componentType === 'Container') return 0.8;
  return 1;
}
