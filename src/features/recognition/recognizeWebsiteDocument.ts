import type { SerializableValue, UiNode } from '@ankhorage/contracts';
import type {
  WebsiteAsset,
  WebsiteDesignToken,
  WebsiteObservationDocument,
  WebsitePageObservation,
  WebsitePageRecognition,
  WebsiteRecognitionDocument,
  WebsiteRecognizedMedia,
  WebsiteRecognizedNode,
  WebsiteRecognizedProp,
  WebsiteResponsiveVariant,
} from '@ankhorage/contracts/website';

import type {
  WebsiteDesignNodeRecognition,
  WebsiteDesignTokenCandidate,
} from '../../types/websiteDesignRecognition.js';
import { recognizeWebsiteSiteChrome } from '../website-recognition/recognizeWebsiteSiteChrome.js';
import { recognizeWebsiteSkipLinks } from '../website-recognition/recognizeWebsiteSkipLinks.js';
import { recognizeWebsiteStructure } from '../website-recognition/recognizeWebsiteStructure.js';

import { createWebsiteAssetIndex } from './createWebsiteAssetIndex.js';
import { qualifyWebsiteRecognitionProps } from './qualifyWebsiteRecognitionProps.js';
import { recognizeWebsiteDesignProperties } from './recognizeWebsiteDesignProperties.js';
import { recognizeWebsiteFontGlyphs } from './recognizeWebsiteFontGlyphs.js';
import { validateWebsiteObservationDocument } from './validateWebsiteObservationDocument.js';
import {
  websiteDesignBaseProperties,
  websiteDesignResponsiveVariants,
} from './websiteDesignPropertyVariants.js';

/*** Assembles the public website recognition contract from structural and factual design recognition. */
export function recognizeWebsiteDocument(
  document: WebsiteObservationDocument,
): WebsiteRecognitionDocument {
  validateWebsiteObservationDocument(document);
  const design = recognizeWebsiteDesignProperties(document);
  const glyphs = recognizeWebsiteFontGlyphs(document, sourceIdentity);
  const pages = recognizeWebsiteStructure(document).map((page) => {
    const observedPage = observedPageFor(document, page.id);
    const assembled = assemblePage(page, observedPage, design.nodes);
    const skipLinks = recognizeWebsiteSkipLinks(observedPage, assembled);
    return { ...assembled, ...(skipLinks.length === 0 ? {} : { skipLinks }) };
  });
  return {
    designTokens: design.tokenCandidates.map(assembleDesignToken),
    documentId: `recognition:${document.documentId}`,
    ...(glyphs.length === 0 ? {} : { glyphs }),
    media: assembleMedia(document),
    navigation: recognizeWebsiteNavigation(document),
    observedDocumentId: document.documentId,
    pages,
    recognizedAt: document.collectedAt,
    schemaVersion: 1,
    site: document.site,
    siteChrome: recognizeWebsiteSiteChrome(document, pages),
    source: document.source,
  };
}

/*** Retains only source-observed current-page evidence on its page-qualified navigation item. */
function recognizeWebsiteNavigation(
  document: WebsiteObservationDocument,
): WebsiteRecognitionDocument['navigation'] {
  return document.pages.flatMap((page) =>
    page.navigation.map((item) => ({
      id: item.id,
      label: item.label,
      sourceRef: sourceIdentity(page.id, item.sourceRef),
      url: item.url,
      ...(item.currentPageBackground === undefined
        ? {}
        : { currentPageBackground: item.currentPageBackground }),
      ...(item.currentPageColor === undefined ? {} : { currentPageColor: item.currentPageColor }),
      ...(item.currentPageTextDecoration === undefined
        ? {}
        : { currentPageTextDecoration: item.currentPageTextDecoration }),
    })),
  );
}

/*** Finds the validated observed page required to join a structural recognition. */
function observedPageFor(
  document: WebsiteObservationDocument,
  pageId: string,
): WebsitePageObservation {
  const page = document.pages.find((candidate) => candidate.id === pageId);
  if (page === undefined) throw new TypeError(`Missing observed page ${pageId}.`);
  return page;
}

/*** Joins factual design observations with the structural page tree by page-local source identity. */
function assemblePage(
  page: WebsitePageRecognition,
  observedPage: WebsitePageObservation,
  designNodes: readonly WebsiteDesignNodeRecognition[],
): WebsitePageRecognition {
  const designBySourceRef = new Map(
    designNodes
      .filter((node) => node.pageId === page.id)
      .map((node) => [node.sourceRef, node] as const),
  );
  const nodes = page.nodes.map((node) => assembleNode(node, observedPage, designBySourceRef));
  return {
    ...page,
    nodes,
    root: assembleUiNode(page.root, page.id),
  };
}

