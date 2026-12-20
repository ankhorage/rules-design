import type { WebsiteObservedNode } from '@ankhorage/contracts/website';

import type { WebsiteFontGlyphEvidence } from '../../types/websiteFontGlyph.js';

/*** Retains only visible glyph evidence whose font association was explicitly verified by the producer. */
export function websiteFontGlyphEvidence(
  node: WebsiteObservedNode,
): readonly WebsiteFontGlyphEvidence[] {
  return node.observations.flatMap((captured) =>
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
}
