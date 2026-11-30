/**
 * Public class helper: `@aurora/svelte/classes`.
 *
 * The status track (owner decision, 25.09.2026) — the ONE home of the classes
 * that give a list row's lifecycle status its own fixed place.
 *
 * Desktop: `Status · Betrag`, the status in a fixed track left of the amount,
 * so every pill of a list starts and ends on the same x. Phone: the amount over
 * the pill, both right-aligned, the cluster top-aligned with the title.
 *
 * The reference app's transaction row switches with the row's own `md:` breakpoint (its other
 * responsive rules are `md:` too); the member Auslagen panel switches on its
 * own list width (`@lg`, 32rem), because from `lg` the member page is two
 * columns and a viewport switch would leave the title ≈20px. Tailwind needs
 * literal class names, so the two sets are written twice;
 * `list-status-track.test.ts` keeps them equal.
 */

/** The status track: one constant width, pills right-aligned in it. */
export const STATUS_TRACK = "md:w-28 md:justify-end";
/**
 * The invoice list's track (owner decision, 29.09.2026): the same right
 * ruler, pills right-aligned at the ledger pill width. Only its width
 * differs: the overdue pill carries its day count („überfällig · 85 Tage",
 * ≈136px with its glyph; ≈148px at three digits as rendered), which a 112px
 * track would push over the date column. 10rem holds it up to three digits
 * with room to spare, so the date and the meta column (which ends where the
 * trail starts) stay on their rulers; a longer count grows the track
 * leftwards (a minimum, not a fixed width) instead of covering the date.
 */
export const INVOICE_STATUS_TRACK = "md:min-w-40 md:justify-end";
/** Only in lists with a status column; fits „−12.345,67 €" (≈87px). */
export const AMOUNT_TRACK = "md:min-w-24";
/**
 * Phone: amount (20px line) over pill (24px) = 44px, top-aligned with the text
 * column. Every row but a group's first carries the list's 1px `divide-y`
 * border, which leaves a 52px row a 43px content box; `-mb-px` lets the
 * cluster end on the padding instead of growing that row to 53px.
 * Desktop: `Status · Betrag` (the DOM order is amount → status, so the status
 * renders once, never twice).
 */
export const TRAILING =
  "flex flex-col items-end max-md:self-start max-md:-mb-px md:flex-row-reverse md:items-center md:gap-3";
/**
 * Phone: the text column top-aligned with the cluster beside it, and the
 * size container `TITLE_WRAP` reads (the column is exactly the title's width).
 */
export const TEXT_ALIGN = "max-md:self-start max-md:@container";
/**
 * Phone: the title beside a pill is ≈22px narrower (≈99px at 320), and
 * `line-clamp-2` hides what overflows a line without an ellipsis — a German
 * compound wider than the box („Moderationskarten") was cut mid-letter. Long
 * words hyphenate (the page is `lang="de"`), and a word that still does not
 * fit breaks anywhere rather than being clipped.
 *
 * The limits keep short words whole, and each engine reads its own property.
 * Chromium reads `hyphenate-limit-chars: 12 6 4` (words of 12+ letters, ≥ 6
 * before and ≥ 4 after the break) and ignores the `-webkit-` pair. WebKit
 * (Safari, and so every iPhone browser) ignores `hyphenate-limit-chars` and
 * reads `-webkit-hyphenate-limit-before: 6` / `-after: 4`; it has no minimum
 * word length, so there a word may hyphenate from 10 letters on. Without the
 * pair WebKit ran on its stock limits and split „Kabel-/binder", „Bühnenauf-/bau".
 *
 * WebKit applies the pair only from a 6rem title box. Unlike Chromium it does
 * not fall back to `overflow-wrap` when the first allowed fragment is wider
 * than the box: in the 65px Betrag lens at 320 it set „Übernach-" and cut it.
 * Below 6rem (that lens, the project tab's 83px at 320) WebKit keeps its
 * default limits, which break short and never clip.
 */
export const TITLE_WRAP =
  "max-md:hyphens-auto max-md:[hyphenate-limit-chars:12_6_4] max-md:@min-[6rem]:[-webkit-hyphenate-limit-before:6] max-md:@min-[6rem]:[-webkit-hyphenate-limit-after:4] max-md:[overflow-wrap:anywhere]";
/**
 * Phone: the 34px glyph at top + 3px → centre 20, within 1.5px of the text
 * block's centre for every meta kind (text only, warn chip, neutral chip).
 */
export const GLYPH_ALIGN = "max-md:self-start max-md:mt-[3px]";
/** Phone, Betrag lens: the rank numeral (18.75px line) centred at ≈20. */
export const RANK_ALIGN = "max-md:self-start max-md:mt-[11px]";

/** Member panel: the list wrapper is the container the cluster reads. */
export const PANEL_LIST = "@container";
/**
 * Narrow panel (the 320px phone): EntityRow is a grid, and below
 * 30rem its trail already stacks the amount over the status beside the
 * meta, which itself wraps, so the ID chip never sits under the pill. The
 * old flex-row escape (`@max-xs:contents` on the cluster, a full-width
 * track) unboxed the trail's children into the grid's first free cell, the
 * lead column; it is gone. `PANEL_ROW` stays as an empty hook.
 */
export const PANEL_ROW = "";
export const PANEL_TRAILING =
  "flex flex-col items-end @lg:flex-row-reverse @lg:items-center @lg:gap-3";
/**
 * Stacked panel (below `@lg`): the cluster's place in the row, passed to
 * EntityRow's `trailingClass`. Top-aligned, so the amount stands on the
 * title's first line instead of floating between the title and the ID chip
 * when the meta wraps — the panel's `max-md:self-start` twin in `TRAILING`.
 */
export const PANEL_TRAILING_ALIGN = "@max-lg:self-start";
export const PANEL_STATUS_TRACK = "@lg:w-28 @lg:justify-end";
export const PANEL_AMOUNT_TRACK = "@lg:min-w-24";

/**
 * `pillClass` of every list with a status track, the member panel included (it speaks the
 * admin's words since 29.09.2026): 100px ≥ the widest pill a ledger draws,
 * „Genehmigt" with its open ring (96.7px; „In Prüfung" 89.4px), so every pill
 * in a right-aligned column starts on one left edge. Guarded by
 * apps/docs/tests/kit/status-feedback.spec.ts (every ledger pill measures the same).
 */
export const LEDGER_PILL = "min-w-[6.25rem] justify-center";
