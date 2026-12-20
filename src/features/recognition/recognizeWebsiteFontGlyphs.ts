import type {
  WebsiteObservationDocument,
  WebsiteRecognizedFontGlyph,
} from '@ankhorage/contracts/website';

import { websiteFontGlyphEvidence } from '../website-recognition/websiteFontGlyphEvidence.js';

/*** Groups verified source-bound font glyph evidence without naming, converting, or replacing it. */
export function recognizeWebsiteFontGlyphs(
  document: WebsiteObservationDocument,
  qualifySourceRef: (pageId: string, sourceRef: string) => string,
): readonly WebsiteRecognizedFontGlyph[] {
  const evidence = document.pages.flatMap((page) =>
    page.nodes.flatMap((node) =>
      websiteFontGlyphEvidence(node).map((glyph) => ({
        ...glyph,
        observation: {
          ...glyph.observation,
          sourceRef: qualifySourceRef(page.id, glyph.observation.sourceRef),
        },
      })),
    ),
  );
  return [...Map.groupBy(evidence, ({ font, glyph }) => JSON.stringify([font.mediaId, glyph]))]
    .map(([, glyphs]) => {
      const [first] = glyphs;
      return {
        font: first.font,
        glyph: first.glyph,
        id: JSON.stringify(['font-glyph', first.font.mediaId, first.glyph]),
        observations: uniqueObservations(glyphs.map((glyph) => glyph.observation)),
        sourceRefs: [...new Set(glyphs.map((glyph) => glyph.observation.sourceRef))].toSorted(),
      };
    })
    .toSorted((left, right) => left.id.localeCompare(right.id));
}

/*** Removes exact duplicate captures while retaining every distinct viewport, state, and source observation. */
function uniqueObservations(
  observations: readonly WebsiteRecognizedFontGlyph['observations'][number][],
): readonly WebsiteRecognizedFontGlyph['observations'][number][] {
  return [
    ...new Map(
      observations.map((observation) => [JSON.stringify(observation), observation]),
    ).values(),
  ].toSorted((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
}
