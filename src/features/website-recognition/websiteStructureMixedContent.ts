import type { WebsiteLink, WebsiteObservedNode } from '@ankhorage/contracts/website';

/*** Reconstructs captured direct text and inline elements in one DOM child sequence without using node-local offsets globally. */
export function websiteStructureMixedContent(
  node: WebsiteObservedNode,
  descendants: readonly WebsiteObservedNode[],
): WebsiteStructureMixedContent {
  return mixedContentFor(node, childrenByParent(descendants));
}

interface WebsiteStructureMixedContent {
  readonly exact: boolean;
  readonly html: string;
  readonly inlineLinks: readonly WebsiteStructureInlineLink[];
  readonly segments: readonly WebsiteStructureTextSegment[];
  readonly text: string;
}

interface WebsiteStructureTextSegment {
  readonly id: string;
  readonly link: undefined | WebsiteLink;
  readonly linkNode: undefined | WebsiteObservedNode;
  readonly node: WebsiteObservedNode;
  readonly text: string;
}

interface WebsiteStructureInlineLink {
  readonly href: string;
  readonly sourceRef: string;
  readonly text: string;
}

type MixedContentPart =
  | {
      readonly id: string;
      readonly kind: 'element';
      readonly node: WebsiteObservedNode;
      readonly position: number | undefined;
    }
  | {
      readonly id: string;
      readonly kind: 'text';
      readonly position: number | undefined;
      readonly text: string;
    };

/*** Groups the supplied recursive descendants by their observed direct parent. */
function childrenByParent(
  descendants: readonly WebsiteObservedNode[],
): ReadonlyMap<string, readonly WebsiteObservedNode[]> {
  return descendants.reduce<ReadonlyMap<string, readonly WebsiteObservedNode[]>>(
    (children, descendant) => {
      if (descendant.parentSourceRef === null) return children;
      return new Map(children).set(descendant.parentSourceRef, [
        ...(children.get(descendant.parentSourceRef) ?? []),
        descendant,
      ]);
    },
    new Map(),
  );
}

/*** Recursively reconstructs one element's direct text nodes and child elements. */
function mixedContentFor(
  node: WebsiteObservedNode,
  children: ReadonlyMap<string, readonly WebsiteObservedNode[]>,
  inheritedLink: undefined | WebsiteLink = undefined,
  inheritedLinkNode: undefined | WebsiteObservedNode = undefined,
): WebsiteStructureMixedContent {
  const link = node.dom.tagName.toLowerCase() === 'a' ? node.links.at(0) : inheritedLink;
  const linkNode =
    node.dom.tagName.toLowerCase() === 'a' && link !== undefined ? node : inheritedLinkNode;
  const childContent = (children.get(node.sourceRef) ?? []).map((child) => ({
    content: mixedContentFor(child, children, link, linkNode),
    node: child,
  }));
  const parts = [
    ...node.textRuns.map((run, index) => ({
      id: `${node.sourceRef}:text:${index}`,
      kind: 'text' as const,
      position: run.domChildIndex,
      text: run.text,
    })),
    ...childContent.map(({ node: child }) => ({
      id: child.sourceRef,
      kind: 'element' as const,
      node: child,
      position: child.dom.domChildIndex,
    })),
  ];
  const exact = hasExactOrder(
    parts,
    childContent.map(({ content }) => content),
  );
  const ordered = exact ? orderedParts(parts) : fallbackParts(node, childContent);
  return {
    exact,
    html: ordered.map((part) => htmlFor(part, childContent)).join(''),
    inlineLinks: ordered.flatMap((part) => inlineLinksFor(part, childContent)),
    segments: ordered.flatMap((part) => segmentsFor(part, childContent, node, link, linkNode)),
    text: ordered.map((part) => textFor(part, childContent)).join(''),
  };
}

/*** Accepts positions only when they establish one unique sequence for every direct mixed child. */
function hasExactOrder(
  parts: readonly MixedContentPart[],
  childContent: readonly WebsiteStructureMixedContent[],
): boolean {
  const textParts = parts.filter((part) => part.kind === 'text');
  const elementParts = parts.filter((part) => part.kind === 'element');
  if (textParts.length === 0) return childContent.every((content) => content.exact);
  if (elementParts.length === 0 && textParts.length < 2)
    return childContent.every((content) => content.exact);
  const positions = parts.map((part) => part.position);
  return (
    positions.every(isDomChildIndex) &&
    new Set(positions).size === positions.length &&
    childContent.every((content) => content.exact)
  );
}

/*** Narrows one optional capture position to a valid DOM child index. */
function isDomChildIndex(position: number | undefined): position is number {
  return typeof position === 'number' && Number.isInteger(position) && position >= 0;
}

