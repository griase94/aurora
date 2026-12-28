/**
 * Internal class helper: FilterChips, the list query and the toolbar wear it; no entry exports it.
 *
 * The PILL — one look for every filter pill in the app (owner decision, 2026-09-08,
 * ).
 *
 * `FilterChips` (single select, writes ?param=) and `TogglePill` (independent
 * on/off inside a filter popover) are different CONTROLS with different
 * semantics, and they stay different components. What they are not is
 * different LOOKS: two chip rows on the same screen wearing two anatomies is
 * what the owner was reacting to. So the geometry, the surfaces and the counter
 * live here, once, and both components read them.
 *
 * ANATOMY (CSS px, from the design plate's chip rows):
 *
 *   hull     44 under a finger / 40 under a fine pointer, transparent —
 *            the hit area, and the `group/chip` the focus ring hangs off
 *   capsule   34 / 30 by the same question, the VISIBLE pill, sitting inside
 *            that hull. The pointer decides, never the window's width: a
 *            tablet is a finger, a narrow window with a mouse is not
 *   counter   19 high, min 22 wide, 11/700 tabular
 *
 * Why the capsule is smaller than the hull: the row stands next to 40px
 * toolbar controls, and a pill that matched them edge-to-edge reads as a
 * fourth control rather than as a filter. The hull keeps the touch target at
 * 44 regardless — the two are pinned separately (`control-height-canon`,
 * describe "hulls").
 *
 * WHY THE EDGE IS ORNAMENT AND THE LABEL IS THE CONTROL. The doc block
 * this replaces read WCAG 1.4.11 as "the edge that makes a control a control
 * needs 3:1" and built a 3.3:1 ring for it. 1.4.11 asks for 3:1 on what
 * IDENTIFIES a control and on the visual indicator of its STATE. Here the
 * label identifies (--ink-700 on --card, 12.2:1) and the state is the brand
 * fill (≥ 3:1 against the ground, pinned in e2e); Understanding 1.4.11 makes
 * the same point for text-only controls. So the hairline is free to be a
 * hairline — but not free to disappear, because it is the ONLY boundary the
 * inactive pill has now that the surface is card-white on the wash
 * (1.10–1.13:1). That is why --pill-edge is pinned twice, as token text and
 * as a rendered pixel. The line is the edge of a neutral button, so it follows
 * the edges axis: the floor (1.4:1) holds at the default preset; under `quiet`
 * it is a hairline of about 1.2:1 and the label carries the pill.
 *
 * The reason all of it is box-shadow and never `border`: a border vanishes in
 * the active branch and takes 2px of box width with it, which is what made
 * the row visibly shift on selection. A shadow costs no box.
 */

/**
 * The hit area. Carries `group/chip` because the focus ring belongs on the
 * visible capsule, not on the invisible 44px hull — a ring around the hull
 * floats as a second, ghostly pill around the first.
 */
export const PILL_HULL =
  "group/chip flex min-h-11 items-center rounded-full " +
  // 40 only under a fine pointer: an iPad at 768 or 1024 is a finger, and
  // keeps the 44px target. The capsule leaves 5px above and below it either
  // way, so wrapped lines stand 10px apart; the padding holds that where a
  // caller's capsule is taller.
  "focus-visible:[outline:2px_solid_transparent] focus-visible:[outline-offset:2px] pointer-fine:min-h-10 pointer-fine:py-[5px]";

/**
 * The visible capsule. End padding is the CALLER's, because it depends on
 * whether a counter follows: `pe-[13px]` without, `pe-1.5` with.
 *
 * `relative isolate` on every pill, not only on a chosen one: a chosen pill's
 * fill is a layer inside it, and pills that all stack alike paint in the order
 * they are written, so a glow never lies over the pill after it.
 */
export const PILL_CAP =
  "relative isolate inline-flex h-[34px] items-center gap-2 rounded-full ps-[13px] text-body font-semibold whitespace-nowrap " +
  "motion-safe:transition-[background-color,box-shadow,transform,color] motion-safe:duration-(--dur-fast) pointer-fine:h-[30px] " +
  // Focus is the one `focus-ring` (2px outline, 2px gap) drawn on the
  // visible capsule while the hull has keyboard focus. A tight
  // box-shadow ring once stood here, the only control in the app without the gap.
  // Forced colours: the base layer outlines the focused hull in a system
  // colour, and that one ring carries focus there. The capsule's own ring
  // goes: an active chip opts out of the forcing (PILL_ON), so its ring kept
  // the brand pink inside the system outline. The guard
  // against outline-none is right in general; here the hull's system outline
  // still shows focus, and only the duplicate ring inside it goes.
  // eslint-disable-next-line no-restricted-syntax -- forced colours only, focus stays on the hull
  "group-focus-visible/chip:focus-ring forced-colors:group-focus-visible/chip:outline-none! " +
  // Forced colours drop the shadow edge and the pink fill, which were the
  // only boundary and the only state cue: every chip gets a ButtonText
  // border (both states, so selecting shifts nothing) and the active one the
  // Highlight pair (PILL_ON).
  "forced-colors:border forced-colors:border-[ButtonText]";

