import type { WebsiteNodeObservation, WebsiteObservedNode } from '@ankhorage/contracts/website';

import { websiteStructureBackgroundImage } from './websiteStructureBackgroundImage.js';

/*** Collects deterministic DOM, accessibility, CSS, media, and content evidence for classification. */
export function websiteStructureEvidence(
  node: WebsiteObservedNode,
  children: readonly WebsiteObservedNode[] = [],
  parent: null | WebsiteObservedNode = null,
): WebsiteStructureEvidence {
  const availableObservation = visibleObservation(node);
  const cardSurfaceReasons = cardSurfaceReasonsForNode(node, parent);
  return {
    accessibleName: accessibleName(node),
    availableObservation,
    cardSurfaceReasons,
    hasCardSurface: cardSurfaceReasons.length > 0,
    hasDividerEvidence: hasDividerEvidence(node),
    hasOnlyMediaKind: (kind) =>
      node.media.length > 0 && node.media.every((media) => media.kind === kind),
    hasVisualRole: availableObservation !== null && hasVisualRole(availableObservation),
    isCircular: availableObservation !== null && isCircular(availableObservation),
    isTransparentWrapper: isTransparentWrapper(node, children),
    role: semanticRole(node),
  };
}

/*** Represents only evidence captured by the published website-observation contract. */
export interface WebsiteStructureEvidence {
  readonly accessibleName: null | string;
  readonly availableObservation: null | WebsiteNodeObservation;
  readonly cardSurfaceReasons: readonly string[];
  readonly hasCardSurface: boolean;
  readonly hasDividerEvidence: boolean;
  readonly hasVisualRole: boolean;
  readonly isCircular: boolean;
  readonly isTransparentWrapper: boolean;
  readonly role: null | string;
  readonly hasOnlyMediaKind: (kind: 'audio' | 'image' | 'video') => boolean;
}

/*** Selects one visible captured box without manufacturing CSS or geometry evidence. */
function visibleObservation(node: WebsiteObservedNode): null | WebsiteNodeObservation {
  return (
    [...node.observations]
      .sort(
        (left, right) =>
          left.viewportId.localeCompare(right.viewportId) ||
          left.stateId.localeCompare(right.stateId),
      )
      .find(isVisibleObservation) ?? null
  );
}

/*** Requires a rendered, non-hidden box before visual evidence can classify a component. */
function isVisibleObservation(observation: WebsiteNodeObservation): boolean {
  return (
    observation.availability.status === 'available' &&
    observation.css !== null &&
    observation.rect !== null &&
    observation.rect.width > 0 &&
    observation.rect.height > 0 &&
    observation.css.display !== 'none' &&
    observation.css.visibility !== 'hidden' &&
    observation.css.visibility !== 'collapse' &&
    observation.css.opacity !== '0'
  );
}

/*** Retains the first explicitly observed ARIA role without inferring one from styling. */
function semanticRole(node: WebsiteObservedNode): null | string {
  const roles = [
    node.dom.attributes.role,
    ...node.observations.map((observation) => observation.semanticAttributes?.role),
  ];
  return roles.find((role): role is string => typeof role === 'string') ?? null;
}

/*** Retains the explicit accessible label used by a control, if one was captured. */
function accessibleName(node: WebsiteObservedNode): null | string {
  const names = [
    node.dom.attributes['aria-label'],
    ...node.observations.map((observation) => observation.semanticAttributes?.['aria-label']),
  ];
  return names.find((name): name is string => typeof name === 'string') ?? null;
}

/*** Requires a visibly distinct owned surface; borders and radius alone do not establish a Card. */
function cardSurfaceReasonsForNode(
  node: WebsiteObservedNode,
  parent: null | WebsiteObservedNode,
): readonly string[] {
  return [
    ...new Set(
      node.observations.flatMap((observation) =>
        isVisibleObservation(observation)
          ? cardSurfaceReasonsForObservation(
              observation,
              parent === null ? null : observationFor(parent, observation),
            )
          : [],
      ),
    ),
  ];
}

/*** Evaluates independent owned-surface signals in one matching viewport and state. */
function cardSurfaceReasonsForObservation(
  observation: WebsiteNodeObservation,
  parentObservation: null | WebsiteNodeObservation,
): readonly string[] {
  const { css } = observation;
  if (css === null) return [];
  return [
    ...(hasVisibleBackground(css.backgroundColor, parentObservation?.css?.backgroundColor ?? null)
      ? ['background-color']
      : []),
    ...(css.backgroundImage !== 'none' ? ['background-image'] : []),
    ...(hasVisibleBoxShadow(css.boxShadow) ? ['box-shadow'] : []),
  ];
}

