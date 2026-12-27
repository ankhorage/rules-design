import type { SerializableValue, UiNode } from '@ankhorage/contracts';
import type {
  WebsiteObservedNode,
  WebsiteRecognizedNode,
  WebsiteRecognizedProp,
} from '@ankhorage/contracts/website';

import type { RecognizedTreeNode } from './recognizeWebsiteStructure.js';
import type { SurfaceBreakpoint } from './websiteResponsiveCondition.js';
import { componentCandidatesForObservation } from './websiteStructureCompositeProps.js';
import { websiteStructureMixedContent } from './websiteStructureMixedContent.js';
import { websiteStructureProgressBoxProps } from './websiteStructureProgressBoxProps.js';
import { websiteStructureProgressColorProps } from './websiteStructureProgressColorProps.js';
import { websiteStructureProgressLabelProps } from './websiteStructureProgressLabelProps.js';
import { assembleWebsiteStructureUiNode } from './websiteStructureProjection.js';
import { websiteStructureViewportColorProps } from './websiteStructureViewportColorProps.js';

/*** Page-wide facts which shape the emitted UI nodes. */
interface PageFacts {
  readonly breakpoints: ReadonlyMap<string, SurfaceBreakpoint>;
  readonly concealed: ReadonlySet<string>;
}

/*** Creates a recognized tree node and retains all descendant source mappings. */
export function createWebsiteStructureTreeNode(
  node: WebsiteObservedNode,
  componentType: string,
  sourceRefs: readonly string[],
  props: readonly WebsiteRecognizedProp[],
  children: readonly RecognizedTreeNode[],
  sourceChildren: readonly WebsiteObservedNode[],
  unresolvedReason: string,
  page: PageFacts,
  renderable = true,
): RecognizedTreeNode {
  const unresolved = componentType === 'Unknown';
  const uiNodes = renderable
    ? assembleWebsiteStructureUiNode(
        node,
        componentType,
        sourceChildren,
        children,
        page.breakpoints,
        page.concealed,
      )
    : [];
  const ownsInlineLinks = uiNodes.some(
    (uiNode) => uiNode.id === node.sourceRef && uiNode.type === 'RichText',
  );
  const colorProps = ownColorProps(node, sourceChildren, uiNodes);
  const recognizedNode = {
    componentType,
    confidence: confidenceFor(componentType),
    id: node.sourceRef,
    props: [...props, ...mixedContentProps(node, sourceChildren, ownsInlineLinks), ...colorProps],
    responsive: responsiveProps(node, componentType),
    sourceRefs,
    status: unresolved ? 'unresolved' : 'recognized',
    unresolved: unresolved ? { reason: unresolvedReason, sourceRefs } : null,
  } as const;
  const descendants = children.flatMap((child) => child.nodes);
  return {
    node: recognizedNode,
    nodes: [
      recognizedNode,
      ...(ownsInlineLinks ? descendants.map(withoutInlineLinks) : descendants),
    ],
    uiNodes,
  };
}

/*** Reads the viewport colors of the UI node which the source node itself emitted. */
function ownColorProps(
  node: WebsiteObservedNode,
  sourceChildren: readonly WebsiteObservedNode[],
  uiNodes: readonly UiNode[],
): readonly WebsiteRecognizedProp[] {
  return uiNodes
    .filter((uiNode) => uiNode.id === node.sourceRef)
    .flatMap((uiNode) => [
      ...websiteStructureViewportColorProps(node, uiNode.type),
      ...(uiNode.type === 'ProgressBar'
        ? [
            ...websiteStructureProgressColorProps(node, sourceChildren),
            ...websiteStructureProgressBoxProps(node),
          ]
        : []),
      ...(uiNode.type === 'ProgressBar' && uiNode.props?.labelPlacement === 'inside'
        ? websiteStructureProgressLabelProps(node, sourceChildren)
        : []),
    ]);
}

/*** Retains mixed-content ordering, and inline-link evidence only on the RichText that renders the links. */
function mixedContentProps(
  node: WebsiteObservedNode,
  sourceChildren: readonly WebsiteObservedNode[],
  ownsInlineLinks: boolean,
): readonly WebsiteRecognizedProp[] {
  const content = websiteStructureMixedContent(node, sourceChildren);
  const inlineLinks = ownsInlineLinks ? inlineLinkValues(content.inlineLinks) : [];
  return [
    ...(content.exact
      ? []
      : [
          {
            name: 'mixedContentOrder',
            originalValues: ['uncertain'],
            value: 'uncertain',
          },
        ]),
    ...(inlineLinks.length === 0
      ? []
      : [
          {
            name: 'inlineLinks',
            originalValues: [inlineLinks],
            value: inlineLinks,
          },
        ]),
  ];
}

/*** Releases a consumed descendant's inline-link evidence to the enclosing RichText that renders it. */
function withoutInlineLinks(node: WebsiteRecognizedNode): WebsiteRecognizedNode {
  return { ...node, props: node.props.filter((prop) => prop.name !== 'inlineLinks') };
}

/*** Converts source-linked inline links to the recognition contract's portable value vocabulary. */
function inlineLinkValues(
  inlineLinks: ReturnType<typeof websiteStructureMixedContent>['inlineLinks'],
): readonly SerializableValue[] {
  return inlineLinks.map(({ href, sourceRef, text }) =>
    Object.fromEntries([
      ['href', href],
      ['sourceRef', sourceRef],
      ['text', text],
    ]),
  );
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
