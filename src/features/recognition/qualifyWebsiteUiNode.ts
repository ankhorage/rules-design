import type { UiNode } from '@ankhorage/contracts';

/*** Rebuilds a UI tree so all node and FontGlyph observation identities agree with its page. */
export function qualifyWebsiteUiNode(
  node: UiNode,
  pageId: string,
  sourceIdentity: (pageId: string, sourceRef: string) => string,
): UiNode {
  const props = qualifyFontGlyphSource(node, pageId, sourceIdentity);
  return {
    ...(node.children === undefined
      ? {}
      : {
          children: node.children.map((child) =>
            qualifyWebsiteUiNode(child, pageId, sourceIdentity),
          ),
        }),
    id: sourceIdentity(pageId, node.id),
    ...(props === undefined ? {} : { props }),
    ...(node.slots === undefined
      ? {}
      : {
          slots: Object.fromEntries(
            Object.entries(node.slots).map(([name, children]) => [
              name,
              children.map((child) => qualifyWebsiteUiNode(child, pageId, sourceIdentity)),
            ]),
          ),
        }),
    type: node.type,
  };
}

/*** Qualifies the explicit FontGlyph observation source without changing its verified font identity. */
function qualifyFontGlyphSource(
  node: UiNode,
  pageId: string,
  sourceIdentity: (pageId: string, sourceRef: string) => string,
): Record<string, unknown> | undefined {
  if (node.type !== 'FontGlyph' || node.props === undefined) return node.props;
  const { observation } = node.props;
  return isSourceObservation(observation)
    ? {
        ...node.props,
        observation: { ...observation, sourceRef: sourceIdentity(pageId, observation.sourceRef) },
      }
    : node.props;
}

/*** Narrows only the source field required to qualify a public FontGlyph observation. */
function isSourceObservation(value: unknown): value is { readonly sourceRef: string } {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    'sourceRef' in value &&
    typeof value.sourceRef === 'string'
  );
}
