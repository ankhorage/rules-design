import type { SerializableValue } from '@ankhorage/contracts';

const GAP_LENGTH = /^\d+(?:\.\d+)?(?:px|rem|em|%)$/u;

/*** Splits a computed `gap` shorthand (`row-gap column-gap`) into the axis-specific canonical props.
 *
 * A single value or two equal values stay the scalar `gap`; differing axes become `rowGap` plus the
 * column axis, which Flex names `columnGap` and Grid names `colGap`. Only the canonical column
 * property of the given container kind is emitted, never both. Unresolved `normal` axes and
 * values that are not plain lengths are omitted instead of being passed on as a shorthand string.
 */
export function websiteStructureGapProps(
  gap: string,
  container: 'flex' | 'grid',
): Readonly<Record<string, SerializableValue>> {
  const tokens = gap.trim().split(/\s+/u);
  if (tokens.length > 2) return {};
  const [row = '', column = row] = tokens;
  const rowGap = isLength(row) ? row : null;
  const columnGap = isLength(column) ? column : null;
  if (rowGap !== null && rowGap === columnGap) return { gap: rowGap };
  return {
    ...(rowGap === null ? {} : { rowGap }),
    ...(columnGap === null ? {} : { [container === 'grid' ? 'colGap' : 'columnGap']: columnGap }),
  };
}

/*** Recognizes a concrete computed length, excluding `normal` and unparsable values. */
function isLength(value: string): boolean {
  return GAP_LENGTH.test(value);
}
