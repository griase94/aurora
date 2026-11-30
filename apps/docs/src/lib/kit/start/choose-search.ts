import type { ChooseMissing, ChooseRow } from "../handbuch/generated";

/**
 * The search on Start/Choose a component, as plain functions so a unit test
 * can prove what it finds (tests/unit/kit-choose-search.test.ts).
 *
 * The rules:
 * - Every word of the query must match, in any order ("total money" finds
 *   "A money total"), each at the START of a word: "date" finds "Date" and
 *   "DateField", not "update".
 * - A hit must be visible. A row matches on what the page shows (the task,
 *   the component's name, its props, the pages that send a reader there, the
 *   group). The component's purpose sentence is not on the row, so a word
 *   matches it only as a whole word ("date", not "Dateien"), and the page then
 *   shows that sentence with the word marked (`viaPurpose`).
 * - A component whose NAME matches is listed first (nameMatches), above the
 *   groups, so "date" puts DateField at the top, not at the end of the page.
 */
export const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

/** "AmountField" also as "amount field": "amount" finds it. */
export const spaced = (name: string) =>
  name.replace(/([a-z0-9])([A-Z])/g, "$1 $2");

/**
 * A few words a reader types for a situation the pages name differently.
 * Kept short on purpose: each entry is a real miss from a review run
 * ("delete" found Button only, while the pages say "destructive" and
 * "irreversible").
 */
const ALSO: Record<string, string[]> = {
  delete: ["destructive", "irreversible"],
  remove: ["destructive"],
  irreversible: ["destructive"],
};

export function tokens(query: string): string[] {
  return fold(query)
    .split(/[\s,]+/)
    .filter(Boolean);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Every way a token can be satisfied: itself and the words in ALSO. */
const variants = (t: string) => [t, ...(ALSO[t] ?? [])];

/** A word of `text` starts with `token`. */
export function startsWord(text: string, token: string): boolean {
  return new RegExp(`(?:^|[^a-z0-9])${escape(token)}`).test(text);
}

/** `token` is a whole word of `text` (a plural `s` allowed). */
function wholeWord(text: string, token: string): boolean {
  return new RegExp(
    `(?:^|[^a-z0-9])${escape(token)}(?:e?s)?(?:$|[^a-z0-9])`,
  ).test(text);
}

/** What a row shows on the page, folded. */
export function rowText(r: ChooseRow): string {
  return fold(
    [
      r.intent,
      r.component,
      spaced(r.component),
      r.group,
      r.kind === "instead" ? r.from : "",
      ...(r.alsoFrom ?? []),
      ...(r.props ?? []),
    ].join(" "),
  );
}

export function missingText(m: ChooseMissing): string {
  return fold(`${m.component} ${spaced(m.component)} ${m.group}`);
}

export interface RowMatch {
  row: ChooseRow;
  /** At least one query word matched only the (otherwise hidden) purpose. */
  viaPurpose: boolean;
}

export function matchRows(rows: ChooseRow[], query: string): RowMatch[] {
  const ts = tokens(query);
  if (ts.length === 0) return rows.map((row) => ({ row, viaPurpose: false }));
  const out: RowMatch[] = [];
  for (const row of rows) {
    const shown = rowText(row);
    const purpose = row.kind === "purpose" ? "" : fold(row.purpose ?? "");
    let viaPurpose = false;
    const all = ts.every((t) => {
      if (variants(t).some((v) => startsWord(shown, v))) return true;
      if (purpose && variants(t).some((v) => wholeWord(purpose, v))) {
        viaPurpose = true;
        return true;
      }
      return false;
    });
    if (all) out.push({ row, viaPurpose });
  }
  return out;
}

export function filterRows(rows: ChooseRow[], query: string): ChooseRow[] {
  return matchRows(rows, query).map((m) => m.row);
}

export function filterMissing(
  list: ChooseMissing[],
  query: string,
): ChooseMissing[] {
  const ts = tokens(query);
  if (ts.length === 0) return list;
  return list.filter((m) => {
    const text = missingText(m);
    return ts.every((t) => startsWord(text, t));
  });
}

/**
 * The components whose name the query names: every word starts a word of the
 * name ("date" → DateField, "amount field" → AmountField), or the query,
 * spaces removed, starts the name ("datefield"). An exact name leads.
 */
export function nameMatches(names: string[], query: string): string[] {
  const ts = tokens(query);
  if (ts.length === 0) return [];
  const joined = ts.join("");
  const hits = names.filter((n) => {
    const words = fold(spaced(n));
    return fold(n).startsWith(joined) || ts.every((t) => startsWord(words, t));
  });
  const exact = (n: string) => (fold(n) === joined ? 0 : 1);
  return [...new Set(hits)].sort(
    (a, b) => exact(a) - exact(b) || a.length - b.length || a.localeCompare(b),
  );
}

/**
 * `text` split into runs, the runs that a query word (or its ALSO word)
 * starts marked, so the page can show WHY a purpose sentence matched.
 */
export function marked(
  text: string,
  query: string,
): { text: string; mark: boolean }[] {
  const ts = tokens(query).flatMap(variants);
  if (ts.length === 0) return [{ text, mark: false }];
  // Folding keeps every character's position for Latin text: NFD splits an
  // accented letter into letter + mark, and the mark is dropped again. A
  // text whose folded length differs is shown unmarked rather than misaligned.
  const folded = fold(text);
  if (folded.length !== text.length) return [{ text, mark: false }];
  const marks = new Array<boolean>(text.length).fill(false);
  for (const t of ts) {
    const re = new RegExp(`(?:^|[^a-z0-9])(${escape(t)}[a-z0-9]*)`, "g");
    for (const m of folded.matchAll(re)) {
      const start = (m.index ?? 0) + m[0].length - m[1]!.length;
      for (let i = start; i < start + m[1]!.length; i++) marks[i] = true;
    }
  }
  const runs: { text: string; mark: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = runs[runs.length - 1];
    if (last && last.mark === marks[i]) last.text += text[i];
    else runs.push({ text: text[i]!, mark: marks[i]! });
  }
  return runs;
}
