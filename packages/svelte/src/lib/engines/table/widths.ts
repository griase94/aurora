/**
 * Column widths, the engine half: the table takes its widths once from the
 * widest values it knows, holds them, and only ever grows them.
 *
 * - `sizerValues`: per no-wrap column, the widest text among the rows and
 *   the column's `widthHint`. The component writes these texts into a
 *   hidden sizer row, and the browser's own table layout sizes the columns
 *   by them; the engine never measures.
 * - `growSizer`: the held sizer texts against new ones; a column never
 *   shrinks.
 * - `shareSpace`: measured widths and the container's width in, pixels per
 *   column out.
 */
import { formatColumnValue, type FormatCellOptions } from "./format.js";
import type { TableColumn } from "./types.js";

/** `minWidth` when a column sets none, in pixels. */
export const DEFAULT_MIN_WIDTH = 64;
/** `maxWidth` of text kinds and the row header when they set none. */
export const DEFAULT_MAX_WIDTH = 512;

const TEXT_KINDS = new Set(["text", "id", "status"]);

/**
 * A column's width bounds with the defaults filled: `minWidth` 64;
 * `maxWidth` 512 for `text`, `id`, `status` and the row header, none
 * (`undefined`) for the other kinds.
 */
export function columnBounds(column: {
  readonly kind: string;
  readonly rowHeader: boolean;
  readonly minWidth: number | undefined;
  readonly maxWidth: number | undefined;
}): { readonly minWidth: number; readonly maxWidth: number | undefined } {
  return {
    minWidth: column.minWidth ?? DEFAULT_MIN_WIDTH,
    maxWidth:
      column.maxWidth ??
      (TEXT_KINDS.has(column.kind) || column.rowHeader
        ? DEFAULT_MAX_WIDTH
        : undefined),
  };
}

let segmenter: Intl.Segmenter | null | undefined;

/**
 * How wide a text reads, in user-perceived characters (graphemes, through
 * `Intl.Segmenter` where the runtime has it, else code points).
 *
 * An approximation: without a DOM the engine cannot know glyph widths. It
 * only picks which text goes into the hidden sizer row; the browser's table
 * layout then sizes the column by that text's real width.
 */
export function textLength(text: string): number {
  if (segmenter === undefined)
    segmenter =
      typeof Intl.Segmenter === "function"
        ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
        : null;
  if (!segmenter) return [...text].length;
  let n = 0;
  for (const _ of segmenter.segment(text)) n++;
  return n;
}

/** Sizer texts by column id; a column without text has no entry. */
export type SizerTexts<C extends string> = Partial<Record<C, string>>;

/**
 * The widest text of every no-wrap column (`wrap: false`, as
 * `resolveColumns` fills it: figures, ids, dates, booleans with a `format`)
 * among `rows` and the column's `widthHint`. Empty cells and cells without
 * text are ignored; on equal length the first text wins. Columns that wrap
 * have no entry: their width comes from the room they are given.
 */
export function sizerValues<T, C extends string>(
  columns: readonly (TableColumn<T, C> & { readonly wrap: boolean })[],
  rows: readonly T[],
  options: FormatCellOptions,
): SizerTexts<C> {
  const out: SizerTexts<C> = {};
  for (const column of columns) {
    if (column.wrap) continue;
    let widest: string | undefined;
    let width = -1;
    const consider = (text: string | undefined) => {
      if (text === undefined || text === "") return;
      const n = textLength(text);
      if (n > width) {
        widest = text;
        width = n;
      }
    };
    const hint = column.widthHint;
    if (typeof hint === "string" && !TEXT_KINDS.has(column.kind))
      consider(hint);
    else if (hint !== undefined && hint !== null)
      consider(formatColumnValue(column, hint, undefined, options).text);
    for (const row of rows)
      consider(formatColumnValue(column, column.value(row), row, options).text);
    if (widest !== undefined) out[column.id] = widest;
  }
  return out;
}

/** What `growSizer` returns. */
export interface SizerGrowth<C extends string> {
  /** The texts to hold from now on. */
  readonly texts: SizerTexts<C>;
  /** The columns whose widest text got longer (or appeared). */
  readonly grown: readonly C[];
}

/**
 * Compares the held sizer texts with new ones (from more rows, another
 * page): a column takes the new text only when it is longer. A column never
 * shrinks, and one missing from `next` keeps its held text.
 */
export function growSizer<C extends string>(
  held: SizerTexts<C>,
  next: SizerTexts<C>,
): SizerGrowth<C> {
  const texts: SizerTexts<C> = { ...held };
  const grown: C[] = [];
  for (const id of Object.keys(next) as C[]) {
    const text = next[id];
    if (text === undefined) continue;
    const old = held[id];
    if (old === undefined || textLength(text) > textLength(old)) {
      texts[id] = text;
      grown.push(id);
    }
  }
  return { texts, grown };
}

