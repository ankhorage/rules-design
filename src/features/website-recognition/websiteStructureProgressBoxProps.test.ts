import { expect, test } from 'bun:test';

import type { WebsiteNodeObservation } from '@ankhorage/contracts/website';

import { websiteRecognitionProgressLinksDocument } from '../../../test/fixtures/websiteRecognitionProgressLinks';
import { recognizeWebsiteDocument } from '../recognition/recognizeWebsiteDocument';

const bar = '#progress';
const label = '#progress > fill > label';

test('keeps the observed bar height and missing track border as evidence', () => {
  expect(evidence('box-presentation', { borderWidth: '0px' }, 21.996)).toEqual({
    borderWidth: '0px',
    height: '22px',
  });
});

test('keeps the complete computed typography of the inside label', () => {
  const typography = {
    fontFamily: '"Open Sans", sans-serif',
    fontSize: '13px',
    fontStyle: 'normal',
    fontWeight: '700',
    letterSpacing: '0.5px',
    lineHeight: '22px',
  };

  expect(evidence('label-typography', typography, 22)).toEqual(typography);
});

/*** Recognizes the progress fixture with the given computed bar or label declarations. */
function evidence(
  kind: 'box-presentation' | 'label-typography',
  css: Partial<NonNullable<WebsiteNodeObservation['css']>>,
  height: number,
) {
  const document = websiteRecognitionProgressLinksDocument();
  const [page] = document.pages;
  const target = kind === 'box-presentation' ? bar : label;
  const nodes = page.nodes.map((node) =>
    node.sourceRef !== target
      ? node
      : {
          ...node,
          observations: node.observations.map((observation) => ({
            ...observation,
            css: observation.css === null ? null : { ...observation.css, ...css },
            rect: observation.rect === null ? null : { ...observation.rect, height },
          })),
        },
  );
  const [recognized] = recognizeWebsiteDocument({ ...document, pages: [{ ...page, nodes }] }).pages;
  const value = recognized.nodes
    .find((node) => node.id === `["home","${bar}"]`)
    ?.props.find((prop) => prop.name === `unresolved:default:desktop:${kind}`)?.value;
  return (value as undefined | { readonly observed: unknown })?.observed;
}
