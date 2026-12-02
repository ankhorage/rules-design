import type { UiNode } from '@ankhorage/contracts';
import type { WebsiteObservationDocument } from '@ankhorage/contracts/website';
import { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';
import { expect, test } from 'bun:test';

import observationDocument from '../../../test/fixtures/website-recognition-observation.v1.json' with { type: 'json' };
import { recognizeWebsiteDocument } from './recognizeWebsiteDocument';

const canonicalObservation = observationDocument as unknown as WebsiteObservationDocument;

test('emits only published ZORA component types and props in every renderable root', () => {
  const recognition = recognizeWebsiteDocument(canonicalObservation);

  expect(recognition.pages.every((page) => isCanonicalZoraTree(page.root))).toBe(true);
});

/*** Verifies every emitted renderable type and prop key against published ZORA metadata. */
function isCanonicalZoraTree(node: UiNode): boolean {
  const meta = ZORA_COMPONENT_META[node.type];
  return (
    Object.keys(node.props ?? {}).every((name) => Object.hasOwn(meta.props, name)) &&
    (node.children ?? []).every(isCanonicalZoraTree)
  );
}
