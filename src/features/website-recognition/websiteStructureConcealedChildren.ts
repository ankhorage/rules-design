import type { UiNode } from '@ankhorage/contracts';
import { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';

/***
 * Conceals never-displayed children through the published `View.when` gate, which keeps their content
 * in the tree without drawing it. A parent which cannot hold a View keeps its identity and its visible
 * children. A part which no View can hold, such as a Tab, stays under the composite which owns it.
 */
export function websiteStructureConcealedChildren(
  parentType: string,
  children: readonly UiNode[],
  concealed: ReadonlySet<string>,
): UiNode[] {
  const isGated = (child: UiNode): boolean =>
    concealed.has(child.id) && accepts('View', child.type);
  const visible = children.filter((child) => !isGated(child));
  if (!accepts(parentType, 'View') && visible.every((child) => accepts(parentType, child.type)))
    return visible;
  return children.map((child) => (isGated(child) ? gate(child) : child));
}

/*** Reads the published composition contract of one component. */
function accepts(parentType: string, childType: string): boolean {
  return Object.values(ZORA_COMPONENT_META).some(
    (component) => component.name === parentType && component.allowedChildren.includes(childType),
  );
}

/*** Gates a View itself, and wraps every other component because only View publishes `when`. */
function gate(node: UiNode): UiNode {
  return node.type === 'View'
    ? { ...node, props: { ...node.props, when: false } }
    : { children: [node], id: `${node.id}#concealed`, props: { when: false }, type: 'View' };
}
