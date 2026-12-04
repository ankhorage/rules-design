import type { SerializableValue } from '@ankhorage/contracts';
import type { WebsiteComputedCss, WebsiteObservedNode } from '@ankhorage/contracts/website';

/*** Projects directly compatible measured layout evidence without translating it into design tokens. */
export function websiteStructureLayoutProps(
  node: WebsiteObservedNode,
): Readonly<Record<string, SerializableValue>> {
  const observation = node.observations.find(
    (item) => item.availability.status === 'available' && item.css !== null && item.rect !== null,
  );
  if (observation === undefined || observation.css === null || observation.rect === null) return {};
  const { css, rect } = observation;
  return { ...boxProps(css, rect), ...flexProps(css), ...surfaceProps(css) };
}

/*** Maps directly measured box dimensions and uniform spacing. */
function boxProps(
  css: WebsiteComputedCss,
  rect: { readonly height: number; readonly width: number },
): Readonly<Record<string, SerializableValue>> {
  const padding = uniformEdge(css.padding);
  const margin = uniformEdge(css.margin);
  return {
    ...(padding === null ? {} : { p: padding }),
    ...(margin === null ? {} : { m: margin }),
    ...(css.gap === 'normal' ? {} : { gap: css.gap }),
    ...(rect.width > 0 ? { width: rect.width } : {}),
    ...(rect.height > 0 ? { height: rect.height } : {}),
  };
}

/*** Maps only published View-compatible flex alignment values. */
function flexProps(css: WebsiteComputedCss): Readonly<Record<string, SerializableValue>> {
  const align = ['flex-start', 'center', 'flex-end', 'stretch', 'baseline'].includes(css.alignItems)
    ? css.alignItems
    : undefined;
  const justify = [
    'flex-start',
    'center',
    'flex-end',
    'space-between',
    'space-around',
    'space-evenly',
  ].includes(css.justifyContent)
    ? css.justifyContent
    : undefined;
  return {
    ...(css.flexDirection === 'row' || css.flexDirection === 'column'
      ? { direction: css.flexDirection }
      : {}),
    ...(align === undefined ? {} : { align }),
    ...(justify === undefined ? {} : { justify }),
  };
}

/*** Retains measured surface literals only where the ZORA schema accepts the raw value. */
function surfaceProps(css: WebsiteComputedCss): Readonly<Record<string, SerializableValue>> {
  const borderWidth = cssPixelNumber(css.borderWidth);
  return {
    ...(isTransparent(css.backgroundColor) ? {} : { bg: css.backgroundColor }),
    ...(borderWidth === null || isTransparent(css.borderColor)
      ? {}
      : { borderColor: css.borderColor, borderWidth }),
  };
}

/*** Retains a CSS edge value only when every observed side is identical. */
function uniformEdge(edges: WebsiteComputedCss['padding']): string | null {
  const values = [edges.top, edges.right, edges.bottom, edges.left];
  return values.every((value) => value === values[0]) ? (values[0] ?? null) : null;
}

/*** Parses a measured pixel border only when the browser supplied one exact numeric value. */
function cssPixelNumber(value: string): number | null {
  const match = /^(\d+(?:\.\d+)?)px$/u.exec(value);
  return match === null ? null : Number(match[1]);
}

/*** Recognizes the browser's transparent color literals without tokenizing colors. */
function isTransparent(value: string): boolean {
  return value === 'transparent' || /^rgba\([^)]*,\s*0\s*\)$/u.test(value);
}