/*** Adds exact base, responsive, and unresolved design evidence to one structural recognition. */
function assembleNode(
  node: WebsiteRecognizedNode,
  page: WebsitePageObservation,
  designBySourceRef: ReadonlyMap<string, WebsiteDesignNodeRecognition>,
): WebsiteRecognizedNode {
  const design = node.sourceRefs.flatMap((sourceRef) => {
    const candidate = designBySourceRef.get(sourceRef);
    return candidate === undefined ? [] : [candidate];
  });
  const ownerDesign = design.filter((candidate) => candidate.sourceRef === node.id);
  const inheritedDesign = design.filter((candidate) => candidate.sourceRef !== node.id);
  const baseViewportId = page.viewports[0]?.id;
  const baseStateId = page.states[0]?.id;
  const designProperties = [...ownerDesign, ...inheritedDesign].flatMap((candidate) => [
    ...candidate.colors,
    ...candidate.typography,
    ...candidate.layout,
    ...candidate.animation,
    ...candidate.responsive,
  ]);
  return {
    ...node,
    id: sourceIdentity(page.id, node.id),
    props: mergeProperties([
      ...node.props.map((property) => qualifyWebsiteRecognitionProps(property, page.id)),
      ...websiteDesignBaseProperties(designProperties, baseViewportId, baseStateId),
      ...unresolvedProperties(design),
    ]),
    responsive: mergeResponsiveVariants(
      node.responsive,
      websiteDesignResponsiveVariants(designProperties, baseViewportId, baseStateId),
    ),
    sourceRefs: node.sourceRefs.map((sourceRef) => sourceIdentity(page.id, sourceRef)),
    unresolved:
      node.unresolved === null
        ? null
        : {
            ...node.unresolved,
            sourceRefs: node.unresolved.sourceRefs.map((sourceRef) =>
              sourceIdentity(page.id, sourceRef),
            ),
          },
  };
}

/*** Retains raw responsive evidence alongside compatible canonical component projections. */
function mergeResponsiveVariants(
  structural: readonly WebsiteResponsiveVariant[],
  design: readonly WebsiteResponsiveVariant[],
): readonly WebsiteResponsiveVariant[] {
  return [...Map.groupBy([...structural, ...design], (variant) => variant.viewportId)]
    .map(([viewportId, variants]) => ({
      props: mergeProperties(variants.flatMap((variant) => variant.props)),
      viewportId,
    }))
    .toSorted((left, right) => left.viewportId.localeCompare(right.viewportId));
}

/*** Represents unavailable source evidence explicitly inside the DTO's extensible property channel. */
function unresolvedProperties(
  design: readonly WebsiteDesignNodeRecognition[],
): readonly WebsiteRecognizedProp[] {
  return design.flatMap((node) =>
    node.unresolved.map((unresolved) => ({
      name: `unresolved:${unresolved.stateId}:${unresolved.viewportId}:${unresolved.kind}${unresolved.subject === undefined ? '' : `:${unresolved.subject}`}`,
      originalValues: [unresolvedValue(unresolved)],
      value: unresolvedValue(unresolved),
    })),
  );
}

/*** Converts the portable missing-value DTO to the serializable map shape required by property values. */
function unresolvedValue(
  unresolved: WebsiteDesignNodeRecognition['unresolved'][number],
): SerializableValue {
  return {
    code: unresolved.missing.code,
    message: unresolved.missing.message,
    ...(unresolved.kind === 'animation-evidence'
      ? { sourceRef: sourceIdentity(unresolved.pageId, unresolved.sourceRef) }
      : {}),
  };
}

/*** Merges duplicate property samples while retaining every original value in stable JSON order. */
function mergeProperties(
  properties: readonly WebsiteRecognizedProp[],
): readonly WebsiteRecognizedProp[] {
  return [...Map.groupBy(properties, (property) => property.name)]
    .map(([name, values]) => ({
      name,
      originalValues: uniqueSerializableValues(values.flatMap((value) => value.originalValues)),
      value: first(values).value,
    }))
    .toSorted((left, right) => left.name.localeCompare(right.name));
}

/*** Reads a non-empty collected group after the grouping operation that created it. */
function first<T>(values: readonly T[]): T {
  const [value] = values;
  if (value === undefined) throw new TypeError('Expected a non-empty collection.');
  return value;
}