/**
 * The surface of a chosen pill, for whatever box wears it. The look axis
 * `chosen` decides which of two it is:
 *
 *   fill   (the default) the brand's fill and its glow, on a layer of its own
 *          (`::before`), so one share, `--au-chosen-fill`, takes both away
 *   tint   the chosen tint, brand ink and a ring at 3:1: the state is a ring
 *          as well as a colour, because the tint alone is about 1.1 to 1.2:1
 *          on the card
 *
 * `--pill-fill-on` is a single hue that holds AA under its label at both
 * stops, deliberately not the primary button's duo: a two-tone surface that
 * slides on hover belongs to the one action, and a filter row that slid under
 * the pointer would compete with it.
 *
 * The box it stands on is `relative isolate` (PILL_CAP is), so the layer sits
 * under the label and inside the pill.
 *
 * Forced colours: the chip opts out of the forcing to paint the Highlight
 * pair itself, which also kept its glow and press shadows, a coloured ring
 * inside the system outline. `shadow-none!` and the hidden layer drop them.
 */
export const PILL_ON_LOOK =
  "bg-(--au-pill-on-ground) text-(--au-pill-on-ink) shadow-(--au-pill-on-ring) " +
  "before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-full " +
  "before:bg-(image:--pill-fill-on) before:opacity-(--au-chosen-fill) before:shadow-(--glow-brand) " +
  "forced-colors:before:hidden " +
  "forced-colors:forced-color-adjust-none forced-colors:bg-[Highlight] forced-colors:text-[HighlightText] forced-colors:border-[Highlight] forced-colors:shadow-none!";

/**
 * A chosen pill that is pressed as a whole: PILL_ON_LOOK plus its hover and
 * press. The fill answers with its press shadow, the tint with its ring; the
 * ground stays, so the label never loses contrast under a finger.
 */
export const PILL_ON =
  PILL_ON_LOOK +
  " hover:shadow-(--au-pill-on-ring-hover) active:shadow-(--au-pill-on-ring-press) active:before:shadow-(--c-press) " +
  "motion-safe:before:transition-shadow motion-safe:before:duration-(--dur-fast) " +
  "motion-safe:hover:-translate-y-px motion-safe:active:translate-y-px";

/**
 * A filter that is set and says its value in the pill (a filter trigger in tone
 * `b`): the brand tint with its own soft edge, one step quieter than the fill of
 * a chosen pill beside it. Under `tint` there is no fill to step back from, so
 * it wears a chosen pill's ground and ring: one state, one look.
 */
export const PILL_SET =
  "bg-[color-mix(in_srgb,var(--au-primary-tint)_var(--au-chosen-fill),var(--au-selected-tint))] " +
  "text-(--au-selected-text) " +
  // Two rings, one of them always clear: the soft edge beside a filled pill, a
  // chosen pill's own ring under `tint`. The same two answer a pointer: the
  // tint goes a step deeper, or the ring gets firmer.
  "inset-ring inset-ring-[color-mix(in_srgb,var(--au-primary-edge)_var(--au-chosen-fill),transparent)] " +
  "shadow-(--au-pill-on-ring) hover:shadow-(--au-pill-on-ring-hover) " +
  "hover:bg-[color-mix(in_srgb,var(--au-primary-tint-hover)_var(--au-chosen-fill),var(--au-selected-tint))]";

/**
 * Selected, but quiet: the „Alle“ radio of a single-select chip row while
 * nothing narrows the list. It is checked, so it must not read as
 * rest, yet the brand's fill there would make the unfiltered state the loudest
 * thing on the screen. Ink: the 4 % well, an ink-900 label and an ink-700 ring
 * (well over 3:1 on the card), no glow. The ring is as wide as a chosen
 * pill's under `tint`, so All never outshouts a filter that narrows. Forced
 * colours keep the Highlight pair, as PILL_ON does: checked is checked.
 */
export const PILL_ON_QUIET =
  "bg-(--pill-fill-hover) text-ink-900 shadow-[inset_0_0_0_var(--au-chosen-ring)_var(--ink-700)] " +
  "motion-safe:hover:-translate-y-px motion-safe:active:translate-y-px " +
  "forced-colors:forced-color-adjust-none forced-colors:bg-[Highlight] forced-colors:text-[HighlightText] forced-colors:border-[Highlight] forced-colors:shadow-none!";

/**
 * Inactive: card-white behind the hairline, ink-700 label. Hover also steps
 * the label to ink-900: the 4 % fill step alone measured about 1.05:1 in Dark
 * and read exactly like rest.
 */
export const PILL_OFF =
  "bg-card text-ink-700 shadow-(--pill-edge-ring) " +
  "hover:bg-(--pill-fill-hover) hover:text-ink-900 active:bg-(--pill-fill-press) " +
  "motion-safe:hover:-translate-y-px motion-safe:active:translate-y-px";

