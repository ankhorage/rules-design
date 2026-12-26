import type { SerializableValue } from '@ankhorage/contracts';
import type { WebsiteObservedNode } from '@ankhorage/contracts/website';

import { websiteFontGlyphEvidence } from './websiteFontGlyphEvidence.js';

/*** Keeps leaf component identities when their observed descendants are fully represented by props. */
export function consumesDescendantContent(
  componentType: string,
  props: Readonly<Record<string, SerializableValue>>,
  sourceChildren: readonly WebsiteObservedNode[],
): boolean {
  if (componentType === 'Heading')
    return typeof props.text === 'string' && plainTextPreservesDescendants(sourceChildren);
  if (componentType === 'RichText')
    return typeof props.html === 'string' && richTextPreservesDescendants(sourceChildren);
  if (componentType === 'Link')
    return (
      typeof props.children === 'string' &&
      typeof props.href === 'string' &&
      plainTextPreservesDescendants(
        props.children.trim() === '' ? sourceChildren : withoutUndrawableGlyphs(sourceChildren),
      )
    );
  if (componentType === 'ProgressBar')
    return typeof props.label === 'string' && plainTextPreservesDescendants(sourceChildren);
  if (componentType === 'Hero' || componentType === 'SectionHeader')
    return typeof props.title === 'string' && compositeTextPreservesDescendants(sourceChildren);
  return false;
}

/***
 * Releases `aria-hidden` icon glyphs which no published component can draw, because their evidence
 * differs between captures. A glyph which projects as `FontGlyph` keeps its node, and Link publishes
 * neither children nor an icon to hold it.
 */
function withoutUndrawableGlyphs(
  descendants: readonly WebsiteObservedNode[],
): readonly WebsiteObservedNode[] {
  return descendants.filter(
    (descendant) =>
      descendant.dom.attributes['aria-hidden'] !== 'true' ||
      websiteFontGlyphEvidence(descendant).length < 2 ||
      descendant.links.length > 0 ||
      descendant.media.length > 0 ||
      descendant.textRuns.some((run) => run.text.trim() !== ''),
  );
}

/*** Confirms that composite text props retain all descendant text without suppressing interaction or media. */
function compositeTextPreservesDescendants(descendants: readonly WebsiteObservedNode[]): boolean {
  return descendants.every(
    (descendant) =>
      descendant.media.length === 0 &&
      descendant.links.length === 0 &&
      !hasVerifiedFontGlyph(descendant) &&
      !isActionElement(descendant.dom.tagName) &&
      !isCompositeSemanticLeaf(descendant.dom.tagName),
  );
}

/*** Identifies source leaves whose semantics or inline structure a title-and-description composite cannot retain. */
function isCompositeSemanticLeaf(tagName: string): boolean {
  const tag = tagName.toLowerCase();
  return tag === 'br' || tag === 'a' || /^h[1-6]$/u.test(tag);
}

/*** Confirms that RichText HTML retains every descendant's captured textual content and no media or unrepresentable action. */
function richTextPreservesDescendants(descendants: readonly WebsiteObservedNode[]): boolean {
  return descendants.every(
    (descendant) =>
      descendant.media.length === 0 &&
      !hasVerifiedFontGlyph(descendant) &&
      !isActionElement(descendant.dom.tagName),
  );
}

/*** Confirms that a string-only component retains textual descendants without media or interaction. */
function plainTextPreservesDescendants(descendants: readonly WebsiteObservedNode[]): boolean {
  return descendants.every(
    (descendant) =>
      descendant.media.length === 0 &&
      descendant.links.length === 0 &&
      !hasVerifiedFontGlyph(descendant) &&
      !isActionElement(descendant.dom.tagName),
  );
}

/*** Identifies a verified visual descendant that text props cannot represent. */
function hasVerifiedFontGlyph(descendant: WebsiteObservedNode): boolean {
  return websiteFontGlyphEvidence(descendant).length > 0;
}

/*** Identifies native elements whose behavior cannot be represented by the canonical text props. */
function isActionElement(tagName: string): boolean {
  return new Set(['button', 'input', 'select', 'textarea']).has(tagName.toLowerCase());
}
