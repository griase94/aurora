/**
 * The gap between chips: 8px beside each other. Under each other none: a chip's
 * hit area is taller than its capsule (44 over 34 below md, 40 over 30 from md
 * with a mouse, 44 over 30 there under a finger), so wrapped lines stand 10px
 * apart to the eye, 14px on a touch tablet, and their targets touch. A row gap
 * on top drew them 18px apart, and one wrapped filter read as several rows.
 * `--au-filter-chips-row-gap` adds one.
 */
export const CHIP_GAP = "gap-x-2 gap-y-(--au-filter-chips-row-gap,0px)";

/**
 * Internal class helper: FilterChips wears it; no entry exports it.
 *
 * CHIP_ROW — the one anatomy for a row of filter chips.
 *
 * Below `sm` the row scrolls horizontally instead of wrapping; from `sm` it
 * behaves exactly as before (wrap, no scroll container).
 *
 * Why not just wrap: at 390px the five Typ-Chips (Alle · Einnahmen · Ausgaben ·
 * Spenden · Beiträge) break after the fourth, so a single orphan chip sat on a
 * second line and pushed the whole list down by a row on the two densest
 * screens in the app.
 *
 * THE MASK IS PER INSTANCE, NOT PER BREAKPOINT. `CHIP_ROW` used to
 * carry `scroll-hint-x`, which fades the right edge below 40rem unconditionally
 * — including on the rows that fit. `app.css` says it best at the utility
 * itself: "a permanent fade on a complete row is a lie". Measured at 375px, a
 * four-option row with two-digit counters ends at 350.7 of 343 usable px while
 * the fade would already start at 345, so every complete row wore a hint that
 * there was more to the right of it, and there was not.
 *
 * So the default is `scroll-x-quiet` — the same scroll mechanics WITHOUT the
 * gradient — and only a row that genuinely overflows asks for `CHIP_ROW_HINT`
 * via `FilterChips allowFive`. Today that is the feed's Typ chips, the
 * Jahresabschluss Buchungsliste's Art chips (548 of 309 usable px at 375 — the
 * widest row in the app, and it faded only by accident before, because
 * `CHIP_ROW` faded everything) and the Mitglieder Mitgliedsart row. The plate
 * makes the same split with `.lens` and `.lens-scroll`.
 *
 * WHAT DECIDES IS THE MEASUREMENT, NOT THE CHIP COUNT. That third row
 * overflows on FOUR chips — 456 of 343 at 375, because the role plurals are long
 * words — and it was missed on the first pass precisely because it has four and
 * the rule was being read as "five". A row of five short labels that fits and a
 * row of four long ones that does not are the same question asked of different
 * content, and only the rendered width answers it.
 *
 * There is no measurement at RUNTIME behind the choice and no `data-overflow`
 * attribute: which row scrolls is a property of the row's contents, known at
 * the callsite. What keeps the callsites honest is an e2e that measures every
 * chip row in the app and pins the two claims against each other — a complete
 * row that fades and an overflowing row that does not are both red there
 * (`tests/e2e/listenkopf-a0-pills.spec.ts`).
 *
 * The scrollbar is hidden in both variants (chips are large touch targets);
 * `shrink-0` on the children keeps chips at their label width instead of
 * squeezing them into ellipsis.
 *
 * BELOW `sm` THE ROW IS A CLIP BOX, SO IT NEEDS HEADROOM FOR ITS OWN GLOW
 * (M3). `overflow-x: auto` makes the row clip vertically as well, and the
 * box is the 44px hull hugging a 34px capsule — 5px of slack. The active pill
 * carries `--glow-brand`, a 3px offset with a 10px blur, so ~13px of it wants
 * to fall outside a box that gives it 5. Measured @375 under the capsule, Δ
 * against the wash at +1…+8: `40.75 · 36 · 31 · 25.75 · 11 · 2 · 2.25 · 2` in
 * light and `62 · 56 · 51 · 45 · 21 · 1.5` at night — the glow does not fade
 * out, it stops dead at the hull edge. At 1280, where `sm:overflow-visible`
 * lifts the clip, the same series runs `40.5 · 35.25 · 29 · 23.25 · 18.5 ·
 * 13.25 · 7.25 · 2.5` and simply ends. The old `--c-pill-elev` was short enough
 * to finish inside the hull, which is why the clip only became visible when the
 * glow got stronger.
 *
 * `max-sm:py-3` gives the clip box 12px on each side — enough for the 3+10 —
 * and `max-sm:-my-3` takes the same 12px back off the layout, so neighbours do
 * not move. Both are `max-sm:` because the clip is: above 40rem the row is
 * `overflow-visible` and nothing needs the room.
 */
