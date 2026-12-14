/**
 * The sort contract every sortable list shares: one key and a direction, or
 * no sort at all, and its URL form (`date` ascending, `-date` descending).
 */

export type SortDirection = "asc" | "desc";

/**
 * The active sort: a key and its direction, or `null` for none. A sort key
 * never starts with `-`: the URL form reads a leading minus as descending,
 * so such a key would not round-trip.
 */
export type SortState<K extends string = string> = {
  key: K;
  direction: SortDirection;
} | null;

/**
 * The URL form of a sort: the key for ascending, the key after a minus for
 * descending, `""` for no sort.
 *
 * ```ts
 * serializeSort({ key: "date", direction: "desc" }); // "-date"
 * ```
 */
export function serializeSort<K extends string>(sort: SortState<K>): string {
  if (!sort) return "";
  return sort.direction === "desc" ? `-${sort.key}` : sort.key;
}

/**
 * Reads a sort from its URL form. Only a key the list declares is accepted:
 * anything else (an empty or missing value, an unknown key, a stray minus)
 * is `null`, so a hand-edited URL never sorts by a column that does not
 * exist.
 *
 * ```ts
 * parseSort("-date", ["date", "name"]); // { key: "date", direction: "desc" }
 * parseSort("-size", ["date", "name"]); // null
 * ```
 */
export function parseSort<K extends string>(
  raw: string | null | undefined,
  keys: readonly K[] | ReadonlySet<K>,
): SortState<K> {
  const text = raw?.trim() ?? "";
  const desc = text.startsWith("-");
  const key = desc ? text.slice(1) : text;
  if (!key) return null;
  const known: ReadonlySet<string> = keys instanceof Set ? keys : new Set(keys);
  if (!known.has(key)) return null;
  return { key: key as K, direction: desc ? "desc" : "asc" };
}
