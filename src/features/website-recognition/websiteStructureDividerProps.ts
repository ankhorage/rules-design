import type { SerializableValue } from '@ankhorage/contracts';
import type {
  WebsiteAuthoredBorder,
  WebsiteAuthoredStyle,
  WebsiteObservedNode,
} from '@ankhorage/contracts/website';

import { websiteAuthoredLiteral } from './websiteAuthoredLiteral.js';
import { websiteStructureColorObservations } from './websiteStructureColorObservations.js';

type DividerOrientation = 'horizontal' | 'vertical';

interface DividerProps {
  readonly color: string;
  readonly orientation: DividerOrientation;
  readonly thickness: number;
}

const SIDE_ORIENTATIONS = new Map<
  keyof NonNullable<WebsiteAuthoredStyle['divider']['sides']>,
  DividerOrientation
>([
  ['bottom', 'horizontal'],
  ['left', 'vertical'],
  ['right', 'vertical'],
  ['top', 'horizontal'],
]);

/*** Projects one consistently authored physical divider border through published ZORA Divider props.
 * Viewports are compared within one observed state and color scheme.
 */
export function websiteStructureDividerProps(
  node: WebsiteObservedNode,
): Readonly<Record<string, SerializableValue>> {
  const authored = websiteStructureColorObservations(node).map(
    (observation) => observation.authored,
  );
  if (authored.length === 0) return {};
  const sideEvidence = authored.map((style) => style?.divider.sides);
  return sideEvidence.every((sides) => sides === undefined)
    ? sharedLegacyDividerProps(authored)
    : projectedSideProps(authored, sideEvidence);
}

/*** Requires every comparable viewport to state the same unsided divider color and thickness. */
function sharedLegacyDividerProps(
  authored: readonly (undefined | WebsiteAuthoredStyle)[],
): Readonly<Record<string, SerializableValue>> {
  const projections = authored.map((style) => legacyDividerProps(style?.divider));
  const [first = {}] = projections;
  const shared = JSON.stringify(first);
  return projections.every((projection) => JSON.stringify(projection) === shared) ? first : {};
}

/*** Retains the pre-side contract projection for documents whose divider evidence has not changed. */
function legacyDividerProps(
  divider: undefined | WebsiteAuthoredStyle['divider'],
): Readonly<Record<string, SerializableValue>> {
  if (websiteAuthoredLiteral(divider?.style) !== 'solid') return {};
  const color = websiteAuthoredLiteral(divider?.color);
  const thickness = pixelNumber(websiteAuthoredLiteral(divider?.width) ?? '');
  return color === null || isTransparent(color) || thickness === null ? {} : { color, thickness };
}

/*** Requires every captured authored state to prove the same physical divider side and visual values. */
function projectedSideProps(
  authored: readonly (undefined | WebsiteAuthoredStyle)[],
  sides: readonly (undefined | WebsiteAuthoredStyle['divider']['sides'])[],
): Readonly<Record<string, SerializableValue>> {
  const projections = sides.map((side, index) =>
    side === undefined ? null : sideProjection(side, authored.at(index)),
  );
  const [first] = projections;
  return first !== null && projections.every((projection) => equalDividerProps(projection, first))
    ? { color: first.color, orientation: first.orientation, thickness: first.thickness }
    : {};
}

/*** Converts exactly one physical side into the color, thickness, and orientation ZORA publishes. */
function sideProjection(
  sides: NonNullable<WebsiteAuthoredStyle['divider']['sides']>,
  authored: undefined | WebsiteAuthoredStyle,
): DividerProps | null {
  const borders = Object.entries(sides) as readonly (readonly [
    keyof NonNullable<WebsiteAuthoredStyle['divider']['sides']>,
    WebsiteAuthoredBorder,
  ])[];
  const entry = borders.at(0);
  if (entry === undefined || borders.length !== 1 || authored === undefined) return null;
  const [side, border] = entry;
  const orientation = SIDE_ORIENTATIONS.get(side);
  const color = borderColor(border, authored.colorScheme.variants);
  const thickness = pixelNumber(websiteAuthoredLiteral(border.width) ?? '');
  return orientation === undefined ||
    color === null ||
    thickness === null ||
    websiteAuthoredLiteral(border.style) !== 'solid'
    ? null
    : { color, orientation, thickness };
}

/*** Reads a proven border color without treating an unresolved or alternate theme value as a literal. */
function borderColor(
  border: WebsiteAuthoredBorder,
  colorSchemeVariants: WebsiteAuthoredStyle['colorScheme']['variants'],
): null | string {
  const color = websiteAuthoredLiteral(border.color);
  const usesCustomProperty =
    border.color.status === 'authored' && border.color.value.includes('var(');
  return color === null ||
    isTransparent(color) ||
    (usesCustomProperty && colorSchemeVariants?.length !== 0)
    ? null
    : color;
}

/*** Compares complete projected facts so responsive source differences never become a fabricated scalar. */
function equalDividerProps(
  candidate: DividerProps | null,
  expected: DividerProps,
): candidate is DividerProps {
  return (
    candidate?.color === expected.color &&
    candidate.orientation === expected.orientation &&
    candidate.thickness === expected.thickness
  );
}

/*** Parses the positive pixel thickness the published Divider contract accepts. */
function pixelNumber(value: string): null | number {
  const match = /^(\d+(?:\.\d+)?)px$/u.exec(value);
  const thickness = match?.[1] === undefined ? null : Number(match[1]);
  return thickness === null || thickness <= 0 ? null : thickness;
}

/*** Rejects transparent colors instead of allowing a renderer default to invent a visible divider. */
function isTransparent(value: string): boolean {
  return value === 'transparent' || /^rgba\([^)]*,\s*0\s*\)$/u.test(value);
}
