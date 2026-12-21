import { expect, test } from 'bun:test';

import type { WebsiteObservationDocument } from '@ankhorage/contracts/website';

import { websiteObservationDocumentFixture } from '../../../test/fixtures/websiteObservationDocument';

import { recognizeWebsiteDocument } from './recognizeWebsiteDocument';

test('retains source-bound current-page navigation colors across page aggregation', () => {
  expect(recognizeWebsiteDocument(navigationDocument()).navigation).toEqual([
    navigationItem('home', 'Home', 'home', '/', 'rgb(10, 20, 30)'),
    navigationItem('home', 'Pricing', 'pricing', '/pricing'),
    navigationItem('pricing', 'Home', 'home', '/'),
    navigationItem('pricing', 'Pricing', 'pricing', '/pricing', 'rgb(40, 50, 60)'),
  ]);
});

/*** Creates page-specific active-link observations without inventing an inactive color. */
function navigationDocument(): WebsiteObservationDocument {
  const document = websiteObservationDocumentFixture();
  const [home, pricing] = document.pages;
  return {
    ...document,
    pages: [
      {
        ...home,
        navigation: [
          navigationItem('home', 'Home', 'home', '/', 'rgb(10, 20, 30)', false),
          navigationItem('home', 'Pricing', 'pricing', '/pricing', undefined, false),
        ],
      },
      {
        ...pricing,
        navigation: [
          navigationItem('pricing', 'Home', 'home', '/', undefined, false),
          navigationItem('pricing', 'Pricing', 'pricing', '/pricing', 'rgb(40, 50, 60)', false),
        ],
      },
    ],
  };
}

/*** Creates either observed input or page-qualified recognized navigation evidence. */
function navigationItem(
  pageId: string,
  label: string,
  id: string,
  path: string,
  currentPageColor?: string,
  qualified = true,
) {
  const item = {
    id,
    label,
    sourceRef: qualified
      ? JSON.stringify([pageId, `#main-nav > a[href="${path}"]`])
      : `#main-nav > a[href="${path}"]`,
    url: `https://example.test${path === '/' ? '/' : path}`,
  };
  return currentPageColor === undefined ? item : { ...item, currentPageColor };
}
