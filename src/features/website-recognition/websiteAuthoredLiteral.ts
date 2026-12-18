import type { WebsiteAuthoredValue } from '@ankhorage/contracts/website';

/*** Reads the literal an authored declaration states for every viewport, or null when it is conditional or unproven.
 *
 * A declaration that references custom properties carries a `resolved` substitution; that proven
 * value is read instead of the `var()` expression, and it applies only when neither the
 * declaration nor the substituted custom properties depend on a media or container condition. The
 * author's original literal stays untouched on the contract; no value is derived from measured or
 * computed capture pixels.
 */
export function websiteAuthoredLiteral(value: undefined | WebsiteAuthoredValue): null | string {
  if (value?.status !== 'authored' || value.condition !== null) return null;
  if (value.resolved === undefined) return value.value.trim();
  return value.resolved.status === 'resolved' && value.resolved.condition === null
    ? value.resolved.value.trim()
    : null;
}
