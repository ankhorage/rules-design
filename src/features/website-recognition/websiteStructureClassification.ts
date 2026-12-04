import type { WebsiteObservedNode } from '@ankhorage/contracts/website';
import { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';

/*** Limits emitted identities to the requested published ZORA metadata entries. */
export function canonicalComponentType(componentType: string): string {
  return canonicalZoraComponents.has(componentType) ? componentType : 'Unknown';
}

/*** Recognizes standalone SVG media without treating arbitrary raster images as icons. */
export function isIcon(node: WebsiteObservedNode): boolean {
  return (
    node.dom.tagName.toLowerCase() === 'svg' ||
    node.media.some((media) => /\.svg(?:[?#]|$)/iu.test(media.url))
  );
}

const canonicalZoraComponents = new Set(
  [
    'Accordion',
    'AccordionItem',
    'Audio',
    'Avatar',
    'Button',
    'Card',
    'DataTable',
    'Divider',
    'Grid',
    'Heading',
    'Hero',
    'Icon',
    'Image',
    'Link',
    'MetricCard',
    'ProductCard',
    'Progress',
    'RichText',
    'SectionHeader',
    'Tab',
    'TabList',
    'TabPanel',
    'Tabs',
    'ThemeModeToggle',
    'Video',
    'View',
  ].filter((name) =>
    Object.values(ZORA_COMPONENT_META).some((component) => component.name === name),
  ),
);
