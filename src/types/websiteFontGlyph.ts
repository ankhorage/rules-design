import type {
  MediaAssetReference,
  WebsiteRecognizedFontGlyphObservation,
} from '@ankhorage/contracts';

/*** One verified source-bound font glyph retained while website recognition is assembled. */
export interface WebsiteFontGlyphEvidence {
  readonly font: MediaAssetReference;
  readonly glyph: string;
  readonly observation: WebsiteRecognizedFontGlyphObservation;
}
