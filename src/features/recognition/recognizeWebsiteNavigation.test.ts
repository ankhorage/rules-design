import { expect, test } from 'bun:test';

import type {
  WebsiteNavigationItem,
  WebsiteObservationDocument,
} from '@ankhorage/contracts/website';

import { websiteObservationDocumentFixture } from '../../../test/fixtures/websiteObservationDocument';

import { recognizeWebsiteDocument } from './recognizeWebsiteDocument';

test('retains source-bound current-page navigation evidence across page aggregation', () => {
  expect(recognizeWebsiteDocument(navigationDocument()).navigation).toEqual([
    navigationItem('home', 'Home', 'home', '/', {
      currentPageBackground: { kind: 'transparent' },
      currentPageColor: 'rgb(10, 20, 30)',
      currentPageTextDecoration: { condition: null, status: 'authored', value: 'none' },
    }),
    navigationItem('home', 'Pricing', 'pricing', '/pricing'),
    navigationItem('pricing', 'Home', 'home', '/'),
    navigationItem('pricing', 'Pricing', 'pricing', '/pricing', {
      currentPageBackground: { kind: 'explicit', value: 'rgb(40, 50, 60)' },
      currentPageColor: 'rgb(40, 50, 60)',
      currentPageTextDecoration: { status: 'unknown' },
    }),
  ]);
});

/*** Creates page-specific active-link observations without inventing inactive evidence. */
function navigationDocument(): WebsiteObservationDocument {
  const document = websiteObservationDocumentFixture();
  const [home, pricing] = document.pages;
  return {
    ...document,
    pages: [
      {
        ...home,
        navigation: [
          navigationItem(
            'home',
            'Home',
            'home',
            '/',
            {
              currentPageBackground: { kind: 'transparent' },
              currentPageColor: 'rgb(10, 20, 30)',
              currentPageTextDecoration: { condition: null, status: 'authored', value: 'none' },
            },
            false,
          ),
          navigationItem('home', 'Pricing', 'pricing', '/pricing', undefined, false),
        ],
      },
      {
        ...pricing,
        navigation: [
          navigationItem('pricing', 'Home', 'home', '/', undefined, false),
          navigationItem(
            'pricing',
            'Pricing',
            'pricing',
            '/pricing',
            {
              currentPageBackground: { kind: 'explicit', value: 'rgb(40, 50, 60)' },
              currentPageColor: 'rgb(40, 50, 60)',
              currentPageTextDecoration: { status: 'unknown' },
            },
            false,
          ),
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
  currentPageEvidence?: Pick<
    WebsiteNavigationItem,
    'currentPageBackground' | 'currentPageColor' | 'currentPageTextDecoration'
  >,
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
  return currentPageEvidence === undefined ? item : { ...item, ...currentPageEvidence };
}
