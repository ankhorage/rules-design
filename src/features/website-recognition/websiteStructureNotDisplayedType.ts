import type { WebsiteObservedNode } from '@ankhorage/contracts/website';

import { recognizeWebsiteStructureSemanticComponentType } from './websiteStructureSemantics.js';

/***
 * Classifies a node which no capture displays from its markup alone, because it has no measured box.
 * Only identities which carry content are claimed, so that the content survives in the UI tree.
 */
export function websiteStructureNotDisplayedType(
  node: WebsiteObservedNode,
  parent: null | WebsiteObservedNode,
  isTabPanel: boolean,
): string {
  if (isTabPanel) return 'TabPanel';
  const semanticType = recognizeWebsiteStructureSemanticComponentType(node, parent);
  if (semanticType !== null && CONTENT_TYPES.has(semanticType)) return semanticType;
  return node.textRuns.some((run) => run.text.trim() !== '') ? 'RichText' : 'Unknown';
}

const CONTENT_TYPES: ReadonlySet<string> = new Set([
  'Audio',
  'Button',
  'Heading',
  'Image',
  'Link',
  'RichText',
  'Tab',
  'TabList',
  'Video',
]);
