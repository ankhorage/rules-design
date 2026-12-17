import type { UiNode } from '@ankhorage/contracts';
import type { WebsiteObservedNode } from '@ankhorage/contracts/website';

import { websiteStructureSpansContentWidth } from './websiteStructureSpansContentWidth.js';

const FLEX_FILL_TYPES = new Set(['Grid', 'View']);

/*** Gives the only in-flow child of a flex row the full-width share its measured box proves. */
export function websiteStructureFlexFill(
  node: WebsiteObservedNode,
  descendants: readonly WebsiteObservedNode[],
  childNodes: UiNode[],
): UiNode[] {
  const only = soleInFlowChild(node, descendants);
  return only === null || !spansRowContent(node, descendants)
    ? childNodes
    : childNodes.map((child) =>
        child.id === only.sourceRef &&
        FLEX_FILL_TYPES.has(child.type) &&
        child.props?.flex === undefined
          ? { ...child, props: { ...child.props, flex: 1 } }
          : child,
      );
}

/*** Finds the single non-absolute child of a parent whose direct text is only whitespace. */
function soleInFlowChild(
  node: WebsiteObservedNode,
  descendants: readonly WebsiteObservedNode[],
): null | WebsiteObservedNode {
  const children = descendants.filter(
    (child) =>
      child.parentSourceRef === node.sourceRef &&
      child.observations.every(
        (item) => item.css?.position !== 'absolute' && item.css?.position !== 'fixed',
      ),
  );
  const only = children.at(0);
  return children.length === 1 &&
    node.textRuns.every((run) => run.text.trim() === '') &&
    only !== undefined
    ? only
    : null;
}

/*** Requires a flex row whose measured content width the child spans in every shared viewport. */
function spansRowContent(
  node: WebsiteObservedNode,
  descendants: readonly WebsiteObservedNode[],
): boolean {
  const base = node.observations.find((item) => item.css !== null);
  return (
    base?.css?.display.includes('flex') === true &&
    base.css.flexDirection === 'row' &&
    websiteStructureSpansContentWidth(node, descendants)
  );
}
