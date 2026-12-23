import type { WebsiteComputedCss } from '@ankhorage/contracts/website';

/*** Reads the flex or grid kind of a container from its computed display. */
export function websiteContainerKind(css: undefined | WebsiteComputedCss): 'flex' | 'grid' | null {
  if (css?.display === 'flex' || css?.display === 'inline-flex') return 'flex';
  return css?.display === 'grid' || css?.display === 'inline-grid' ? 'grid' : null;
}
