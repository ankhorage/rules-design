import type { WebsiteObservedNode } from '@ankhorage/contracts/website';

import { websiteStructureEvidence } from './websiteStructureEvidence.js';

/*** Identifies canonical components proven by HTML semantics or an explicit ARIA role. */
export function recognizeWebsiteStructureSemanticComponentType(
  node: WebsiteObservedNode,
  parent: null | WebsiteObservedNode,
): CanonicalSemanticComponentType | null {
  const evidence = websiteStructureEvidence(node);
  const { role } = evidence;
  const tagName = node.dom.tagName.toLowerCase();
  const roleType = role === null ? undefined : roleComponentTypes.get(role);
  if (roleType !== undefined) return roleType;
  if (role === 'tab' && parent !== null && websiteStructureEvidence(parent).role === 'tablist')
    return 'Tab';
  if (isThemeModeControl(node, role)) return 'ThemeModeToggle';
  // Only Link publishes a destination, so a button-styled anchor which navigates stays a Link.
  if (isNavigatingAnchor(node, tagName)) return 'Link';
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
  if (/^h[1-6]$/u.test(tagName)) return 'Heading';
  return tagComponentTypes.get(tagName) ?? (textElements.has(tagName) ? 'RichText' : null);
}

type CanonicalSemanticComponentType = string;

/*** Requires an observed link whose authored destination is not a script or same-page placeholder. */
function isNavigatingAnchor(node: WebsiteObservedNode, tagName: string): boolean {
  if (tagName !== 'a' || node.links.length === 0) return false;
  const attributes = Object.entries(node.dom.attributes);
  const href = String(attributes.find(([name]) => name === 'href')?.[1] ?? '').trim();
  const isControl = node.dom.attributes.role === 'button';
  return !isControl || !(href === '' || href.startsWith('#') || /^javascript:/iu.test(href));
}

/*** Recognizes a textless control whose observed accessible name names a color-scheme action. */
function isThemeModeControl(node: WebsiteObservedNode, role: null | string): boolean {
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
  ['navigation', 'Nav'],
  ['progressbar', 'ProgressBar'],
  ['separator', 'Divider'],
  ['table', 'DataTable'],
  ['tablist', 'TabList'],
  ['tabpanel', 'TabPanel'],
]);
const tagComponentTypes = new Map<string, CanonicalSemanticComponentType>([
  ['aside', 'Container'],
  ['article', 'Container'],
  ['audio', 'Audio'],
  ['body', 'Container'],
  ['details', 'Container'],
  ['dl', 'List'],
  ['footer', 'Footer'],
  ['form', 'Form'],
  ['figure', 'Container'],
  ['header', 'Header'],
  ['hr', 'Divider'],
  ['img', 'Image'],
  ['li', 'ListItem'],
  ['main', 'Main'],
  ['menu', 'List'],
  ['nav', 'Nav'],
  ['ol', 'List'],
  ['progress', 'ProgressBar'],
  ['section', 'Section'],
  ['summary', 'RichText'],
  ['table', 'DataTable'],
  ['ul', 'List'],
  ['video', 'Video'],
]);
const mediaComponentTypes = new Map<'audio' | 'image' | 'video', CanonicalSemanticComponentType>([
  ['audio', 'Audio'],
  ['image', 'Image'],
  ['video', 'Video'],
]);
