/**
 * `foldDe`: the one text fold every list search runs, in the browser, on the
 * server and in ⌘K. `fold_de(text)` in SQL (migration `list_query_search`) is
 * the same function; the shared match table and the corpus test in
 * `tests/integration/list-query-sql.test.ts` keep the two from drifting.
 *
 * The steps, in order, on both sides:
 *
 * 1. Strip accents. SQL calls `unaccent('unaccent', …)`; TS uses NFKD plus
 *    stripping the combining marks, and takes unaccent's answer from
 *    `FOLD_EXCEPTIONS` where the two differ (`ß` -> `ss`, `ø` -> `o`, `–` -> `-`).
 * 2. Lower case.
 * 3. `ß` -> `ss` (a capital `ẞ` lowers to `ß` only in step 2).
 * 4. The German digraphs `ae`, `oe`, `ue` -> `a`, `o`, `u`, in that order.
 *
 * So „Müller“, „Mueller“ and „Muller“ all fold to `muller`, and the query is
 * folded the same way, which is why typing „Mueller“ finds Frau Müller.
 *
 * KNOWN OVER-MATCH, accepted: step 4 also folds digraphs that are not umlauts.
 * „Manuel“ folds to `manul`, so a search for „Manul“ finds Manuel, and „Michael“
 * folds to `michal`. The alternative (no digraph folding) would make „Mueller“
 * miss „Müller“, which is the search people actually type. A test pins it.
 */

import { FOLD_EXCEPTIONS } from "./fold-table.js";

const EXCEPTIONS: ReadonlyMap<string, string> = new Map(
  FOLD_EXCEPTIONS.map((entry) => [entry.charAt(0), entry.slice(1)]),
);

/**
 * Combining marks NFKD leaves behind: Combining Diacritical Marks and their
 * Extended, Supplement and for-Symbols blocks, and the combining half marks.
 * Spelled as ranges (not `\p{M}`) so the set is the same one the SQL side's
 * corpus test proves.
 */
const COMBINING_RANGES: ReadonlyArray<readonly [number, number]> = [
  [0x300, 0x36f],
  [0x1ab0, 0x1aff],
  [0x1dc0, 0x1dff],
  [0x20d0, 0x20ff],
  [0xfe20, 0xfe2f],
];
// Built from code points: a literal class of combining marks trips
// no-misleading-character-class, and this way the ranges read as numbers.
const COMBINING = new RegExp(
  `[${COMBINING_RANGES.map(([a, b]) => `${String.fromCharCode(a)}-${String.fromCharCode(b)}`).join("")}]`,
  "g",
);

/** Printable ASCII never needs step 1, which keeps the common path cheap. */
const ASCII = /^[\x20-\x7e]*$/;

function stripChar(ch: string): string {
  const exception = EXCEPTIONS.get(ch);
  if (exception !== undefined) return exception;
  return ch.normalize("NFKD").replace(COMBINING, "");
}

function digraphs(s: string): string {
  return s.replaceAll("ae", "a").replaceAll("oe", "o").replaceAll("ue", "u");
}

/** Fold one string. `null` and `undefined` fold to the empty string. */
export function foldDe(input: string | null | undefined): string {
  if (!input) return "";
  if (ASCII.test(input)) return digraphs(input.toLowerCase());
  // Lowered per character, as SQL's lower() does: a context-sensitive
  // whole-string lowering (Greek final sigma) would differ from the server.
  let stripped = "";
  for (const ch of input) stripped += stripChar(ch).toLowerCase();
  return digraphs(stripped.replaceAll("ß", "ss"));
}

/**
 * The text a row is searched by: the declared text fields, folded and joined by
 * one space, nulls as empty. The SQL `search_text` generated columns are built
 * the same way (`fold_de(coalesce(a, '') || ' ' || coalesce(b, ''))`), so for a
 * client list this string equals the column a server list searches.
 */
export function searchTextOf(
  values: ReadonlyArray<string | null | undefined>,
): string {
  return foldDe(values.map((v) => v ?? "").join(" "));
}

/**
 * A folded string that remembers where each of its characters came from.
 * `start[i]` and `end[i]` are the UTF-16 offsets in the source of the
 * character `folded[i]` was made from (a digraph's one output character spans
 * both source letters; `ß` -> `ss` gives two output characters one source).
 */
export interface FoldMap {
  folded: string;
  start: number[];
  end: number[];
}

/**
 * `foldDe` with an offset map, for `Highlight`: a match found in the folded
 * text maps back to the source span to mark, so the query `muller` marks all
 * of „Müller“ and `mul` marks „Muel“ in „Mueller“. `foldWithMap(s).folded` is
 * always `foldDe(s)` (a property test pins it).
 */
export function foldWithMap(input: string | null | undefined): FoldMap {
  const chars: string[] = [];
  const start: number[] = [];
  const end: number[] = [];
  if (!input) return { folded: "", start, end };

  // Steps 1 to 3, one source character at a time.
  let offset = 0;
  for (const ch of input) {
    const from = offset;
    offset += ch.length;
    const lowered = stripChar(ch).toLowerCase().replaceAll("ß", "ss");
    for (const out of lowered) {
      chars.push(out);
      start.push(from);
      end.push(offset);
    }
  }

  // Step 4: three passes with `replaceAll` semantics (left to right, non
  // overlapping), each merging a pair into its first letter.
  let cur = { chars, start, end };
  for (const [a, b] of [
    ["a", "e"],
    ["o", "e"],
    ["u", "e"],
  ] as const) {
    const next = {
      chars: [] as string[],
      start: [] as number[],
      end: [] as number[],
    };
    for (let i = 0; i < cur.chars.length; i++) {
      if (cur.chars[i] === a && cur.chars[i + 1] === b) {
        next.chars.push(a);
        next.start.push(cur.start[i]!);
        next.end.push(cur.end[i + 1]!);
        i++;
      } else {
        next.chars.push(cur.chars[i]!);
        next.start.push(cur.start[i]!);
        next.end.push(cur.end[i]!);
      }
    }
    cur = next;
  }
  return { folded: cur.chars.join(""), start: cur.start, end: cur.end };
}
