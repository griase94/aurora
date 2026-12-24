/**
 * Internal class helper: SegmentedControl, Tabs and FilterChips wear it; no entry exports it.
 *
 * The ONE segmented track: SegmentedControl and Tabs
 * `variant="segmented"` wear these strings, so a one-of-N value and a view
 * switch inside a card look alike on purpose and differ only in role
 * (radiogroup vs tablist).
 *
 * TRACK: a recessed well (`--segment-track`, styles/form-fields.css), darker than the chip in
 * both modes. In Light it is the quiet fill (`--secondary`) on the card; in
 * Dark the card colour is darker than `--secondary`, so a white-lipped card
 * chip on that well read as a hole. The Dark well is the page
 * ground (`--background`), one step BELOW the card, so the chip (`--card` +
 * `elev-1`) rises out of it in both modes.
 *
 * CHIP: `--card` with `elev-1`, `rounded-inner` (6px inside a 10px track with
 * a 4px inset: the nesting step-down). Its ink is `--segment-on-ink`,
 * defaulting to `--primary-text` (Rose Ink, #c71e6e Light / #ff70b0 Dark,
 * the active nav item's ink): the owner's pick in a design review
 * (02.11.2026; an earlier version had shipped Control Indigo, `--selection`).
 * Change it in ONE place, `SEGMENT_ON_INK` below.
 *
 * HEIGHT: `md` is the row canon, 44 on phones and 40 from md, measured on the
 * TRACK (border-box: border and inset included); `sm` is a 36px track for
 * dense inline use. The chips carry no height of their own: they stretch to
 * the track's content box (34/30, sm 30), so the track is exactly the canon
 * and a two-line label grows it instead of overflowing. Round 1 gave the chip
 * a min-height of its own, which the inset and border then added to: the
 * track rendered 46/42 and stood 2px taller than the Button beside it. The
 * chips carry `hit-area`, so under a coarse pointer every segment answers a
 * 44px touch.
 *
 * FORCED COLOURS: the system drops the card chip, its shadow and the ink, so
 * the selected segment paints the Highlight pair itself and the indicator
 * hides. Both use the `!` (important) form on purpose: the indicator variants
 * (`group-data-[indicator]/track:*`) carry a group selector and outrank a
 * plain `forced-colors:` utility, which is how an earlier version shipped a selected
 * segment that painted HighlightText on Canvas, white on white.
 */

/** The ink of the selected segment (an owner decision: Rose Ink). */
export const SEGMENT_ON_INK = "[--segment-on-ink:var(--primary-text)]";

/**
 * An owner decision, „Bolder label" (02.11.2026): the
 * selected chip draws no 1px edge of its own (the `--segment-chip-edge` role
 * in styles/form-fields.css stays defined but unread); the chip is the card
 * with its `elev-1` (whose hairline lip it keeps), and the selected label
 * turns 600 ({@link SEGMENT_ON_WEIGHT}). An earlier version had shipped A, an inset ring in
 * the field edge: `"inset-ring inset-ring-(--segment-chip-edge)"` here brings
 * it back on the chip and the indicator.
 */
export const SEGMENT_CHIP_EDGE = "";

/**
 * The selected label's weight. A bolder face is about
 * 3 % wider, so every label reserves its 600 width ({@link SEGMENT_LABEL}):
 * a hugging chip keeps its width as it slides and the neighbours stay put.
 */
export const SEGMENT_ON_WEIGHT = "font-semibold";

/**
 * The label box of a segment that prints text. A column of the label and a
 * hidden, zero-height twin of it at 600 (`::after` reading `data-label`), so
 * the box is always as wide as the bold label and the visible text centres in
 * it. The twin's `content` carries an empty alternative text (`/ ''`), and it
 * is `visibility: hidden`: the accessible name and `textContent` stay the
 * label once. SegmentedControl and the segmented Tabs both wear it.
 */
export const SEGMENT_LABEL =
  "inline-flex min-w-0 max-w-full flex-col items-center " +
  "after:pointer-events-none after:invisible after:h-0 after:overflow-hidden after:font-semibold after:select-none " +
  "after:content-[attr(data-label)_/_'']";

/**
 * `md` is a row control (44 → 40 at md), `sm` a dense inline one, `field` a
 * form field: flat 44 at every width, the Height Canon of the inputs beside
 * it (a „Mitgliedsart" track sat 4px under its fields from md).
 */
export type SegmentSize = "sm" | "md" | "field";

/** The well itself: edge, fill and the selected ink role. */
export const SEGMENT_TRACK_SURFACE =
  "rounded-control border border-(--segment-track-edge) bg-(--segment-track) " +
  SEGMENT_ON_INK;

/**
 * What the sliding indicator needs from its positioning box: the
 * `group/track` its variants read, `relative` for offsetLeft, `isolate` so
 * the chip's `-z-10` stays inside. A scrolling Tabs track puts this on an
 * inner scroller and the surface on the frame around it, so the edge fade
 * masks the segments and never the well's own border.
 */
export const SEGMENT_TRACK_GROUP = "group/track relative isolate items-stretch";

export const SEGMENT_TRACK_BASE =
  SEGMENT_TRACK_GROUP + " " + SEGMENT_TRACK_SURFACE;

export const SEGMENT_TRACK_SIZE: Record<SegmentSize, string> = {
  md: "min-h-11 gap-1 p-1 md:min-h-10 pointer-coarse:min-h-11",
  sm: "min-h-9 gap-0.5 p-0.5",
  field: "min-h-11 gap-1 p-1",
};

