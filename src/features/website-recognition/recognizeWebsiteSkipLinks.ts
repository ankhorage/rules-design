import type {
  WebsiteNodeObservation,
  WebsiteObservedNode,
  WebsitePageObservation,
  WebsitePageRecognition,
  WebsiteSkipLinkEvidence,
  WebsiteSkipLinkRecognition,
} from '@ankhorage/contracts/website';

/*** Recognizes only source-proven, page-local skip links without assigning them site-chrome ownership. */
export function recognizeWebsiteSkipLinks(
  observedPage: WebsitePageObservation,
  recognizedPage: WebsitePageRecognition,
): readonly WebsiteSkipLinkRecognition[] {
  const nodesBySourceRef = new Map(observedPage.nodes.map((node) => [node.sourceRef, node]));
  const recognizedBySourceRef = new Map(
    observedPage.nodes.flatMap((node) => {
      const recognized = recognizedPage.nodes.find((candidate) =>
        candidate.sourceRefs.includes(sourceIdentity(observedPage.id, node.sourceRef)),
      );
      return recognized === undefined ? [] : [[node.sourceRef, recognized] as const];
    }),
  );
  return observedPage.nodes.flatMap((node) => {
    const target = skipLinkTarget(node, observedPage, nodesBySourceRef);
    const recognized = recognizedBySourceRef.get(node.sourceRef);
    if (
      target === null ||
      recognized?.componentType !== 'Link' ||
      !isFocusable(node) ||
      !isLeadingFocusable(node, observedPage.nodes, nodesBySourceRef)
    )
      return [];
    const evidence = hiddenUntilFocusEvidence(node, observedPage, nodesBySourceRef);
    if (evidence === null) return [];
    return [
      {
        evidence,
        id: JSON.stringify(['skip-link', observedPage.id, node.sourceRef]),
        nodeId: recognized.id,
        sourceRef: node.sourceRef,
        targetSourceRef: target.sourceRef,
      },
    ];
  });
}

/*** Resolves one native anchor to its evidenced or uniquely identifiable content landmark. */
function skipLinkTarget(
  node: WebsiteObservedNode,
  page: WebsitePageObservation,
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
): null | WebsiteObservedNode {
  if (!isFocusableAnchor(node)) return null;
  const link = node.links.find((candidate) => candidate.sourceRef === node.sourceRef);
  if (link === undefined) return null;
  const fragment = sameDocumentFragment(link.url, page.url);
  if (fragment === null) return null;
  const targets = [...nodesBySourceRef.values()].filter(
    (candidate) => candidate.dom.attributes.id === fragment,
  );
  const [target] = targets;
  if (targets.length === 1 && isContentLandmark(target)) return target;
  if (targets.length === 1) return uniqueContainedContentLandmark(target, nodesBySourceRef);
  // A missing fragment target does not turn a fully evidenced leading, focus-retaining link into
  // ordinary content when the document exposes exactly one semantic destination for migration.
  return targets.length === 0 ? uniqueContentLandmark(nodesBySourceRef) : null;
}

/*** Returns the sole content landmark structurally contained by an identified fragment target. */
function uniqueContainedContentLandmark(
  target: WebsiteObservedNode,
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
): null | WebsiteObservedNode {
  const landmarks = [...nodesBySourceRef.values()].filter(
    (candidate) =>
      isContentLandmark(candidate) && isDescendantOf(candidate, target, nodesBySourceRef),
  );
  const [landmark] = landmarks;
  return landmarks.length === 1 ? landmark : null;
}

/*** Confirms source-backed containment without trusting source-reference naming or malformed cycles. */
function isDescendantOf(
  node: WebsiteObservedNode,
  ancestor: WebsiteObservedNode,
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
  seen: ReadonlySet<string> = new Set([node.sourceRef]),
): boolean {
  if (node.parentSourceRef === ancestor.sourceRef) return true;
  if (node.parentSourceRef === null || seen.has(node.parentSourceRef)) return false;
  const parent = nodesBySourceRef.get(node.parentSourceRef);
  return parent === undefined
    ? false
    : isDescendantOf(parent, ancestor, nodesBySourceRef, new Set([...seen, parent.sourceRef]));
}

/*** Returns the sole source content landmark without relying on its id or link text. */
function uniqueContentLandmark(
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
): null | WebsiteObservedNode {
  const landmarks = [...nodesBySourceRef.values()].filter(isContentLandmark);
  const [landmark] = landmarks;
  return landmarks.length === 1 ? landmark : null;
}

