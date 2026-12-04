import type { WebsiteObservedNode } from '@ankhorage/contracts/website';

import { websiteStructureEvidence } from './websiteStructureEvidence.js';

/*** Identifies canonical components proven by HTML semantics or an explicit ARIA role. */
export function recognizeWebsiteStructureSemanticComponentType(
  node: WebsiteObservedNode,
  parent: WebsiteObservedNode | null,
): CanonicalSemanticComponentType | null {
  const evidence = websiteStructureEvidence(node);
  const { role } = evidence;
  const tagName = node.dom.tagName.toLowerCase();
  const roleType = role === null ? undefined : roleComponentTypes.get(role);
  if (roleType !== undefined) return roleType;
  if (role === 'tab' && parent !== null && websiteStructureEvidence(parent).role === 'tablist')
    return 'Tab';
  if (isThemeModeControl(node, role)) return 'ThemeModeToggle';
  if (role === 'button' || tagName === 'button' || node.dom.attributes.type === 'button')
    return 'Button';
  const tagType = tagComponentType(node, tagName);
  if (tagType !== null) return tagType;
  const mediaKind = (['audio', 'video', 'image'] as const).find(evidence.hasOnlyMediaKind);
  return mediaKind === undefined ? null : (mediaComponentTypes.get(mediaKind) ?? null);
}

/*** Maps an element's explicit tag semantics without inferring component intent from styling. */
function tagComponentType(
  node: WebsiteObservedNode,
  tagName: string,
): CanonicalSemanticComponentType | null {
  if (tagName === 'a' && node.links.length > 0) return 'Link';
  if (/^h[1-6]$/u.test(tagName)) return 'Heading';
  return tagComponentTypes.get(tagName) ?? (textElements.has(tagName) ? 'RichText' : null);
}

/*** Narrows semantic matches to the published canonical ZORA component identities. */
export type CanonicalSemanticComponentType =
  | 'Audio'
  | 'Button'
  | 'DataTable'
  | 'Divider'
  | 'Heading'
  | 'Image'
  | 'Link'
  | 'Progress'
  | 'RichText'
  | 'Tab'
  | 'TabList'
  | 'TabPanel'
  | 'ThemeModeToggle'
  | 'Video';

/*** Recognizes a textless control whose observed accessible name names a color-scheme action. */
function isThemeModeControl(node: WebsiteObservedNode, role: string | null): boolean {
  if (role !== 'button' && node.dom.tagName.toLowerCase() !== 'button') return false;
  if (node.textRuns.some((run) => run.text.trim() !== '')) return false;
  return /\b(theme|dark|light|color scheme)\b/iu.test(
    websiteStructureEvidence(node).accessibleName ?? '',
  );
}

const textElements = new Set([
  'address',
  'blockquote',
  'dd',
  'dt',
  'em',
  'figcaption',
  'label',
  'p',
  'small',
  'span',
  'strong',
]);

const roleComponentTypes = new Map<string, CanonicalSemanticComponentType>([
  ['grid', 'DataTable'],
  ['progressbar', 'Progress'],
  ['separator', 'Divider'],
  ['table', 'DataTable'],
  ['tablist', 'TabList'],
  ['tabpanel', 'TabPanel'],
]);
const tagComponentTypes = new Map<string, CanonicalSemanticComponentType>([
  ['audio', 'Audio'],
  ['hr', 'Divider'],
  ['img', 'Image'],
  ['progress', 'Progress'],
  ['table', 'DataTable'],
  ['video', 'Video'],
]);
const mediaComponentTypes = new Map<'audio' | 'image' | 'video', CanonicalSemanticComponentType>([
  ['audio', 'Audio'],
  ['image', 'Image'],
  ['video', 'Video'],
]);
