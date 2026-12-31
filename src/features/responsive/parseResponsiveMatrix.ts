import { isRecord } from '@ankhorage/utility/object';

import type {
  ResponsiveBounds,
  ResponsiveDimensions,
  ResponsiveElement,
  ResponsiveMatrix,
  ResponsiveViewport,
} from '../../types/responsive.js';

import { parseTargetEvidence } from './parseTargetEvidence.js';

/*** Parses the serializable responsive fact payload without assuming host runtime objects. */
export function parseResponsiveMatrix(value: unknown): null | ResponsiveMatrix {
  if (!isRecord(value)) return null;
  const { requiredBreakpointIds, requiredOrientations, viewports } = value;
  const parsedBreakpoints = parseStrings(requiredBreakpointIds);
  const parsedOrientations = parseOrientations(requiredOrientations);
  const parsedViewports = parseViewports(viewports);
  return parsedBreakpoints === null || parsedOrientations === null || parsedViewports === null
    ? null
    : {
        requiredBreakpointIds: parsedBreakpoints,
        requiredOrientations: parsedOrientations,
        viewports: parsedViewports,
      };
}

/*** Parses the measured viewport collection from a serializable fact payload. */
function parseViewports(value: unknown): null | readonly ResponsiveViewport[] {
  if (!Array.isArray(value)) return null;
  const viewports = value.map(parseViewport);
  return viewports.every(isViewport) ? viewports : null;
}

/*** Checks whether one parsed value is a complete responsive viewport. */
function isViewport(value: null | ResponsiveViewport): value is ResponsiveViewport {
  return value !== null;
}

/*** Parses one measured viewport while retaining only explicit responsive facts. */
function parseViewport(value: unknown): null | ResponsiveViewport {
  if (!isRecord(value) || !isRecord(value.layout)) return null;
  const { elements, id, orientation, size, zoom } = value;
  const { renderedWidth, scrollWidth } = value.layout;
  const parsedElements = parseElements(elements);
  return typeof id !== 'string' ||
    !isOrientation(orientation) ||
    !isPositiveFiniteNumber(zoom) ||
    !isDimensions(size) ||
    !isNonNegativeFiniteNumber(renderedWidth) ||
    !isNonNegativeFiniteNumber(scrollWidth) ||
    parsedElements === null
    ? null
    : {
        elements: parsedElements,
        id,
        layout: { renderedWidth, scrollWidth },
        orientation,
        size,
        zoom,
      };
}

/*** Parses the responsive element measurements from one viewport. */
function parseElements(value: unknown): null | readonly ResponsiveElement[] {
  if (!Array.isArray(value)) return null;
  const elements = value.map(parseElement);
  return elements.every(isElement) ? elements : null;
}

/*** Checks whether one parsed value is a complete responsive element. */
function isElement(value: null | ResponsiveElement): value is ResponsiveElement {
  return value !== null;
}

/*** Parses one measured text, control, or image element. */
function parseElement(value: unknown): null | ResponsiveElement {
  if (!isRecord(value) || !isRecord(value.bounds)) return null;
  const { fixedSize, focalPointBounds, id, kind, readingOrder, textLineCount, visualOrder } = value;
  const target = parseTargetEvidence(value);
  return typeof id !== 'string' ||
    !isElementKind(kind) ||
    !isBounds(value.bounds) ||
    !isNullableDimensions(fixedSize) ||
    !isNullableBounds(focalPointBounds) ||
    !isNullableFiniteNumber(readingOrder) ||
    !isNullablePositiveInteger(textLineCount) ||
    !isNullablePositiveFiniteNumber(value.textUnwrappedWidth) ||
    !isNullableFiniteNumber(visualOrder) ||
    target === null
    ? null
    : {
        bounds: value.bounds,
        fixedSize,
        focalPointBounds,
        id,
        kind,
        readingOrder,
        textLineCount,
        textUnwrappedWidth: value.textUnwrappedWidth,
        visualOrder,
        ...target,
      };
}

/*** Parses a serializable list of identifier strings. */
function parseStrings(value: unknown): null | readonly string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string') ? value : null;
}

/*** Parses the declared orientation coverage set from normalized facts. */
function parseOrientations(value: unknown): null | readonly ('landscape' | 'portrait')[] {
  return Array.isArray(value) && value.every(isOrientation) ? value : null;
}

/*** Checks the two portable orientation values accepted by the responsive fact contract. */
function isOrientation(value: unknown): value is 'landscape' | 'portrait' {
  return value === 'landscape' || value === 'portrait';
}

/*** Checks the semantic element kinds evaluated by this responsive family. */
function isElementKind(value: unknown): value is ResponsiveElement['kind'] {
  return value === 'control' || value === 'image' || value === 'text';
}

/*** Checks an optional numeric ordering fact whose unknown state is explicit. */
function isNullableFiniteNumber(value: unknown): value is null | number {
  return value === null || isFiniteNumber(value);
}

/*** Checks finite, positive viewport or fixed dimensions. */
function isDimensions(value: unknown): value is ResponsiveDimensions {
  return (
    isRecord(value) && isPositiveFiniteNumber(value.width) && isPositiveFiniteNumber(value.height)
  );
}

/*** Checks finite element or focal-point geometry with a positive rendered area. */
function isBounds(value: unknown): value is ResponsiveBounds {
  return (
    isDimensions(value) && isRecord(value) && isFiniteNumber(value.x) && isFiniteNumber(value.y)
  );
}

/*** Checks an explicitly absent or complete fixed-size measurement. */
function isNullableDimensions(value: unknown): value is null | ResponsiveDimensions {
  return value === null || isDimensions(value);
}

/*** Checks an explicitly absent or complete focal-point geometry measurement. */
function isNullableBounds(value: unknown): value is null | ResponsiveBounds {
  return value === null || isBounds(value);
}

/*** Checks a finite numeric measurement. */
function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/*** Checks a finite measurement that cannot be negative. */
function isNonNegativeFiniteNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0;
}

/*** Checks a finite measurement that must describe a non-zero dimension or zoom. */
function isPositiveFiniteNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value > 0;
}

/*** Checks an explicitly absent or positive whole line-count measurement. */
function isNullablePositiveInteger(value: unknown): value is null | number {
  return value === null || (isFiniteNumber(value) && Number.isInteger(value) && value > 0);
}

/*** Checks an explicitly absent or finite positive intrinsic inline-size measurement. */
function isNullablePositiveFiniteNumber(value: unknown): value is null | number {
  return value === null || isPositiveFiniteNumber(value);
}
