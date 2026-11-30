/**
 * Paging: how many rows a page holds, which rows a state shows, and
 * where a list of pages stops.
 *
 * - The page size is the list's choice (`ListQueryDef.pageSize`, the default,
 *   and `pageSizes`, the set the setter offers), the person's pick rides in
 *   the URL (`pro=25`, `state.size`) and is remembered per list in this
 *   browser (`prefs.ts`).
 * - Form A („Seiten“) shows ONE page, or with „Mehr anzeigen“ a run of
 *   appended pages `from`…`page` (`page=4-6`), so the URL always names
 *   exactly the rows on screen. Forms B and C show the whole depth
 *   (rows 1 … page × size).
 * - A view holds at most {@link WINDOW_MAX_ROWS} rows: appending past that
 *   drops the earliest page from the run, so no answer grows without bound
 *   (`?page=9999` once returned every row).
 *
 * Pure and domain-free: the matcher, the SQL runner, the controller and the
 * routes all read the same window from here.
 */

import type { ListQueryDef, ListQueryState } from "./types.js";

/**
 * How a long list continues past its first rows. A comparison
 * knob: it lives here because the matcher and the SQL runner page by it, and
 * `$lib/components/ui/list-query/knobs.ts` re-exports it with the other list
 * picks. The owner picked A (2026-11-02), with a page-size setter and an optional
 * „Mehr anzeigen“.
 * - `A` „Seiten“: a pager with page numbers, „Einträge pro Seite“
 *   (`pro=`), and where a list asks for it, „Mehr anzeigen“ appending the
 *   next page (`page=4-5`);
 * - `B` „Weitere 100 anzeigen“: load more, `page=n` restores the depth;
 * - `C` „Fortlaufend“: loads on scroll, with a position pill.
 */
export type ContinuationForm = "A" | "B" | "C";
export const CONTINUATION: ContinuationForm = "A";

/** Rows per page when the def names none. */
export const PAGE_SIZE_DEFAULT = 50;
/** The sizes a page-size setter offers when the def names none. */
export const PAGE_SIZES_DEFAULT: readonly number[] = [25, 50, 100];
/** The most rows one view (an appended run of pages) holds. */
export const WINDOW_MAX_ROWS = 500;
/** The largest page size a URL may ask for, whatever a def offers. */
export const PAGE_SIZE_MAX = 500;

/** The def's default page size. */
export function defaultPageSize(def: Pick<ListQueryDef, "pageSize">): number {
  const n = def.pageSize;
  return n && Number.isInteger(n) && n > 0
    ? Math.min(n, PAGE_SIZE_MAX)
    : PAGE_SIZE_DEFAULT;
}

/**
 * The sizes the setter offers, ascending, the default always among them:
 * the def's `pageSizes`, or 25 · 50 · 100 plus the default.
 */
export function pageSizesOf(
  def: Pick<ListQueryDef, "pageSize" | "pageSizes">,
): number[] {
  const base = def.pageSizes?.length ? def.pageSizes : PAGE_SIZES_DEFAULT;
  const set = new Set<number>();
  for (const n of [...base, defaultPageSize(def)]) {
    if (Number.isInteger(n) && n > 0 && n <= PAGE_SIZE_MAX) set.add(n);
  }
  return [...set].sort((a, b) => a - b);
}

/** The size a state shows: its own pick when the def offers it, else the default. */
export function pageSizeOf(
  def: Pick<ListQueryDef, "pageSize" | "pageSizes">,
  state: Pick<ListQueryState, "size">,
): number {
  const s = state.size;
  return s !== undefined && pageSizesOf(def).includes(s)
    ? s
    : defaultPageSize(def);
}

/** Pages a list of `total` rows has at `size` (at least one). */
export function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(Math.max(0, total) / Math.max(1, size)));
}

/** The earliest page a run ending on `page` may start on. */
export function earliestFrom(page: number, size: number): number {
  return Math.max(
    1,
    page - Math.max(1, Math.floor(WINDOW_MAX_ROWS / size)) + 1,
  );
}

/** Which rows a state shows, as indexes into the whole answer. */
export interface PageWindow {
  /** Index of the first row shown (0-based). */
  start: number;
  /** Index past the last row that may show (exclusive; past `total` near the end). */
  end: number;
  /** The last page shown, clamped to the pages there are once `total` is known. */
  page: number;
  /** The first page shown (A: the start of an appended run; B, C: 1). */
  from: number;
  /** Rows per page. */
  size: number;
}

/**
 * The rows `state` shows in `form`. With `total` the page is clamped to the
 * last page there is, so a list that shrank under an open page (an Auslage
 * approved on page 3 of 3) shows its new last page instead of nothing.
 */
export function windowOf(
  def: Pick<ListQueryDef, "pageSize" | "pageSizes">,
  state: Pick<ListQueryState, "page" | "from" | "size">,
  form: ContinuationForm,
  total?: number,
): PageWindow {
  const size = pageSizeOf(def, state);
  const asked = Math.max(1, Math.floor(state.page) || 1);
  if (form !== "A") {
    return { start: 0, end: asked * size, page: asked, from: 1, size };
  }
  const page =
    total === undefined ? asked : Math.min(asked, pageCount(total, size));
  const wanted =
    state.from !== undefined && state.from < asked ? state.from : asked;
  const from = Math.max(earliestFrom(page, size), Math.min(wanted, page));
  return { start: (from - 1) * size, end: page * size, page, from, size };
}
