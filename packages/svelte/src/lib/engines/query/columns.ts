/**
 * `packRows` / `unpackRows`: a client index's rows as ONE string of columns,
 * for the trip from a route's load to the browser.
 *
 * SvelteKit serialises load data with devalue, which writes every value into
 * a flat table and every object as a list of indices into it. For a roster of
 * 2,000 rows that index table, not the data, is the largest part of the
 * payload: the same rows weigh about 135 KB gzip as objects and about 71 KB
 * as a column string (measured on a members list load). A string
 * crosses devalue as one value, and a column holds values of one kind side by
 * side, which is what gzip compresses best.
 *
 * Domain-free: the caller names the columns (every key a row can carry) and
 * which of them are optional, so an absent field comes back absent rather
 * than `null`.
 */

export interface RowColumns<T> {
  /** Every key a row can carry, in a fixed order. */
  readonly keys: readonly (keyof T & string)[];
  /** Keys whose `undefined` travels as `null` and is dropped again on unpack. */
  readonly optional?: readonly (keyof T & string)[];
}

interface Packed {
  /** The column keys, so a stale tab with an older shape fails loudly. */
  k: string[];
  /** One array per key, `n` values each. */
  c: unknown[][];
  n: number;
}

export function packRows<T extends object>(
  columns: RowColumns<T>,
  rows: readonly T[],
): string {
  const c = columns.keys.map((key) =>
    rows.map((row) => (row[key] === undefined ? null : row[key])),
  );
  const packed: Packed = { k: [...columns.keys], c, n: rows.length };
  return JSON.stringify(packed);
}

export function unpackRows<T extends object>(
  columns: RowColumns<T>,
  text: string,
): T[] {
  const packed = JSON.parse(text) as Packed;
  if (
    packed.k.length !== columns.keys.length ||
    packed.k.some((key, i) => key !== columns.keys[i])
  ) {
    throw new Error(
      `packed rows carry columns ${packed.k.join(",")}, expected ${columns.keys.join(",")}`,
    );
  }
  const optional = new Set<string>(columns.optional ?? []);
  const rows: T[] = [];
  for (let r = 0; r < packed.n; r++) {
    const row: Record<string, unknown> = {};
    for (let i = 0; i < packed.k.length; i++) {
      const key = packed.k[i]!;
      const value = packed.c[i]![r];
      if (value === null && optional.has(key)) continue;
      row[key] = value;
    }
    rows.push(row as T);
  }
  return rows;
}
