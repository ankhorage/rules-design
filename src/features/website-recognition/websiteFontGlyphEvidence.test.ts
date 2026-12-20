import { expect, test } from 'bun:test';

import { authoredNode } from '../../../test/fixtures/websiteAuthoredLayout';

import { websiteFontGlyphEvidence } from './websiteFontGlyphEvidence.ts';
import { websiteStructureFontGlyphProps } from './websiteStructureFontGlyphProps.ts';

test('deduplicates one verified source glyph captured at multiple responsive viewports', () => {
  const base = authoredNode({}, {});
  const [observation] = base.observations;
  const glyph = {
    color: 'rgb(0, 45, 91)',
    fontFamily: 'Example Icons',
    fontSize: '24px',
    fontSource: { asset: { mediaId: 'font:example-icons' }, status: 'verified' as const },
    fontStyle: 'normal',
    fontWeight: '400',
    glyph: '\\uf095',
    pseudo: '::before' as const,
    sourceRef: base.sourceRef,
  };
  const node = {
    ...base,
    observations: ['desktop', 'tablet', 'mobile'].map((viewportId) => ({
      ...observation,
      glyphs: [glyph],
      viewportId,
    })),
  };

  expect(websiteFontGlyphEvidence(node)).toHaveLength(1);
  expect(websiteStructureFontGlyphProps(node)).toMatchObject({
    font: { mediaId: 'font:example-icons' },
    glyph: '\\uf095',
  });
});
