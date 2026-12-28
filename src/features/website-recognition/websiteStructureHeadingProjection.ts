import type { SerializableValue, UiNode } from '@ankhorage/contracts';
import type { WebsiteObservedNode } from '@ankhorage/contracts/website';

import type { SurfaceBreakpoint } from './websiteResponsiveCondition.js';
import { websiteStructureMixedContent } from './websiteStructureMixedContent.js';

type CanonicalProps = (
  node: WebsiteObservedNode,
  componentType: string,
  sourceChildren: readonly WebsiteObservedNode[],
  breakpoints: ReadonlyMap<string, SurfaceBreakpoint>,
) => Readonly<Record<string, SerializableValue>>;

/*** Projects formatted heading portions into ZORA Text children, which take precedence over text. */
export function websiteStructureHeadingProjection(
  node: WebsiteObservedNode,
  sourceChildren: readonly WebsiteObservedNode[],
  breakpoints: ReadonlyMap<string, SurfaceBreakpoint>,
  canonicalProps: CanonicalProps,
): readonly UiNode[] {
  const { segments } = websiteStructureMixedContent(node, sourceChildren);
  const children = segments.map(({ id, link, linkNode, node: segment, text }) =>
    link === undefined
      ? {
          id,
          props: { ...canonicalProps(segment, 'Text', [], breakpoints), text },
          type: 'Text' as const,
        }
      : {
          id,
          props: {
            ...canonicalProps(linkNode ?? segment, 'Link', [], breakpoints),
            ...canonicalProps(segment, 'Link', [], breakpoints),
            children: text,
            href: link.url,
          },
          type: 'Link' as const,
        },
  );
  const props = canonicalProps(node, 'Heading', sourceChildren, breakpoints);
  const headingProps =
    children.length === 0
      ? props
      : Object.fromEntries(Object.entries(props).filter(([name]) => name !== 'text'));
  return [
    {
      ...(children.length === 0 ? {} : { children }),
      id: node.sourceRef,
      ...(Object.keys(headingProps).length > 0 ? { props: headingProps } : {}),
      type: 'Heading',
    },
  ];
}