const ROW_BASE =
  `flex flex-nowrap items-center ${CHIP_GAP} [&>*]:shrink-0 max-sm:py-3 max-sm:-my-3 sm:flex-wrap sm:overflow-visible`;

export const CHIP_ROW = `scroll-x-quiet ${ROW_BASE}`;

/**
 * CHIP_ROW plus the fade — for a row that really is longer than its box.
 *
 * THE FADE NEEDS SOMETHING UNDER IT THAT IS NOT THE LAST CHIP. `scroll-hint-x`
 * dissolves the last 8 % of the row, which at 375px is its final ~27px. Scroll
 * to the end — by finger, or through the one `scrollIntoView` a deep link to
 * the last option triggers — and the chip that comes to rest there is the
 * SELECTED one, so the single pill the row exists to shout about was the only
 * one dimmed. Measured on `?typ=beitraege` @375: the active chip ran
 * 257.1…358.6 in a row of 16…359, its white label fell to 3.33:1 against a
 * floor of 4.5, and at night the counter shield greyed until the brand digit
 * on it measured 1.99:1.
 *
 * So the row keeps 24px of padding to the right of its last chip and tells
 * `scrollIntoView` to stop at it (`scroll-pr-6`). What ends up under the
 * gradient is then the padding rather than a pill. The plate has always done
 * this — `.lens-scroll { padding-right: 24px }` in `listenkopf-v1.html` — and
 * the port lost the line.
 *
 * Both halves are `max-sm:` because the thing they compensate is: at 40rem
 * `scroll-hint-x` lifts its gradient and `ROW_BASE` turns the scroller off in
 * the same breath. Above `sm` the row wraps, so an unconditional `pr-6` would
 * be 24px that nothing fades, doing nothing but bringing the wrap forward.
 */
export const CHIP_ROW_HINT = `scroll-hint-x max-sm:pr-6 max-sm:scroll-pr-6 ${ROW_BASE}`;

/**
 * Full-bleed: the row runs to the pane's edges instead of stopping inside the
 * shell padding, so a scrolled chip is cut by the SCREEN and reads as "keep
 * going" rather than as a chip that happens to end near a margin. Snap points
 * keep a scrolled row from resting mid-chip. Opt-in — only the list head's lens
 * row asks for it.
 *
 * EVERY UTILITY IS `max-sm:`, AND THE BREAKPOINT IS NOT THE ANATOMY LINE. The mobile anatomy is „below md", but what this compensates is the
 * SCROLLER, and `ROW_BASE` turns that off at `sm` (`sm:flex-wrap
 * sm:overflow-visible`). From 640 up the row wraps inside the shell padding, so
 * a negative margin there would push a wrapped second line into the gutter and
 * snap points would apply to an axis that no longer scrolls. Row 1 is shared
 * between the phone and the desktop — this is the one place A1 touches a Kit
 * class — so an unscoped bleed would also run the desktop chips under the
 * shell's edge at 1280.
 *
 * IT BLEEDS AT THE TRAILING EDGE ONLY. A leading bleed assumes the row starts
 * at the pane's edge, and on Mitgliedern it does not: the lens row opens with
 * the 44px view toggle, and `-ml-4` would pull the first chip 16px underneath
 * it. The trailing edge is where the affordance lives anyway — a chip cut by
 * the SCREEN reads as „keep going", and that only ever happens on the right.
 *
 * The leading edge needs a small pad instead. The row is an
 * `overflow-x: auto` box, so the ring measured at `row.x − 2` was cut by the
 * box's own left edge; 4px of padding (and the matching scroll-padding, so the
 * first chip still comes to rest against it) puts the ring inside.
 */
export const CHIP_ROW_BLEED =
  "max-sm:-mr-4 max-sm:pr-4 max-sm:pl-1 max-sm:scroll-pl-1 max-sm:snap-x max-sm:snap-proximity max-sm:overscroll-x-contain";
