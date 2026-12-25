import type {
  WebsiteAuthoredStyle,
  WebsiteAuthoredValue,
  WebsiteNodeObservation,
} from '@ankhorage/contracts/website';

const SCHEME_DEPENDENCE = /prefers-color-scheme|light-dark\(/iu;

/*** Recognizes a color whose own authored evidence binds it to a color scheme that was not fully observed.
 *
 * Only the declarations of the projected property count: a media condition or `light-dark()` on the
 * declaration or on its `var()` resolution. Dark rules elsewhere in the source prove nothing about
 * it. Observations of both schemes prove or disprove the value themselves.
 */
export function websiteStructureSchemeBoundColor(
  observations: readonly WebsiteNodeObservation[],
  declarations: (authored: WebsiteAuthoredStyle) => readonly (undefined | WebsiteAuthoredValue)[],
): boolean {
  const emulated = new Set(observations.map((item) => item.authored?.colorScheme.emulated));
  if (emulated.has('light') && emulated.has('dark')) return false;
  return observations.some(
    ({ authored }) => authored !== undefined && declarations(authored).some(dependsOnColorScheme),
  );
}

/*** Reads scheme dependence from one authored declaration and its substituted form. */
function dependsOnColorScheme(declaration: undefined | WebsiteAuthoredValue): boolean {
  if (declaration?.status !== 'authored') return false;
  const { condition, resolved, value } = declaration;
  const substituted = resolved?.status === 'resolved' ? [resolved.condition, resolved.value] : [];
  return [condition, value, ...substituted].some(
    (text) => text !== null && SCHEME_DEPENDENCE.test(text),
  );
}
