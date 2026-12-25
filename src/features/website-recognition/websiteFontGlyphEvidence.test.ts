import { expect, test } from 'bun:test';

import { authoredNode } from '../../../test/fixtures/websiteAuthoredLayout';

import { websiteFontGlyphEvidence } from './websiteFontGlyphEvidence.ts';
import { recognizeWebsiteStructureComponentType } from './websiteStructureClassification.ts';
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

test('does not classify a glyph as FontGlyph when its observed color differs', () => {
  const base = authoredNode({}, {});
  const [observation] = base.observations;
  const glyph = {
    color: 'rgba(0, 45, 91, 0.5)',
    fontFamily: 'Example Icons',
    fontSize: '24px',
    fontSource: { asset: { mediaId: 'font:example-icons' }, status: 'verified' as const },
    fontStyle: 'normal',
    fontWeight: '400',
    glyph: '\uf095',
    pseudo: '::before' as const,
    sourceRef: base.sourceRef,
  };
  const painted = (colors: readonly string[]) => ({
    ...base,
    textRuns: [],
    observations: colors.map((color, index) => ({
      ...observation,
      glyphs: [{ ...glyph, color }],
      viewportId: `viewport-${index}`,
    })),
  });
  const same = painted([glyph.color, glyph.color]);
  const differing = painted([glyph.color, 'rgb(255, 0, 0)']);

  expect(recognizeWebsiteStructureComponentType(same, null, new Map())).toBe('FontGlyph');
  expect(recognizeWebsiteStructureComponentType(differing, null, new Map())).not.toBe('FontGlyph');
  expect(websiteFontGlyphEvidence(differing).map((entry) => entry.observation.color)).toEqual([
    glyph.color,
    'rgb(255, 0, 0)',
  ]);
});
