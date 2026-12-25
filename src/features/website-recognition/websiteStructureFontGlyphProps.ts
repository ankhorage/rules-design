import type { SerializableValue } from '@ankhorage/contracts';
import type { WebsiteObservedNode } from '@ankhorage/contracts/website';

import { websiteFontGlyphEvidence } from './websiteFontGlyphEvidence.js';

/*** Projects the uniquely selected verified font glyph without inferring an icon name, SVG, or font URL.
 * `observation` is one selected observation with a required color, not a responsive color prop. A
 * node is classified as `FontGlyph` only when all its glyph evidence is identical apart from the
 * viewport, so a glyph whose color, typography or state differs is not projected as one.
 */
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
