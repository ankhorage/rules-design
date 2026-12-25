import type { WebsiteNodeObservation, WebsiteObservedNode } from '@ankhorage/contracts/website';

import { websiteStructureProgressFill } from './websiteStructureProgressFill.js';

/** A comma outside parentheses, so timing functions such as `cubic-bezier()` stay whole. */
const LIST_SEPARATOR = /,(?![^()]*\))/u;
const DURATION = /(?:^|\s)(\d*\.?\d+)m?s(?=\s|$)/u;
const WIDTH_MOTION = new Set(['all', 'transform', 'width']);

/*** States `animated` only when the source both declares a fill motion and was observed moving. */
export function websiteStructureProgressAnimation(
  progress: WebsiteObservedNode,
  sourceChildren: readonly WebsiteObservedNode[],
): Readonly<{ animated?: true }> {
  const fill = websiteStructureProgressFill(progress, sourceChildren);
  return fill !== null && declaresMotion(fill) && wasObservedMoving(fill) ? { animated: true } : {};
}

/*** Recognizes a width transition with a duration, or a keyframe animation, on the fill. */
function declaresMotion(fill: WebsiteObservedNode): boolean {
  return fill.observations.some(({ animationEvidence, css }) => {
    const transitions = [css?.transition, animationEvidence?.target.transition.value];
    const animations = [css?.animation, animationEvidence?.target.animation.value];
    return (
      transitions.some((value) => (value ?? '').split(LIST_SEPARATOR).some(movesWidth)) ||
      animations.some(runs)
    );
  });
}

/*** Reads one computed transition entry: its property and a duration above zero. */
function movesWidth(entry: string): boolean {
  const [first = ''] = entry.trim().split(/\s+/u);
  // Browsers may omit the default `all` from the shorthand, leaving the duration first.
  const property = /^\.?\d/u.test(first) ? 'all' : first;
  return WIDTH_MOTION.has(property) && Number(DURATION.exec(entry)?.[1] ?? 0) > 0;
}

/*** Recognizes a named computed animation with a duration above zero. */
function runs(value: null | string | undefined): boolean {
  return (value ?? '')
    .split(LIST_SEPARATOR)
    .some(
      (entry) => !/(^|\s)none(\s|$)/u.test(entry) && Number(DURATION.exec(entry)?.[1] ?? 0) > 0,
    );
}

/*** Requires two different fill widths within one viewport, which layout alone does not produce. */
function wasObservedMoving(fill: WebsiteObservedNode): boolean {
  const widths = fill.observations.flatMap(
    ({ rect, viewportId }: WebsiteNodeObservation): readonly (readonly [string, number])[] =>
      rect === null ? [] : [[viewportId, rect.width]],
  );
  return widths.some(([viewport, width]) =>
    widths.some(([other, candidate]) => other === viewport && Math.abs(candidate - width) > 1),
  );
}
