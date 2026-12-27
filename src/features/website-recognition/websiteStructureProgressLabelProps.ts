import type {
  WebsiteNodeObservation,
  WebsiteObservedNode,
  WebsiteRecognizedProp,
} from '@ankhorage/contracts/website';

import { websiteStructureProgressLabel } from './websiteStructureProgressLabel.js';

/*** Keeps the source position and typography of an inside progressbar label as evidence.
 *
 * The published ProgressBar has no label alignment or typography property, so no prop value is
 * chosen. Typography is computed on the label itself and recorded for every captured box. Position is
 * recorded only for a label box which fills its container by layout: there its text alignment and
 * horizontal padding state where the text stands.
 */
export function websiteStructureProgressLabelProps(
  progress: WebsiteObservedNode,
  sourceChildren: readonly WebsiteObservedNode[],
): readonly WebsiteRecognizedProp[] {
  const label = websiteStructureProgressLabel(progress, sourceChildren)?.node;
  const container = [progress, ...sourceChildren].find(
    (node) => node.sourceRef === label?.parentSourceRef,
  );
  if (label === undefined || container === undefined) return [];
  return [
    ...label.observations
      .filter((observation) => fillsContainer(observation, container))
      .map(positionEvidence),
    ...label.observations.flatMap(typographyEvidence),
  ];
}

/*** States the text alignment and horizontal padding of one captured label box. */
function positionEvidence({ css, stateId, viewportId }: WebsiteNodeObservation) {
  const value = {
    code: 'presentation-without-component-prop',
    message: 'ProgressBar has no label alignment prop; the source position is kept as observed.',
    observed: {
      paddingLeft: css?.padding.left ?? '',
      paddingRight: css?.padding.right ?? '',
      textAlign: css?.textAlign ?? '',
    },
  };
  return {
    name: `unresolved:${stateId}:${viewportId}:label-presentation`,
    originalValues: [value],
    value,
  };
}

/*** States the computed typography of one captured label box; a box without CSS states none. */
function typographyEvidence({
  css,
  stateId,
  viewportId,
}: WebsiteNodeObservation): readonly WebsiteRecognizedProp[] {
  if (css === null) return [];
  const value = {
    code: 'presentation-without-component-prop',
    message: 'ProgressBar has no label typography prop; the source typography is kept as observed.',
    observed: {
      fontFamily: css.fontFamily,
      fontSize: css.fontSize,
      fontStyle: css.fontStyle,
      fontWeight: css.fontWeight,
      letterSpacing: css.letterSpacing,
      lineHeight: css.lineHeight,
    },
  };
  return [
    {
      name: `unresolved:${stateId}:${viewportId}:label-typography`,
      originalValues: [value],
      value,
    },
  ];
}

/*** Accepts a growing flex item, or a block box in a container which lays out blocks. */
function fillsContainer(
  observation: WebsiteNodeObservation,
  container: WebsiteObservedNode,
): boolean {
  const parent = container.observations.find(
    (candidate) =>
      candidate.viewportId === observation.viewportId && candidate.stateId === observation.stateId,
  );
  const display = parent?.css?.display ?? '';
  if (display.endsWith('flex')) return Number(observation.css?.flexGrow) > 0;
  return !display.endsWith('grid') && display !== '' && observation.css?.display === 'block';
}
