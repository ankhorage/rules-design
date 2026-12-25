import type { SerializableValue, UiNode } from '@ankhorage/contracts';
import type { WebsiteAsset, WebsiteObservedNode } from '@ankhorage/contracts/website';
import { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';

import { websiteStructureBackgroundImage } from './websiteStructureBackgroundImage.js';
import { matchesCanonicalPropSchema } from './websiteStructureProjectionValidation.js';

/*** Adds each source-proven background image to the View that was projected for its source node.
 *
 * The image is referenced by the identity of the page asset the crawl registered for that node, so no
 * source address enters the tree. The layer is validated against the published View metadata, and
 * the authored background color stays in `bg` below it.
 */
export function websiteStructureBackgroundImageProjection(
  uiNode: UiNode,
  nodesBySourceRef: ReadonlyMap<string, WebsiteObservedNode>,
  assets: readonly WebsiteAsset[],
): UiNode {
  const children = uiNode.children?.map((child) =>
    websiteStructureBackgroundImageProjection(child, nodesBySourceRef, assets),
  );
  const node = nodesBySourceRef.get(uiNode.id);
  const backgroundLayers =
    uiNode.type === 'View' && node !== undefined ? backgroundImageLayers(node, assets) : null;
  return {
    ...uiNode,
    ...(children === undefined ? {} : { children }),
    ...(backgroundLayers === null ? {} : { props: { ...uiNode.props, backgroundLayers } }),
  };
}

/*** Builds the `BackgroundLayer` list of one node from its computed CSS and registered asset. */
function backgroundImageLayers(
  node: WebsiteObservedNode,
  assets: readonly WebsiteAsset[],
): null | SerializableValue {
  const image = websiteStructureBackgroundImage(node);
  if (image === null) return null;
  const asset = assets.find(
    (candidate) =>
      candidate.kind === 'image' &&
      candidate.url === image.url &&
      candidate.sourceRefs.includes(node.sourceRef),
  );
  const schema = Object.values(ZORA_COMPONENT_META).find((meta) => meta.name === 'View')?.props;
  const layerSchema = Object.entries(schema ?? {}).find(([name]) => name === 'backgroundLayers');
  if (asset === undefined || layerSchema === undefined) return null;
  const layers: SerializableValue = [
    {
      fit: image.fit,
      ...(image.position === undefined ? {} : { position: { ...image.position } }),
      source: { mediaId: asset.id },
      type: 'image',
    },
  ];
  const media = {
    alt: null,
    assetId: asset.id,
    kind: asset.kind,
    sourceRef: node.sourceRef,
    url: asset.url,
  };
  return matchesCanonicalPropSchema([{ ...node, media: [media] }], layers, layerSchema[1])
    ? layers
    : null;
}
