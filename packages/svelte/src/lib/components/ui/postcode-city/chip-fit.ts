/**
 * How many town chips a line shows, and with which lead-in (pure, so the
 * phone cases are tested as a table instead of trusted to a browser).
 *
 * The line is laid out as running text: the lead-in, then the chips (and
 * „weitere …" when towns stay behind it) flowing after it and wrapping to the
 * line's start, like words. Every chip is whole.
 *
 * Preference, in this order:
 *  1. every town as a chip in as few rows as possible (a row is height);
 *  2. within the same rows, the longer lead-in („Welcher Ort gehört dazu?"
 *     before „Welcher Ort?");
 *  3. only when no lead-in lets every town fit in `maxRows`: fewer chips
 *     behind „weitere …", with the shortest lead-in. The lead-in never goes.
 *  4. when not even one town fits beside it, no town chip at all: the more
 *     chip alone, which the component labels with the count („4 Orte zeigen").
 *  5. a single town with nothing behind it is never hidden (there is no list
 *     to show it in): it takes the row beside the shortest lead-in and is
 *     truncated to the room that is left.
 */
export interface ChipFitInput {
  /** The line's width. */
  avail: number;
  /** The gap between the lead-in and the chips, and between chips. */
  gap: number;
  /** Lead-in widths, longest (preferred) first. */
  prompts: readonly number[];
  /** Town chip widths, in order. */
  chips: readonly number[];
  /** Width of the „weitere …" chip. */
  more: number;
  /** Width of the more chip when it stands alone („4 Orte zeigen"); default `more`. */
  moreAlone?: number;
  /** Towns that are behind „weitere …" whatever happens (beyond the chip limit). */
  hidden: number;
  /** Rows the chips may take (the pick: 2, a mismatch question: 1). */
  maxRows: number;
}

export interface ChipFit {
  /** Town chips shown (0 only when not even one fits; see 4. above). */
  count: number;
  /** Index into `prompts`. */
  prompt: number;
  /** Rows the chips take. */
  rows: number;
  /** „weitere …" is shown. */
  more: boolean;
  /**
   * The one town is wider than the room beside the lead-in: it is shown
   * anyway, truncated with an ellipsis to `truncate` px (its full name stays
   * its accessible name). Only for a single town with nothing behind it: a
   * more chip with no list behind it would be a dead button.
   */
  truncate?: number;
}

/**
 * Rows a run of items takes in a line of `width` whose first row already
 * holds `indent` (the lead-in). Greedy, like text; Infinity when one item is
 * wider than the line.
 */
export function rowsFor(
  items: readonly number[],
  width: number,
  gap: number,
  indent = 0,
): number {
  let rows = 1;
  let x = indent;
  for (const w of items) {
    if (w > width + 0.5) return Number.POSITIVE_INFINITY;
    const at = x === 0 ? 0 : x + gap;
    if (at + w <= width + 0.5) x = at + w;
    else {
      rows++;
      x = w;
    }
  }
  return items.length || indent ? rows : 0;
}

export function fitChips(i: ChipFitInput): ChipFit {
  const n = i.chips.length;
  const prompts = i.prompts.length ? i.prompts : [0];
  const last = prompts.length - 1;
  const items = (k: number) => {
    const more = k < n || i.hidden > 0;
    const moreW = k === 0 ? (i.moreAlone ?? i.more) : i.more;
    return { list: more ? [...i.chips.slice(0, k), moreW] : i.chips.slice(0, k), more };
  };
  const rows = (list: readonly number[], p: number) => rowsFor(list, i.avail, i.gap, prompts[p] ?? 0);

  // 5. One town, nothing behind it: always its chip, truncated if need be.
  if (n === 1 && i.hidden === 0) {
    for (let p = 0; p < prompts.length; p++)
      if (rows(i.chips, p) <= 1) return { count: 1, prompt: p, rows: 1, more: false };
    const room = i.avail - (prompts[last] ?? 0) - ((prompts[last] ?? 0) > 0 ? i.gap : 0);
    return { count: 1, prompt: last, rows: 1, more: false, truncate: Math.max(0, room) };
  }

  const all = items(n);
  for (let r = 1; r <= i.maxRows; r++)
    for (let p = 0; p < prompts.length; p++)
      if (rows(all.list, p) <= r) return { count: n, prompt: p, rows: r, more: all.more };

  for (let k = n - 1; k >= 0; k--) {
    const it = items(k);
    const r = rows(it.list, last);
    if (r <= i.maxRows) return { count: k, prompt: last, rows: r, more: it.more };
  }
  return { count: 0, prompt: last, rows: i.maxRows, more: true };
}