/*** Accepts only fragment navigation that retains the exact current document location. */
function sameDocumentFragment(url: string, pageUrl: string): null | string {
  try {
    const target = new URL(url);
    const page = new URL(pageUrl);
    if (
      target.origin !== page.origin ||
      target.pathname !== page.pathname ||
      target.search !== page.search ||
      target.hash.length <= 1
    )
      return null;
    return decodeURIComponent(target.hash.slice(1));
  } catch {
    return null;
  }
}

/*** Limits targets to the page's content landmark instead of treating arbitrary anchors as skip destinations. */
function isContentLandmark(node: WebsiteObservedNode): boolean {
  return (
    node.dom.tagName.toLowerCase() === 'main' ||
    node.dom.attributes.role === 'main' ||
    node.observations.some((observation) => observation.semanticAttributes?.role === 'main')
  );
}

/*** Requires that the anchor is the first observed keyboard-focusable element in complete DOM order. */
function isLeadingFocusable(
  node: WebsiteObservedNode,
  nodes: readonly WebsiteObservedNode[],
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
): boolean {
  const candidateOrder = domOrder(node, nodesBySourceRef);
  return (
    candidateOrder !== null &&
    !nodes.some((candidate) => {
      const order = domOrder(candidate, nodesBySourceRef);
      return order !== null && isFocusable(candidate) && precedes(order, candidateOrder);
    })
  );
}

/*** Identifies native and explicit keyboard focusability from observed DOM semantics only. */
function isFocusable(node: WebsiteObservedNode): boolean {
  if (Object.hasOwn(node.dom.attributes, 'disabled') || hasNegativeTabIndex(node)) return false;
  const tagName = node.dom.tagName.toLowerCase();
  return (
    isFocusableAnchor(node) ||
    ['button', 'input', 'select', 'summary', 'textarea'].includes(tagName) ||
    (Object.hasOwn(node.dom.attributes, 'tabindex') && Number(node.dom.attributes.tabindex) >= 0)
  );
}

/*** Rejects observed candidates removed from sequential keyboard navigation by any negative tabindex. */
function hasNegativeTabIndex(node: WebsiteObservedNode): boolean {
  const { attributes } = node.dom;
  return Object.hasOwn(attributes, 'tabindex') && Number(attributes.tabindex) < 0;
}

/*** Requires a native anchor with its own observed hyperlink before treating it as focusable. */
function isFocusableAnchor(node: WebsiteObservedNode): boolean {
  return (
    node.dom.tagName.toLowerCase() === 'a' &&
    node.links.some((link) => link.sourceRef === node.sourceRef)
  );
}

/*** A node's child-index path below the first ancestor that provenance can resolve. */
interface DomOrder {
  readonly path: readonly number[];
  /** The unobserved parent reference the path starts under, or null when the tree root was observed. */
  readonly root: null | string;
}

/*** Builds a comparable child-index path, treating an unobserved parent as the shared root of its children. */
function domOrder(
  node: WebsiteObservedNode,
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
  seen: ReadonlySet<string> = new Set([node.sourceRef]),
): DomOrder | null {
  if (node.parentSourceRef === null) return { path: [node.dom.childIndex], root: null };
  if (seen.has(node.parentSourceRef)) return null;
  const parent = nodesBySourceRef.get(node.parentSourceRef);
  // The scraper observes the elements below `body`, so the document wrapper itself has no node.
  if (parent === undefined) return { path: [node.dom.childIndex], root: node.parentSourceRef };
  const above = domOrder(parent, nodesBySourceRef, new Set([...seen, parent.sourceRef]));
  return above === null ? null : { path: [...above.path, node.dom.childIndex], root: above.root };
}

/*** Decides that one position may come first, treating positions under different roots as incomparable. */
function precedes(left: DomOrder, right: DomOrder): boolean {
  return left.root !== right.root || compareDomOrder(left.path, right.path) < 0;
}

/*** Compares source-backed DOM paths lexicographically without depending on source-ref text. */
function compareDomOrder(left: readonly number[], right: readonly number[]): number {
  for (const [index, leftValue] of left.entries()) {
    const rightValue = right.at(index);
    if (rightValue === undefined) return 1;
    const difference = leftValue - rightValue;
    if (difference !== 0) return difference;
  }
  return left.length - right.length;
}

