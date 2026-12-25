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
  readonly color?: string;
  readonly orientation?: DividerOrientation;
  readonly thickness?: number;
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
 * Viewports and color schemes are compared within one observed state. Color, thickness and
 * orientation are separate published props, so each is projected when every observation proves it.
 */
export function websiteStructureDividerProps(
  node: WebsiteObservedNode,
): Readonly<Record<string, SerializableValue>> {
  const authored = websiteStructureColorObservations(node).map(
    (observation) => observation.authored,
  );
  const unsided = authored.every((style) => style?.divider.sides === undefined);
  return sharedDividerProps(
    authored.map((style) => (unsided ? legacyDividerProps(style?.divider) : sideProjection(style))),
  );
}

/*** Keeps each prop only when every observation proves that same value. */
function sharedDividerProps(
  projections: readonly DividerProps[],
): Readonly<Record<string, SerializableValue>> {
  const [first = {}] = projections;
  return Object.fromEntries(
    Object.entries(first).filter(([name, value]) =>
      projections.every((projection) =>
        Object.entries(projection).some(
          ([candidateName, candidate]) => candidateName === name && candidate === value,
        ),
      ),
    ),
  );
}

/*** Retains the pre-side contract projection for documents whose divider evidence has not changed. */
function legacyDividerProps(divider: undefined | WebsiteAuthoredStyle['divider']): DividerProps {
  if (websiteAuthoredLiteral(divider?.style) !== 'solid') return {};
  const color = websiteAuthoredLiteral(divider?.color);
  const thickness = pixelNumber(websiteAuthoredLiteral(divider?.width) ?? '');
  return {
    ...(color === null || isTransparent(color) ? {} : { color }),
    ...(thickness === null ? {} : { thickness }),
  };
}

/*** Converts exactly one solid physical side into the color, thickness, and orientation it proves. */
function sideProjection(authored: undefined | WebsiteAuthoredStyle): DividerProps {
  const borders = Object.entries(authored?.divider.sides ?? {}) as readonly (readonly [
    keyof NonNullable<WebsiteAuthoredStyle['divider']['sides']>,
    WebsiteAuthoredBorder,
  ])[];
  const entry = borders.at(0);
  if (entry === undefined || borders.length !== 1 || authored === undefined) return {};
  const [side, border] = entry;
  if (websiteAuthoredLiteral(border.style) !== 'solid') return {};
  const orientation = SIDE_ORIENTATIONS.get(side);
  const color = borderColor(border, authored.colorScheme.variants);
  const thickness = pixelNumber(websiteAuthoredLiteral(border.width) ?? '');
  return {
    ...(color === null ? {} : { color }),
    ...(orientation === undefined ? {} : { orientation }),
    ...(thickness === null ? {} : { thickness }),
  };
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
