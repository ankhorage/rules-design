import type { SerializableValue } from '@ankhorage/contracts';
import type {
  WebsiteNodeObservation,
  WebsiteObservedNode,
  WebsiteRecognizedProp,
} from '@ankhorage/contracts/website';
import { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';

import { websiteAuthoredStyleValue } from '../../utils/websiteAuthoredStyleValue.js';

import { websiteStructureAuthoredProps } from './websiteStructureAuthoredProps.js';
import { websiteStructureColorObservations } from './websiteStructureColorObservations.js';
import { websiteStructureDividerProps } from './websiteStructureDividerProps.js';

interface ViewportColor {
  /** Null when the viewport proves no paint for the prop. */
  readonly color: null | string;
  readonly evidence: SerializableValue;
}

type ColorReader = (
  node: WebsiteObservedNode,
  observation: WebsiteNodeObservation,
) => ViewportColor;

const PAINTED_WIDTH = /^(?:0*[1-9]\d*(?:\.\d+)?|0*\.\d*[1-9]\d*)px$/u;

/*** Keeps every observation's evidence for a component color that no single value can state.
 *
 * Component colors have no per-viewport or per-scheme form, so differing observations leave the prop
 * absent. Each compared observation is then recorded as unresolved evidence of that prop, with its
 * emulated color scheme and color origin, including observations that prove no paint; nothing is
 * chosen or reconstructed here. A difference is attributed to the color scheme only when every
 * observation records its scheme and all viewports of each scheme agree.
 */
export function websiteStructureViewportColorProps(
  node: WebsiteObservedNode,
  componentType: string,
): readonly WebsiteRecognizedProp[] {
  const observations = websiteStructureColorObservations(node);
  return colorReaders(componentType).flatMap(([name, read]) => {
    const readings = observations.map((observation) => ({
      observation,
      ...read(node, observation),
    }));
    if (new Set(readings.map((reading) => reading.color)).size < 2) return [];
    const difference = differsOnlyByScheme(readings) ? 'scheme' : 'viewport';
    return readings.map(({ evidence, observation }) => {
      const value = {
        code: `${difference}-color-difference`,
        ...(observation.authored === undefined
          ? {}
          : { colorScheme: websiteAuthoredStyleValue(observation.authored.colorScheme) }),
        message: `Component prop ${name} has no per-${difference} color form.`,
        observed: evidence,
      };
      return {
        name: `unresolved:${observation.stateId}:${observation.viewportId}:${difference}-color:${name}`,
        originalValues: [value],
        value,
      };
    });
  });
}

/*** Recognizes a difference that recorded color schemes explain without any viewport difference. */
function differsOnlyByScheme(
  readings: readonly (ViewportColor & { readonly observation: WebsiteNodeObservation })[],
): boolean {
  return readings.every(({ color, observation }) => {
    const scheme = observation.authored?.colorScheme.emulated ?? 'unknown';
    return (
      scheme !== 'unknown' &&
      readings.every(
        (other) =>
          other.observation.authored?.colorScheme.emulated !== scheme || other.color === color,
      )
    );
  });
}

/*** Lists the color props that factual recognition projects for one published component. */
function colorReaders(componentType: string): readonly (readonly [string, ColorReader])[] {
  const props = new Set(
    Object.values(ZORA_COMPONENT_META)
      .filter((component) => component.name === componentType)
      .flatMap((component) => Object.keys(component.props)),
  );
  const isDivider = componentType === 'Divider';
  const readers: readonly (readonly [string, ColorReader])[] = [
    ['bg', readBackground],
    // A divider states its line through `color`, never a second time as a box border.
    ...(isDivider ? [] : ([['borderColor', readBorderColor]] as const)),
    ...(isDivider ? ([['color', readDividerColor]] as const) : []),
    ...(componentType === 'Icon' ? ([['color', readForegroundColor]] as const) : []),
  ];
  return readers.filter(([name]) => props.has(name));
}

/*** Reads the authored surface color the background projection accepts. */
function readBackground(
  _node: WebsiteObservedNode,
  observation: WebsiteNodeObservation,
): ViewportColor {
  const { bg } = websiteStructureAuthoredProps(observation.authored);
  const background = observation.authored?.background;
  return {
    color: typeof bg === 'string' ? bg : null,
    evidence: background === undefined ? null : websiteAuthoredStyleValue(background),
  };
}

/*** Reads the computed color of a border that is actually painted. */
function readBorderColor(
  _node: WebsiteObservedNode,
  observation: WebsiteNodeObservation,
): ViewportColor {
  const { borderColor = '', borderWidth = '' } = observation.css ?? {};
  return {
    color: PAINTED_WIDTH.test(borderWidth) && !isTransparent(borderColor) ? borderColor : null,
    evidence: { borderColor, borderWidth },
  };
}

/*** Reads the line color one viewport's authored divider evidence proves. */
function readDividerColor(
  node: WebsiteObservedNode,
  observation: WebsiteNodeObservation,
): ViewportColor {
  const { color } = websiteStructureDividerProps({ ...node, observations: [observation] });
  const divider = observation.authored?.divider;
  return {
    color: typeof color === 'string' ? color : null,
    evidence: divider === undefined ? null : JSON.stringify(divider),
  };
}

/*** Reads the computed foreground paint an image-backed icon projects, with its authored origin. */
function readForegroundColor(
  _node: WebsiteObservedNode,
  observation: WebsiteNodeObservation,
): ViewportColor {
  const color = observation.css?.color ?? '';
  const origin = observation.authored?.foreground;
  return {
    color: color === '' || isTransparent(color) ? null : color,
    evidence: {
      color,
      ...(origin === undefined ? {} : { origin: websiteAuthoredStyleValue(origin) }),
    },
  };
}

/*** Recognizes the browser's transparent color literals without tokenizing colors. */
function isTransparent(value: string): boolean {
  return value === 'transparent' || /^rgba\([^)]*,\s*0\s*\)$/u.test(value);
}