/*** Verifies that the link stays keyboard-focusable but visually hidden in every resting observation. */
function hiddenUntilFocusEvidence(
  node: WebsiteObservedNode,
  page: WebsitePageObservation,
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
): null | readonly [WebsiteSkipLinkEvidence, ...WebsiteSkipLinkEvidence[]] {
  const focusStateIds = new Set(
    page.states.filter((state) => /focus/iu.test(state.name)).map((state) => state.id),
  );
  const resting = node.observations.filter(
    (observation) =>
      !focusStateIds.has(observation.stateId) && observation.availability.status === 'available',
  );
  if (
    resting.length === 0 ||
    hasFocusExcludingAttribute(node) ||
    !resting.every(
      (observation) =>
        isVisuallyHiddenButFocusable(observation) &&
        isReachableThroughAncestors(node, observation, nodesBySourceRef),
    )
  )
    return null;
  const focused = node.observations.filter((observation) => focusStateIds.has(observation.stateId));
  // The published scraper observes no focus state, so a link that is hidden by a focus-retaining
  // technique in every resting observation is still verified; only an observed focus state that
  // keeps it hidden contradicts the classification.
  if (focused.length === 0) return ['leading-focusable', 'landmark-target'];
  const revealed = focused.some(
    (focus) =>
      isVisible(focus) && resting.some((initial) => initial.viewportId === focus.viewportId),
  );
  return revealed ? ['leading-focusable', 'landmark-target', 'visually-hidden-until-focus'] : null;
}

/*** Rejects `hidden` and `inert` elements, which leave sequential keyboard navigation without any CSS. */
function hasFocusExcludingAttribute(node: WebsiteObservedNode): boolean {
  return (
    Object.hasOwn(node.dom.attributes, 'hidden') || Object.hasOwn(node.dom.attributes, 'inert')
  );
}

/*** Requires every observed ancestor to be measured and rendered, since `display: none` removes its subtree from focus. */
function isReachableThroughAncestors(
  node: WebsiteObservedNode,
  observation: WebsiteNodeObservation,
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
): boolean {
  const walk = (current: WebsiteObservedNode, seen: ReadonlySet<string>): boolean => {
    if (current.parentSourceRef === null || seen.has(current.parentSourceRef)) return true;
    const parent = nodesBySourceRef.get(current.parentSourceRef);
    if (parent === undefined) return true;
    if (hasFocusExcludingAttribute(parent)) return false;
    const matching = parent.observations.find(
      (candidate) =>
        candidate.viewportId === observation.viewportId &&
        candidate.stateId === observation.stateId &&
        candidate.availability.status === 'available',
    );
    if (matching?.css == null || matching.css.display === 'none') return false;
    return walk(parent, new Set([...seen, parent.sourceRef]));
  };
  return walk(node, new Set([node.sourceRef]));
}

/*** Accepts a measured clipped, tiny, off-canvas or transparent box that remains in keyboard navigation. */
function isVisuallyHiddenButFocusable(observation: WebsiteNodeObservation): boolean {
  return (
    observation.availability.status === 'available' &&
    observation.css !== null &&
    observation.rect !== null &&
    !removesFromFocus(observation.css) &&
    isHidden(observation)
  );
}

/*** Identifies measured CSS that makes an element non-focusable, unlike clipping, size, position or opacity. */
function removesFromFocus(css: NonNullable<WebsiteNodeObservation['css']>): boolean {
  return css.display === 'none' || css.visibility === 'hidden' || css.visibility === 'collapse';
}

/*** Requires a measured box that is not visually absent, so visibility and hiding never overlap. */
function isVisible(observation: WebsiteObservedNode['observations'][number]): boolean {
  return (
    observation.availability.status === 'available' &&
    observation.css !== null &&
    observation.rect !== null &&
    !isHidden(observation)
  );
}

/*** Recognizes only measured CSS or geometry conditions that make the observed box visually absent. */
function isHidden(observation: WebsiteObservedNode['observations'][number]): boolean {
  return (
    observation.availability.status === 'available' &&
    observation.css !== null &&
    (observation.rect === null ||
      observation.rect.width <= 1 ||
      observation.rect.height <= 1 ||
      observation.rect.x + observation.rect.width <= 0 ||
      observation.rect.y + observation.rect.height <= 0 ||
      observation.css.display === 'none' ||
      observation.css.visibility === 'hidden' ||
      observation.css.visibility === 'collapse' ||
      observation.css.opacity === '0')
  );
}

/*** Uses the public page-qualified source identity required by the recognition document. */
function sourceIdentity(pageId: string, sourceRef: string): string {
  return JSON.stringify([pageId, sourceRef]);
}
