import type { SerializableValue } from '@ankhorage/contracts';

/*** Maps authored divider dimensions to its canonical bounds without freezing one capture rectangle.
 * The measured border of a divider is its line, which `color` and `thickness` already state, so it
 * is not painted a second time as a box border.
 */
export function websiteStructureComponentLayoutProps(
  componentType: string,
  layout: Readonly<Record<string, SerializableValue>>,
): Readonly<Record<string, SerializableValue>> {
  if (componentType !== 'Divider') return layout;
  const {
    borderColor: _borderColor,
    borderWidth: _borderWidth,
    height,
    maxHeight,
    maxWidth,
    minHeight,
    minWidth,
    width,
    ...remaining
  } = layout;
  return {
    ...remaining,
    ...(Object.hasOwn(layout, 'minWidth')
      ? { minWidth }
      : Object.hasOwn(layout, 'width')
        ? { minWidth: width }
        : {}),
    ...(Object.hasOwn(layout, 'maxWidth')
      ? { maxWidth }
      : Object.hasOwn(layout, 'width')
        ? { maxWidth: width }
        : {}),
    ...(Object.hasOwn(layout, 'minHeight')
      ? { minHeight }
      : Object.hasOwn(layout, 'height')
        ? { minHeight: height }
        : {}),
    ...(Object.hasOwn(layout, 'maxHeight')
      ? { maxHeight }
      : Object.hasOwn(layout, 'height')
        ? { maxHeight: height }
        : {}),
  };
}
