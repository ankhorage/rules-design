import type { WebsiteObservedNode, WebsiteRecognizedProp } from '@ankhorage/contracts/website';

/*** Keeps the source box of a progressbar as evidence of its height and track border.
 *
 * The published ProgressBar has no height or border width property, so no prop value is chosen. Each
 * rendered capture records its border box height and computed border width; a zero width states that
 * the source track has no border.
 */
export function websiteStructureProgressBoxProps(
  progress: WebsiteObservedNode,
): readonly WebsiteRecognizedProp[] {
  return progress.observations.flatMap(({ availability, css, rect, stateId, viewportId }) => {
    if (availability.status !== 'available' || css === null || rect === null || rect.height <= 0)
      return [];
    const value = {
      code: 'presentation-without-component-prop',
      message:
        'ProgressBar has no height or border width prop; the source box is kept as observed.',
      observed: {
        borderWidth: css.borderWidth,
        height: `${Math.round(rect.height * 100) / 100}px`,
      },
    };
    return [
      {
        name: `unresolved:${stateId}:${viewportId}:box-presentation`,
        originalValues: [value],
        value,
      },
    ];
  });
}
