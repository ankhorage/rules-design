import type { SerializableValue, UiNode } from '@ankhorage/contracts';
import type { WebsiteObservedNode } from '@ankhorage/contracts/website';

import { websiteFontGlyphEvidence } from './websiteFontGlyphEvidence.js';
import type { SurfaceBreakpoint } from './websiteResponsiveCondition.js';
import { websiteStructureFontGlyphProps } from './websiteStructureFontGlyphProps.js';

type CanonicalProps = (
  node: WebsiteObservedNode,
  componentType: string,
  sourceChildren: readonly WebsiteObservedNode[],
  breakpoints: ReadonlyMap<string, SurfaceBreakpoint>,
) => Readonly<Record<string, SerializableValue>>;

/*** Places each published link visual in the source-proven leading or trailing ZORA slot. */
export function websiteStructureLinkProjection(
  node: WebsiteObservedNode,
  sourceChildren: readonly WebsiteObservedNode[],
  breakpoints: ReadonlyMap<string, SurfaceBreakpoint>,
  canonicalProps: CanonicalProps,
): readonly UiNode[] {
  const props = canonicalProps(node, 'Link', sourceChildren, breakpoints);
  const visuals = linkVisuals(sourceChildren, breakpoints, canonicalProps);
  const slots = linkSlots(node, sourceChildren, visuals);
  return [
    {
      id: node.sourceRef,
      ...(Object.keys(props).length > 0 ? { props } : {}),
      ...(Object.keys(slots).length > 0 ? { slots } : {}),
      type: 'Link',
    },
  ];
}

/*** Recreates only Link's published visual slot nodes from their direct verified owner evidence. */
function linkVisuals(
  sourceChildren: readonly WebsiteObservedNode[],
  breakpoints: ReadonlyMap<string, SurfaceBreakpoint>,
  canonicalProps: CanonicalProps,
): readonly UiNode[] {
  return sourceChildren.flatMap((child) => {
    if (websiteFontGlyphEvidence(child).length > 0)
      return [
        { id: child.sourceRef, props: websiteStructureFontGlyphProps(child), type: 'FontGlyph' },
      ];
    if (child.dom.tagName.toLowerCase() === 'svg' || child.media.some(isSvgMedia))
      return [
        {
          id: child.sourceRef,
          props: canonicalProps(child, 'Icon', [], breakpoints),
          type: 'Icon',
        },
      ];
    if (child.media.some((media) => media.kind === 'image'))
      return [
        {
          id: child.sourceRef,
          props: canonicalProps(child, 'Image', [], breakpoints),
          type: 'Image',
        },
      ];
    return [];
  });
}

/*** Identifies an SVG source that ZORA's published Icon component can render. */
function isSvgMedia(media: WebsiteObservedNode['media'][number]): boolean {
  return /\.svg(?:[?#]|$)/iu.test(media.url);
}

/*** Uses observed DOM child positions to preserve whether each link visual precedes or follows its label. */
function linkSlots(
  node: WebsiteObservedNode,
  sourceChildren: readonly WebsiteObservedNode[],
  visuals: readonly UiNode[],
): Record<string, UiNode[]> {
  const labelPositions = [
    ...node.textRuns
      .filter((run) => run.text.trim() !== '')
      .flatMap((run) => (run.domChildIndex === undefined ? [] : [run.domChildIndex])),
    ...sourceChildren
      .filter((child) => child.textRuns.some((run) => run.text.trim() !== ''))
      .map((child) => child.dom.domChildIndex ?? child.dom.childIndex),
  ];
  const firstLabelPosition = Math.min(...labelPositions);
  const slots = Map.groupBy(visuals, (visual) => {
    const position = sourcePosition(node, sourceChildren, visual.id);
    return position !== null && position > firstLabelPosition ? 'trailing' : 'leading';
  });
  return Object.fromEntries(slots);
}

/*** Resolves a visual's direct Link child position even when a transparent wrapper owns the visual. */
function sourcePosition(
  node: WebsiteObservedNode,
  sourceChildren: readonly WebsiteObservedNode[],
  sourceRef: string,
): null | number {
  const source = sourceChildren.find((child) => child.sourceRef === sourceRef);
  if (source === undefined) return null;
  const directChild = sourceChildren.find(
    (child) =>
      child.parentSourceRef === node.sourceRef &&
      (child.sourceRef === sourceRef || source.ancestorSourceRefs.includes(child.sourceRef)),
  );
  return directChild === undefined
    ? null
    : (directChild.dom.domChildIndex ?? directChild.dom.childIndex);
}