/*** Deduplicates serializable literals by their exact JSON representation without coercion. */
function uniqueSerializableValues(
  values: readonly SerializableValue[],
): readonly SerializableValue[] {
  return [...new Map(values.map((value) => [JSON.stringify(value), value] as const)).values()];
}

/*** Rebuilds the canonical tree so node IDs and props agree with the assembled node mapping. */
function assembleUiNode(node: UiNode, pageId: string): UiNode {
  const props = qualifyFontGlyphSource(node, pageId);
  return {
    ...(node.children === undefined
      ? {}
      : { children: node.children.map((child) => assembleUiNode(child, pageId)) }),
    id: sourceIdentity(pageId, node.id),
    ...(props === undefined ? {} : { props }),
    type: node.type,
  };
}

/*** Qualifies the explicit FontGlyph observation source without changing its verified font identity. */
function qualifyFontGlyphSource(node: UiNode, pageId: string): Record<string, unknown> | undefined {
  if (node.type !== 'FontGlyph' || node.props === undefined) return node.props;
  const { observation } = node.props;
  return isSourceObservation(observation)
    ? {
        ...node.props,
        observation: { ...observation, sourceRef: sourceIdentity(pageId, observation.sourceRef) },
      }
    : node.props;
}

/*** Narrows only the source field required to qualify a public FontGlyph observation. */
function isSourceObservation(value: unknown): value is { readonly sourceRef: string } {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    'sourceRef' in value &&
    typeof value.sourceRef === 'string'
  );
}

/*** Converts role-free factual token candidates to the published, source-qualified token contract. */
function assembleDesignToken(candidate: WebsiteDesignTokenCandidate): WebsiteDesignToken {
  return {
    id: JSON.stringify([candidate.kind, candidate.property, candidate.value]),
    kind: candidate.kind,
    originalValues: candidate.originalValues,
    sourceRefs: candidate.sourceRefs.map((reference) =>
      sourceIdentity(reference.pageId, reference.sourceRef),
    ),
    value: candidate.value,
  };
}

/*** Deduplicates media by known asset identity or exact anonymous media identity while retaining sources. */
function assembleMedia(document: WebsiteObservationDocument): readonly WebsiteRecognizedMedia[] {
  const assetIndex = createWebsiteAssetIndex(document);
  const references = [
    ...document.pages.flatMap((page) =>
      page.nodes.flatMap((node) => node.media.map((media) => ({ media, pageId: page.id }))),
    ),
    ...document.pages.flatMap((page) =>
      page.assets.flatMap((asset) =>
        (asset.sourceRefs.length === 0 ? [undefined] : asset.sourceRefs).map((sourceRef) => ({
          media: { assetId: asset.id, kind: asset.kind, sourceRef, url: asset.url },
          pageId: page.id,
        })),
      ),
    ),
  ];
  return [
    ...Map.groupBy(references, ({ media }) =>
      media.assetId === null ? `${media.kind}\u0000${media.url}` : `asset\u0000${media.assetId}`,
    ),
  ]
    .map(([identity, entries]) => assembleMediaGroup(identity, entries, assetIndex))
    .toSorted((left, right) => left.id.localeCompare(right.id));
}

/*** Assembles one deduplicated media record and rejects incompatible observations sharing an asset ID. */
function assembleMediaGroup(
  identity: string,
  entries: readonly {
    readonly media: {
      readonly assetId: null | string;
      readonly sourceRef: string | undefined;
      readonly url: string;
    };
    readonly pageId: string;
  }[],
  assetsById: ReadonlyMap<string, WebsiteAsset>,
): WebsiteRecognizedMedia {
  const firstEntry = first(entries);
  if (entries.some((entry) => entry.media.url !== firstEntry.media.url))
    throw new TypeError(`Conflicting URLs for media ${identity}.`);
  const asset =
    firstEntry.media.assetId === null ? undefined : assetsById.get(firstEntry.media.assetId);
  return {
    asset: asset === undefined ? null : { mediaId: asset.id },
    id: identity,
    originalUrl: firstEntry.media.url,
    sourceRefs: [
      ...new Set(
        entries.flatMap((entry) =>
          entry.media.sourceRef === undefined
            ? []
            : [sourceIdentity(entry.pageId, entry.media.sourceRef)],
        ),
      ),
    ],
  };
}

/*** Serializes a two-part source identity without delimiters that could collide with source content. */
function sourceIdentity(pageId: string, sourceRef: string): string {
  return JSON.stringify([pageId, sourceRef]);
}