/**
 * A track whose segments share the width (a form row). `flex`, never
 * `flex w-full`: a block-level flex already fills its container and still
 * honours a caller's margin, where `w-full` plus `mx-4` overflowed its card by
 * the margin (GateLine).
 */
export const SEGMENT_TRACK_LAYOUT = {
  stretch: "flex",
  // `w-fit`: in a flex column (a form section) a hugging track was stretched
  // to the column while its segments packed to the left, an empty well
  // beside them; fit-content is the hug in every parent,
  // where `self-start` would also misalign it in a centred toolbar row.
  // `flex-wrap`: at 200 % text the segments ran out of the track instead of
  // taking a second row (WCAG 1.4.4); the indicator follows a
  // segment onto its row (--ind-y).
  hug: "inline-flex w-fit max-w-full flex-wrap",
} as const;

/**
 * A stretched segment may wrap its label to two balanced lines instead of
 * running past the track at 390 („Verzicht begründen"); the track grows with
 * it. A hugging segment keeps its label on one line.
 */
export const SEGMENT_STRETCH =
  "min-w-0 flex-1 basis-0 text-center leading-tight whitespace-normal [text-wrap:balance]";

/** The sliding chip. Hidden until the action has measured (see sliding-indicator.ts). */
export const SEGMENT_INDICATOR =
  "pointer-events-none absolute top-0 left-0 -z-10 hidden h-(--ind-h) w-(--ind-w) translate-x-(--ind-x) translate-y-(--ind-y) " +
  "rounded-inner bg-card shadow-elev-1 " +
  SEGMENT_CHIP_EDGE +
  " transition-[translate,width,height] duration-(--dur-fast) ease-(--ease-out) motion-reduce:transition-none " +
  "group-data-[indicator=placing]/track:block group-data-[indicator=placing]/track:transition-none " +
  "group-data-[indicator=ready]/track:block forced-colors:hidden!";

export const SEGMENT_BASE =
  "hit-area relative inline-flex items-center justify-center gap-1.5 rounded-inner font-medium whitespace-nowrap select-none [&_svg]:shrink-0 " +
  "transition-colors duration-(--dur-fast) " +
  "focus-visible:focus-ring-inset disabled:cursor-not-allowed disabled:text-ink-300 " +
  "forced-colors:disabled:text-[GrayText]";

export const SEGMENT_SIZE: Record<SegmentSize, string> = {
  md: "px-3 text-body",
  sm: "px-2.5 text-body",
  field: "px-3 text-body",
};

/** Selected: the chip is the segment's own until the indicator takes over. */
export const SEGMENT_ON =
  "text-(--segment-on-ink) bg-card shadow-elev-1 " +
  SEGMENT_ON_WEIGHT +
  " " +
  SEGMENT_CHIP_EDGE +
  // Under the indicator the chip's edge goes transparent, never `inset-ring-0`:
  // that one draws a 0px ring in `currentColor`, the Rose Ink of the selected
  // label, so with no edge colour set (pick C) the box-shadow named the kit's
  // pink and Atlas's ink-focus guard (chrome-axe.spec.ts) flagged it.
  " group-data-[indicator]/track:bg-transparent group-data-[indicator]/track:shadow-none group-data-[indicator]/track:inset-ring-transparent " +
  // Forced colours drop the chip; the selected segment takes the system
  // Highlight pair, and the focus outline the colour paired with that fill.
  "forced-colors:forced-color-adjust-none forced-colors:bg-[Highlight]! forced-colors:text-[HighlightText]! forced-colors:[--focus-forced:HighlightText]";

/**
 * `not-disabled:`, never `enabled:`: `:enabled` matches form controls only,
 * so a Tabs LINK segment (an `<a>`) never got its hover.
 */
export const SEGMENT_OFF = "text-ink-500 not-disabled:hover:text-ink-900";

/**
 * The edge fade of a scrolling strip (overflowFade in sliding-indicator.ts
 * sets `data-overflow`): only the edge content hides behind fades, and a strip
 * that fits does not fade at all. Worn by the Tabs strips and the overflowing
 * FilterChips row, on the SCROLLER, never on a box whose own edge is the
 * affordance (the segmented well keeps its border outside the mask).
 *
 * The outer 0.75rem of each fade is fully transparent: the active tab is
 * placed clear of the fade, so what sits at the very edge is the cut tail of
 * a neighbouring label, and a linear fade left that fragment readable (a lone
 * „n" left of „Beiträge"). The fade still reads over the inner
 * 1.75rem. Each fade is 2.5rem unless the strip sets `--fade-start` /
 * `--fade-end`: Tabs shortens one at rest rather than fade its active label
 * (tab-scroll.ts). The transparent part is `--hide-start` /
 * `--hide-end` (default 0.75rem): Tabs widens it under a scroll chevron, so
 * the chevron sits on nothing. FilterChips widens them where a
 * chip has only its count left (`overflowFade`, `tail`).
 */
export const OVERFLOW_FADE =
  "data-[overflow=end]:[mask-image:linear-gradient(to_right,black_calc(100%-var(--fade-end,2.5rem)),transparent_calc(100%-var(--hide-end,0.75rem)))] " +
  "data-[overflow=start]:[mask-image:linear-gradient(to_left,black_calc(100%-var(--fade-start,2.5rem)),transparent_calc(100%-var(--hide-start,0.75rem)))] " +
  "data-[overflow=both]:[mask-image:linear-gradient(to_right,transparent_var(--hide-start,0.75rem),black_var(--fade-start,2.5rem),black_calc(100%-var(--fade-end,2.5rem)),transparent_calc(100%-var(--hide-end,0.75rem)))]";
