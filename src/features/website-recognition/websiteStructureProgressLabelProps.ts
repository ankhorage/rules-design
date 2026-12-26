import type {
  WebsiteNodeObservation,
  WebsiteObservedNode,
  WebsiteRecognizedProp,
} from '@ankhorage/contracts/website';

import { websiteStructureProgressLabel } from './websiteStructureProgressLabel.js';

/*** Keeps the source position of an inside progressbar label as evidence.
 *
 * The published ProgressBar has no label alignment property, so no prop value is chosen. Position is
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
  return label.observations
    .filter((observation) => fillsContainer(observation, container))
    .map(({ css, stateId, viewportId }) => {
      const value = {
        code: 'presentation-without-component-prop',
        message:
          'ProgressBar has no label alignment prop; the source position is kept as observed.',
        observed: {
          paddingLeft: css?.padding?.left ?? '',
          paddingRight: css?.padding?.right ?? '',
          textAlign: css?.textAlign ?? '',
        },
      };
      return {
        name: `unresolved:${stateId}:${viewportId}:label-presentation`,
        originalValues: [value],
        value,
      };
    });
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