/*** Finds same-state parent evidence so responsive observations are never mixed. */
function observationFor(
  node: WebsiteObservedNode,
  observation: WebsiteNodeObservation,
): null | WebsiteNodeObservation {
  return (
    node.observations.find(
      (candidate) =>
        candidate.viewportId === observation.viewportId &&
        candidate.stateId === observation.stateId,
    ) ?? null
  );
}

/*** Identifies semantic or measured separator lines without treating ordinary borders as dividers. */
function hasDividerEvidence(node: WebsiteObservedNode): boolean {
  const tagName = node.dom.tagName.toLowerCase();
  return node.observations.some(
    (observation) =>
      isVisibleObservation(observation) &&
      observation.css !== null &&
      observation.rect !== null &&
      hasVisibleBoundary(observation) &&
      (tagName === 'hr' ||
        observation.semanticAttributes?.role === 'separator' ||
        hasDividerGeometry(observation.rect.width, observation.rect.height)),
  );
}

/*** Identifies line geometry with a minimum length and an intentionally narrow cross-axis. */
function hasDividerGeometry(width: number, height: number): boolean {
  const shorterSide = Math.min(width, height);
  const longerSide = Math.max(width, height);
  return shorterSide <= 4 && longerSide >= 16 && longerSide / Math.max(shorterSide, 1) >= 8;
}

/*** Requires a visible fill, shadow, or nontransparent border for a measured divider. */
function hasVisibleBoundary(observation: WebsiteNodeObservation): boolean {
  const { css } = observation;
  return (
    css !== null &&
    (cardSurfaceReasonsForObservation(observation, null).length > 0 ||
      (hasNonZeroCssValue(css.borderWidth) && !isTransparentColor(css.borderColor)))
  );
}

/*** Detects a rendered circular box only when width and height are approximately equal. */
function isCircular(observation: WebsiteNodeObservation): boolean {
  const { css, rect } = observation;
  return (
    css !== null &&
    rect !== null &&
    Math.abs(rect.width - rect.height) <= 1 &&
    /(?:50%|9999px)/u.test(css.borderRadius)
  );
}

/*** Preserves meaningful wrappers and removes only boxless generic wrappers with complete evidence. */
function isTransparentWrapper(
  node: WebsiteObservedNode,
  children: readonly WebsiteObservedNode[],
): boolean {
  const tagName = node.dom.tagName.toLowerCase();
  return (
    websiteStructureBackgroundImage(node) === null &&
    children.length === 1 &&
    node.links.length === 0 &&
    node.media.length === 0 &&
    node.textRuns.length === 0 &&
    semanticRole(node) === null &&
    accessibleName(node) === null &&
    (tagName === 'div' || tagName === 'span') &&
    node.observations.length > 0 &&
    node.observations.every(
      (observation) =>
        observation.availability.status === 'available' &&
        observation.css !== null &&
        !hasVisualRole(observation),
    )
  );
}

/*** Establishes generic View evidence from measured layout or visual surface ownership. */
function hasVisualRole(observation: WebsiteNodeObservation): boolean {
  const { css } = observation;
  return (
    css !== null &&
    (css.display.includes('grid') ||
      css.display.includes('flex') ||
      hasNonZeroEdge(css.padding) ||
      hasNonZeroEdge(css.margin) ||
      hasNonZeroCssValue(css.gap) ||
      hasNonZeroCssValue(css.borderRadius) ||
      hasNonZeroCssValue(css.borderWidth) ||
      css.boxShadow !== 'none' ||
      !isTransparentColor(css.backgroundColor))
  );
}

/*** Checks whether any side of an observed box is nonzero. */
function hasNonZeroEdge(edges: {
  readonly bottom: string;
  readonly left: string;
  readonly right: string;
  readonly top: string;
}): boolean {
  return [edges.top, edges.right, edges.bottom, edges.left].some(hasNonZeroCssValue);
}

/*** Distinguishes known zero CSS literals from a measured nonzero value. */
function hasNonZeroCssValue(value: string): boolean {
  return value !== '0' && value !== '0px' && value !== 'normal' && value !== 'auto';
}

/*** Recognizes transparent computed colors without converting or tokenizing colors. */
function isTransparentColor(value: string): boolean {
  return value === 'transparent' || /^rgba\([^)]*,\s*0\s*\)$/u.test(value);
}

/*** Treats a color as owned only when it differs visibly from the matching parent background. */
function hasVisibleBackground(
  backgroundColor: string,
  parentBackgroundColor: null | string,
): boolean {
  return !isTransparentColor(backgroundColor) && backgroundColor !== parentBackgroundColor;
}

/*** Excludes shadows whose only captured alpha is transparent. */
function hasVisibleBoxShadow(value: string): boolean {
  return value !== 'none' && !/rgba\([^)]*,\s*0\s*\)/u.test(value);
}