/**
 * Inactive with a zero count: what the chip would find is nothing, so its
 * label steps back to ink-500 (still ≥ 4.5:1 on the card) beside the
 * outlined zero counter. It stays operable: picking it is a real question
 * (next to a no-results offer, chips at full strength
 * read as live ways out). Hover brings the label back to ink-900. Worn
 * instead of PILL_OFF, never on top.
 */
export const PILL_OFF_ZERO =
  "bg-card text-ink-500 shadow-(--pill-edge-ring) " +
  "hover:bg-(--pill-fill-hover) hover:text-ink-900 active:bg-(--pill-fill-press) " +
  "motion-safe:hover:-translate-y-px motion-safe:active:translate-y-px";

/** The counter's geometry; its colours come from {@link pillCountClass}. */
export const PILL_COUNT =
  "inline-flex h-[19px] min-w-[22px] items-center justify-center rounded-full px-1.5 " +
  "text-micro font-bold leading-none tabular-nums " +
  "motion-safe:transition-[background-color,color,box-shadow] motion-safe:duration-(--dur-fast)";

/**
 * Not-selectable. `aria-disabled` rather than `disabled` keeps the control
 * focusable, so a keyboard user can still reach it and hear why it is off;
 * the caller's click handler is what actually refuses (pointer-events alone
 * only covers the capsule, not the hull's padding). Quiet ink on the well,
 * never opacity: an opacity-55 label fell under 4.5:1, and the person
 * could no longer read what the dead filter was. Worn INSTEAD of
 * PILL_ON/PILL_OFF, never on top: two fills in one class list resolve by CSS
 * order, not by intent.
 */
export const PILL_DISABLED =
  "pointer-events-none text-ink-500 shadow-(--pill-edge-ring) bg-secondary forced-colors:text-[GrayText] forced-colors:border-[GrayText]";

/**
 * Not-selectable but ON (a filter locked to „an"). It once looked exactly
 * like PILL_DISABLED; a 2px inset ring then read as a focus ring beside
 * the pink chips. Now the chip's own ON colour, quietened
 * through the brand tint role (the one tint formula; the ad-hoc 14 % / 55 % mixes of the selection violet were a third hue in a pink row): the brand tint fill, the brand edge as a 1px inset line (state,
 * not focus), the brand on-tint ink (>= 4.5:1, guarded with the role), and
 * the Lock glyph FilterChipToggle draws. Forced colours keep the cue as a
 * Highlight edge. Worn instead of PILL_DISABLED, never on top.
 */
export const PILL_DISABLED_ON =
  "pointer-events-none bg-brand-tint text-brand-on-tint inset-ring inset-ring-brand-edge " +
  "forced-colors:text-[GrayText] forced-colors:border-2 forced-colors:border-[Highlight]";

/**
 * The counter's branches: at rest and chosen, each with and without a zero, and
 * `quiet` for a chosen pill that wears PILL_ON_QUIET. It flips polarity on the active pill — a
 * recessed grey chip becomes a bright shield with a brand digit — and a zero
 * count becomes an outline instead of a filled chip, so "no matches" reads as
 * an empty slot rather than as a solid badge saying 0.
 *
 * The active shield is `--pill-count-on`: on the fill its on-colour in both
 * modes, not `--card`, on whose Dark value the brand digit measures 3.33:1;
 * under `tint` the card, with the chosen ink, which holds there in both.
 */
export function pillCountClass(active: boolean, zero: boolean, quiet = false): string {
  if (active && quiet) {
    // On PILL_ON_QUIET's light well the counter is ink like the label. It once
    // took the fill's colours there: a brand digit on the one pill that marks
    // nothing, and a zero in white on almost white.
    return zero
      ? "bg-transparent text-ink-700 shadow-(--pill-edge-ring) forced-colors:text-[HighlightText] forced-colors:shadow-[inset_0_0_0_1px_HighlightText]"
      : "bg-(--pill-count) text-ink-900 forced-colors:bg-[HighlightText] forced-colors:text-[Highlight]";
  }
  if (active) {
    // The zero outline on the active pill is the label's own colour as a
    // ring; forced colours invert it with the pill. No fill inside the
    // ring: a 15 % white shield lightened the ground under the digit to
    // 4.18:1. On the bare ground the digit reads like the label beside
    // it, which the theme contrast gate pins at both gradient stops.
    return zero
      ? "bg-transparent text-(--au-pill-on-ink) shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--au-pill-on-ink)_72%,transparent)] forced-colors:text-[HighlightText]"
      : "bg-(--pill-count-on) text-(--pill-count-on-ink) forced-colors:bg-[HighlightText] forced-colors:text-[Highlight]";
  }
  return zero
    ? "bg-transparent text-ink-500 shadow-(--pill-edge-ring)"
    : "bg-(--pill-count) text-ink-700";
}