/** One column as `shareSpace` reads it; all sizes in pixels. */
export interface SpaceColumn<C extends string = string> {
  readonly id: C;
  /** The width the table measured (the sizer row's), or the fixed width. */
  readonly width: number;
  /** `px`: fixed; `fr`: a share of the spare room; `auto`: grows. */
  readonly sizing: "auto" | "px" | "fr";
  /** The share of an `fr` column (`2` for `"2fr"`). */
  readonly fr?: number;
  readonly minWidth: number;
  readonly maxWidth: number | undefined;
  readonly noWrap: boolean;
  /** The measured width of the widest content (no-wrap columns). */
  readonly content: number;
}

export interface ShareSpaceInput<C extends string> {
  readonly columns: readonly SpaceColumn<C>[];
  /** The width the table may fill. */
  readonly container: number;
}

const EPSILON = 1e-6;

/**
 * Pixels per column.
 *
 * Every column starts at its measured width, at least its `minWidth`; a
 * `px` column keeps its width, an `fr` column starts at its `minWidth`
 * (not at its measured width: its share decides how wide it gets). A width
 * or content that is not a finite number counts as the `minWidth` (content:
 * as 0). When these starts fill the container or more, they are the answer
 * (the table scrolls). Otherwise the spare room goes to the `fr` columns by
 * share; without `fr` columns each `auto` column grows in proportion to its
 * width, a wrapping column up to its `maxWidth`, a no-wrap column up to 1.5
 * times its content (and its `maxWidth`). What is left when every column
 * reached its bound is shared evenly by the `auto` columns. A table of
 * `px` columns only keeps their widths and leaves the spare room empty.
 *
 * Whole pixels: each width is rounded down, then the remaining pixels go
 * one each to the largest remainders (ties to the earlier column), so the
 * widths sum exactly to the container rounded down (never past it), or,
 * when the table scrolls or has only `px` columns, to the rounded total of
 * the widths. Deterministic for equal input.
 */
export function shareSpace<C extends string>({
  columns,
  container,
}: ShareSpaceInput<C>): Record<C, number> {
  const finite = (n: number, or: number) => (Number.isFinite(n) ? n : or);
  const widths = columns.map((c) => {
    const width = finite(c.width, c.minWidth);
    return c.sizing === "px"
      ? width
      : c.sizing === "fr"
        ? c.minWidth
        : Math.max(width, c.minWidth);
  });
  let spare = container - sum(widths);
  let filled = false;
  if (spare > EPSILON) {
    const fr = columns
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => c.sizing === "fr");
    if (fr.length > 0) {
      const shares = fr.map(({ c }) => Math.max(c.fr ?? 1, 0));
      const total = sum(shares);
      fr.forEach(({ i }, k) => {
        widths[i]! +=
          total > 0 ? (spare * shares[k]!) / total : spare / fr.length;
      });
      spare = 0;
      filled = true;
    } else {
      const cap = (c: SpaceColumn<C>) =>
        Math.min(
          c.maxWidth ?? Infinity,
          c.noWrap
            ? Math.max(finite(c.content, 0) * 1.5, c.minWidth)
            : Infinity,
        );
      for (;;) {
        const open = columns
          .map((c, i) => ({ c, i }))
          .filter(
            ({ c, i }) => c.sizing === "auto" && widths[i]! < cap(c) - EPSILON,
          );
        const weight = sum(open.map(({ i }) => widths[i]!));
        if (open.length === 0 || spare <= EPSILON || weight <= 0) break;
        let used = 0;
        for (const { c, i } of open) {
          const add = Math.min(
            (spare * widths[i]!) / weight,
            cap(c) - widths[i]!,
          );
          widths[i]! += add;
          used += add;
        }
        spare -= used;
      }
      const auto = columns
        .map((c, i) => ({ c, i }))
        .filter(({ c }) => c.sizing === "auto")
        .map(({ i }) => i);
      if (auto.length > 0) {
        if (spare > EPSILON)
          for (const i of auto) widths[i]! += spare / auto.length;
        filled = true;
      }
    }
  }
  const whole = roundToTotal(
    widths,
    filled ? Math.floor(container) : Math.round(sum(widths)),
  );
  const out = {} as Record<C, number>;
  columns.forEach((c, i) => {
    out[c.id] = whole[i]!;
  });
  return out;
}

function sum(values: readonly number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

/** Whole numbers that sum to `target`, by largest remainder. */
function roundToTotal(values: readonly number[], target: number): number[] {
  const floors = values.map(Math.floor);
  let rest = target - sum(floors);
  const order = values
    .map((v, i) => ({ i, r: v - Math.floor(v) }))
    .sort((a, b) => b.r - a.r || a.i - b.i);
  for (const { i } of order) {
    if (rest <= 0) break;
    floors[i]!++;
    rest--;
  }
  return floors;
}
