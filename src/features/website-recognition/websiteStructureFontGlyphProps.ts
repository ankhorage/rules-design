import type { SerializableValue } from '@ankhorage/contracts';
import type { WebsiteObservedNode } from '@ankhorage/contracts/website';

import { websiteFontGlyphEvidence } from './websiteFontGlyphEvidence.js';

/*** Projects the uniquely selected verified font glyph without inferring an icon name, SVG, or font URL. */
export function websiteStructureFontGlyphProps(
  node: WebsiteObservedNode,
): Readonly<Record<string, SerializableValue>> {
  const [glyph] = websiteFontGlyphEvidence(node);
  return {
    font: { mediaId: glyph.font.mediaId },
    glyph: glyph.glyph,
    observation: {
      color: glyph.observation.color,
      fontFamily: glyph.observation.fontFamily,
      fontSize: glyph.observation.fontSize,
      fontStyle: glyph.observation.fontStyle,
      fontWeight: glyph.observation.fontWeight,
      pseudo: glyph.observation.pseudo,
      sourceRef: glyph.observation.sourceRef,
      stateId: glyph.observation.stateId,
      viewportId: glyph.observation.viewportId,
    },
  };
}
