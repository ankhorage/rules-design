import type { WebsiteObservedNode } from '@ankhorage/contracts/website';

import type { WebsiteFontGlyphEvidence } from '../../types/websiteFontGlyph.js';

/*** Retains only visible glyph evidence whose font association was explicitly verified by the producer. */
export function websiteFontGlyphEvidence(
  node: WebsiteObservedNode,
): readonly WebsiteFontGlyphEvidence[] {
  const evidence = node.observations.flatMap((captured) =>
    captured.availability.status !== 'available'
      ? []
      : (captured.glyphs ?? []).flatMap((glyph) => {
          if (
            glyph.fontSource.status !== 'verified' ||
            glyph.fontSource.asset.mediaId.length === 0 ||
            glyph.glyph.length === 0 ||
            glyph.sourceRef.length === 0
          )
            return [];
          return [
            {
              font: glyph.fontSource.asset,
              glyph: glyph.glyph,
              observation: {
                color: glyph.color,
                fontFamily: glyph.fontFamily,
                fontSize: glyph.fontSize,
                fontStyle: glyph.fontStyle,
                fontWeight: glyph.fontWeight,
                pseudo: glyph.pseudo,
                sourceRef: glyph.sourceRef,
                stateId: captured.stateId,
                viewportId: captured.viewportId,
              },
            },
          ];
        }),
  );
  return [...new Map(evidence.map((glyph) => [fontGlyphKey(glyph), glyph])).values()];
}

/*** Identifies one source glyph whose visual font evidence is identical across responsive viewports. */
function fontGlyphKey(glyph: WebsiteFontGlyphEvidence): string {
  const { font, glyph: character, observation } = glyph;
  return JSON.stringify({
    character,
    color: observation.color,
    fontFamily: observation.fontFamily,
    fontSize: observation.fontSize,
    fontStyle: observation.fontStyle,
    fontWeight: observation.fontWeight,
    mediaId: font.mediaId,
    pseudo: observation.pseudo,
    sourceRef: observation.sourceRef,
    stateId: observation.stateId,
  });
}