/*** Sorts only direct DOM children with published shared DOM child positions. */
function orderedParts(parts: readonly MixedContentPart[]): readonly MixedContentPart[] {
  return [...parts].toSorted((left, right) => (left.position ?? 0) - (right.position ?? 0));
}

/*** Preserves every captured value in source hierarchy order when exact mixed ordering was not observed. */
function fallbackParts(
  node: WebsiteObservedNode,
  childContent: readonly {
    readonly content: WebsiteStructureMixedContent;
    readonly node: WebsiteObservedNode;
  }[],
): readonly MixedContentPart[] {
  return [
    ...node.textRuns.map((run, index) => ({
      id: `${node.sourceRef}:text:${index}`,
      kind: 'text' as const,
      position: run.domChildIndex,
      text: run.text,
    })),
    ...childContent
      .toSorted((left, right) => left.node.dom.childIndex - right.node.dom.childIndex)
      .map(({ node: child }) => ({
        id: child.sourceRef,
        kind: 'element' as const,
        node: child,
        position: child.dom.domChildIndex,
      })),
  ];
}

/*** Reads the reconstructed plain text for one direct mixed-content part. */
function textFor(
  part: MixedContentPart,
  childContent: readonly {
    readonly content: WebsiteStructureMixedContent;
    readonly node: WebsiteObservedNode;
  }[],
): string {
  if (part.kind === 'text') return part.text;
  if (part.node.dom.tagName.toLowerCase() === 'br') return '\n';
  return childContent.find(({ node }) => node === part.node)?.content.text ?? '';
}

/*** Retains each source-backed text portion so Heading can render formatted Text children in order. */
function segmentsFor(
  part: MixedContentPart,
  childContent: readonly {
    readonly content: WebsiteStructureMixedContent;
    readonly node: WebsiteObservedNode;
  }[],
  owner: WebsiteObservedNode,
  link: undefined | WebsiteLink,
  linkNode: undefined | WebsiteObservedNode,
): readonly WebsiteStructureTextSegment[] {
  if (part.kind === 'text') return [{ id: part.id, link, linkNode, node: owner, text: part.text }];
  if (part.node.dom.tagName.toLowerCase() === 'br')
    return [{ id: `${part.node.sourceRef}:break`, link, linkNode, node: part.node, text: '\n' }];
  return childContent.find(({ node }) => node === part.node)?.content.segments ?? [];
}

/*** Reads the supported portable HTML for one direct mixed-content part. */
function htmlFor(
  part: MixedContentPart,
  childContent: readonly {
    readonly content: WebsiteStructureMixedContent;
    readonly node: WebsiteObservedNode;
  }[],
): string {
  if (part.kind === 'text') return escapeHtml(part.text);
  const content = childContent.find(({ node }) => node === part.node)?.content.html ?? '';
  return inlineHtml(part.node, content);
}

/*** Retains inline-link source identities in semantic order so their recognition evidence remains addressable. */
function inlineLinksFor(
  part: MixedContentPart,
  childContent: readonly {
    readonly content: WebsiteStructureMixedContent;
    readonly node: WebsiteObservedNode;
  }[],
): readonly WebsiteStructureInlineLink[] {
  if (part.kind === 'text') return [];
  const content = childContent.find(({ node }) => node === part.node)?.content;
  const descendants = content?.inlineLinks ?? [];
  const link = part.node.links.at(0);
  if (part.node.dom.tagName.toLowerCase() !== 'a' || link === undefined) return descendants;
  return [{ href: link.url, sourceRef: link.sourceRef, text: content?.text ?? '' }, ...descendants];
}

/*** Renders direct inline semantics that the RichText HTML value can represent completely. */
function inlineHtml(node: WebsiteObservedNode, content: string): string {
  const tagName = node.dom.tagName.toLowerCase();
  if (tagName === 'br') return '<br>';
  if (tagName === 'a') {
    const link = node.links.at(0);
    return link === undefined ? content : `<a href="${escapeHtml(link.url)}">${content}</a>`;
  }
  const tag = inlineFormattingTag(node, tagName);
  return tag === null ? content : `<${tag}>${content}</${tag}>`;
}

/*** Maps observed tag and computed emphasis evidence to one supported RichText formatting tag. */
function inlineFormattingTag(node: WebsiteObservedNode, tagName: string): null | string {
  const css = node.observations.find((item) => item.availability.status === 'available')?.css;
  if (tagName === 'strong' || tagName === 'b' || css?.fontWeight === 'bold') return 'strong';
  if (tagName === 'em' || tagName === 'i' || css?.fontStyle === 'italic') return 'em';
  return tagName === 'u' || css?.textDecoration.includes('underline') ? 'u' : null;
}

/*** Escapes captured text and attribute values before embedding them in portable RichText HTML. */
function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
