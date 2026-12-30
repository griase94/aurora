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
 * CHIP: `--card` with `elev-1`, nested inside the track's corner over its
 * 4px inset. Three roles change how the chosen segment looks:
 * `--segment-on-ink` (the label's ink, else `--au-selected-text`, the active nav
 * item's ink), `--segment-on-weight` (else 600; the hidden twin that reserves
 * the label's width follows it) and `--segment-chip-edge` (a 1px edge, else
 * the hairline). `chip="plain"` leaves the lift's own (segment-chip.ts). Two more hold
 * the chip itself: `--segment-chip` (its ground) and `--segment-chip-shadow`.
 *
 * OFF: a segment that is off draws a lock before its label; the chosen one keeps
 * its place and loses the brand's ink (`--segment-on-off-ink`). When the control is off as a
 * whole, the well loses its ground and the chip lies flat (form-fields.css).
 *
 * HEIGHT: standing alone, the segment is the control; in a row, the track is.
 * `md` gives each segment the control height (`--au-control-h-row`: 40 with a
 * mouse, 44 under a finger) and lets the track grow round it (50 / 54), with
 * the surface corner outside and the control corner inside. `row` gives the
 * height to the TRACK (border and inset included) and the segments stretch
 * into it, so the outside matches the button beside it: 44, and 40 from md
 * under a mouse, like the toolbar controls it stands with. Inside a row scope
 * (`data-control-scope="row"`) both draw as `row` at the row token, like the
 * buttons there. Each scoped class repeats the variants of the one it has to
 * beat: a scope adds no specificity, so the order in the sheet decides. `sm`
 * is a 36px track for dense inline use, `field` a flat 44 like the input
 * beside it. Heights are minimums: a two-line label grows the track instead
 * of overflowing. The chips carry `hit-area`, so under a coarse pointer every
 * segment answers a 44px touch.
 *
 * HOOKS: `md` standing alone reads `--segment-h`, `--segment-track-h`,
 * `--segment-track-radius`, `--segment-radius`, `--segment-px`
 * and `--segment-text`, each with its own value as the fallback. Nothing
 * declares them, so an app sets them on the root or on one control.
 *
 * FORCED COLOURS: the system drops the card chip, its shadow and the ink, so
 * the selected segment paints the Highlight pair itself and the indicator
 * hides. Both use the `!` (important) form on purpose: the indicator variants
 * (`group-data-[indicator]/track:*`) carry a group selector and outrank a
 * plain `forced-colors:` utility, which is how an earlier version shipped a selected
 * segment that painted HighlightText on Canvas, white on white.
 */

/**
 * The chip's 1px edge, over the faint one `elev-1` draws on the same pixel: a
 * hairline again, or what `--segment-chip-edge` holds. The
 * fallback keeps an unset role from ever painting `currentColor`.
 */
export const SEGMENT_CHIP_EDGE =
  "inset-ring inset-ring-(--_segment-edge,var(--segment-chip-edge,var(--hairline)))";

/** On the track (`chip="plain"`): only the lift's own hairline, whatever the page says. */
export const SEGMENT_CHIP_PLAIN = "[--_segment-edge:transparent]";

/**
 * The selected label's weight, `--segment-on-weight`. A bolder face is wider,
 * so every label reserves the selected width ({@link SEGMENT_LABEL}): a
 * hugging chip keeps its width as it slides and the neighbours stay put.
 */
export const SEGMENT_ON_WEIGHT = "font-(weight:--segment-on-weight,600)";

/**
 * The label box of a segment that prints text. A column of the label and a
 * hidden, zero-height twin of it at the selected weight (`::after` reading
 * `data-label`), so the box is always as wide as the bold label and the visible text centres in
 * it. The twin's `content` carries an empty alternative text (`/ ''`), and it
 * is `visibility: hidden`: the accessible name and `textContent` stay the
 * label once. SegmentedControl and the segmented Tabs both wear it.
 */
export const SEGMENT_LABEL =
  "inline-flex min-w-0 max-w-full flex-col items-center " +
  "after:pointer-events-none after:invisible after:h-0 after:overflow-hidden after:font-(weight:--segment-on-weight,600) after:select-none " +
  "after:content-[attr(data-label)_/_'']";

/**
 * The words beside an icon in a stretched segment: as wide as `besideGlyph`
 * says (`--_segment-two`, segment-room.ts). `--_segment-beside` takes that back
 * for a track that never wraps a label and may hide its icons (GateLine).
 */
export const SEGMENT_BESIDE =
  "max-w-(--_segment-beside,var(--_segment-two,100%))";

/**
 * `md` stands alone (the segment is the control), `row` shares a line with
 * other controls (the track is), `sm` is dense inline, `field` a form field
 * beside an input.
 */
export type SegmentSize = "sm" | "md" | "row" | "field";

/** The well itself: edge and fill. Its corner and height come with the size. */
export const SEGMENT_TRACK_SURFACE =
  "border border-(--segment-track-edge) bg-(--segment-track)";

/** The well's corner per size, and the height it owns (`row`, `md` in a row). */
export const SEGMENT_TRACK_SHAPE: Record<SegmentSize, string> = {
  md:
    "rounded-(--segment-track-radius,var(--au-radius-surface)) min-h-(--segment-track-h,var(--au-control-h-row)) " +
    "in-data-[control-scope=row]:rounded-control in-data-[control-scope=row]:min-h-control-row",
  row:
    "rounded-control min-h-11 md:min-h-10 pointer-coarse:min-h-11 " +
    "in-data-[control-scope=row]:min-h-control-row in-data-[control-scope=row]:md:min-h-control-row in-data-[control-scope=row]:pointer-coarse:min-h-control-row",
  sm: "rounded-control min-h-9",
  field: "rounded-control min-h-11",
};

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
  md: SEGMENT_TRACK_SHAPE.md + " gap-1 p-1",
  row: SEGMENT_TRACK_SHAPE.row + " gap-1 p-1",
  sm: SEGMENT_TRACK_SHAPE.sm + " gap-0.5 p-0.5",
  field: SEGMENT_TRACK_SHAPE.field + " gap-1 p-1",
};

/** The chip's corner, concentric with the well's ({@link SEGMENT_TRACK_SHAPE}). */
export const SEGMENT_CORNER: Record<SegmentSize, string> = {
  md: "rounded-(--segment-radius,var(--au-radius-control)) in-data-[control-scope=row]:rounded-inner",
  row: "rounded-inner",
  sm: "rounded-inner",
  field: "rounded-inner",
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
 * it. The segments are equally wide until a word needs more than its share:
 * that one takes the room the others leave over (`--_segment-room`,
 * segment-room.ts). Where there is none left, long words are divided
 * (SEGMENT_DIVIDED), or they would run into the next one; a label without one
 * is never hyphenated. That also takes the word's width out of
 * the track's smallest one, so a stretched track needs a parent with a width
 * of its own, not a table cell or an `auto` column. Two lines keep 6px to the
 * edge, clear of the focus ring. Only in a row scope it may be less, where a
 * single line would grow a compact row by it (its height without the well's 10px). A hugging segment
 * keeps its label on one line.
 */
export const SEGMENT_STRETCH =
  "min-w-(--_segment-room,0) flex-1 basis-0 py-1.5 in-data-[control-scope=row]:py-[clamp(0px,(var(--au-control-h-row)_-_0.625rem_-_1lh)/2,0.375rem)] text-center leading-tight whitespace-normal [text-wrap:balance] " +
  "[overflow-wrap:anywhere]";

/**
 * Whether the language's rules may divide a label (`mayDivide`, segment-room.ts).
 * The label decides and not a limit of 14 letters in CSS: Chromium counts what
 * is left of a word after its first line as a word of its own, so
 * "Aufwands-entschädigung" went on as "entschädigu", "ng"; and Safari has no
 * limit for a word's length at all, only for its two halves.
 */
export const SEGMENT_DIVIDED =
  "hyphens-auto [hyphenate-limit-chars:10_5_4] [-webkit-hyphenate-limit-before:5] [-webkit-hyphenate-limit-after:4]";
export const SEGMENT_WHOLE = "hyphens-manual";

/**
 * The room beside a stretched label, only a minimum there: small at `md`, so
 * two words stay on one line in a card on a phone. As a property, because
 * segment-room.ts counts with the padding that is drawn.
 */
export const SEGMENT_STRETCH_PAD: Record<SegmentSize, string> = {
  md:
    "[--_segment-pad:var(--segment-px,0.5rem)] in-data-[control-scope=row]:[--_segment-pad:0.75rem] " +
    "px-(--_segment-pad) in-data-[control-scope=row]:px-(--_segment-pad)",
  row: "[--_segment-pad:0.75rem] px-(--_segment-pad)",
  sm: "[--_segment-pad:0.625rem] px-(--_segment-pad)",
  field: "[--_segment-pad:0.75rem] px-(--_segment-pad)",
};

/** The chip's ground and shadow, each a role with today's value as its fallback. */
const SEGMENT_CHIP =
  "bg-(--segment-chip,var(--card)) shadow-(--segment-chip-shadow,var(--au-elev-1))";

/** The sliding chip. Hidden until the action has measured (see sliding-indicator.ts). */
export const SEGMENT_INDICATOR =
  "pointer-events-none absolute top-0 left-0 -z-10 hidden h-(--ind-h) w-(--ind-w) translate-x-(--ind-x) translate-y-(--ind-y) " +
  SEGMENT_CHIP +
  " " +
  SEGMENT_CHIP_EDGE +
  " transition-[translate,width,height] duration-(--dur-fast) ease-(--ease-out) motion-reduce:transition-none " +
  "group-data-[indicator=placing]/track:block group-data-[indicator=placing]/track:transition-none " +
  "group-data-[indicator=ready]/track:block forced-colors:hidden!";

export const SEGMENT_BASE =
  "hit-area relative inline-flex items-center justify-center gap-1.5 font-medium whitespace-nowrap select-none [&_svg]:shrink-0 " +
  "transition-colors duration-(--dur-fast) " +
  "focus-visible:focus-ring-inset disabled:cursor-not-allowed disabled:text-ink-300 " +
  // Off with a reason: `aria-disabled`, so it stays within reach, and looks as off.
  "aria-disabled:cursor-not-allowed aria-disabled:text-ink-300 " +
  "forced-colors:disabled:text-[GrayText] forced-colors:aria-disabled:text-[GrayText]";

export const SEGMENT_SIZE: Record<SegmentSize, string> = {
  // A button's room and label, since the segment is as tall as one. In a row
  // scope it stretches into the track and reads as `row`.
  md:
    SEGMENT_CORNER.md +
    " min-h-(--segment-h,var(--au-control-h-row)) px-(--segment-px,1rem) " +
    "text-(length:--segment-text,0.875rem) leading-(--text-body--line-height) " +
    "in-data-[control-scope=row]:min-h-0 in-data-[control-scope=row]:px-3 in-data-[control-scope=row]:text-body",
  row: SEGMENT_CORNER.row + " px-3 text-body",
  sm: SEGMENT_CORNER.sm + " px-2.5 text-body",
  field: SEGMENT_CORNER.field + " px-3 text-body",
};

/**
 * A glyph-only segment: as wide as it is tall at `md`, never under 40. At the
 * other sizes 40 wide, so two neighbours 4px apart keep their 44px touch regions from
 * overlapping.
 */
export const SEGMENT_ICON: Record<SegmentSize, string> = {
  md: "w-[max(--spacing(10),var(--segment-h,var(--au-control-h-row)))] flex-none px-0 in-data-[control-scope=row]:w-10 in-data-[control-scope=row]:px-0",
  row: "w-10 flex-none px-0",
  sm: "w-10 flex-none px-0",
  field: "w-10 flex-none px-0",
};

/** Selected: the chip is the segment's own until the indicator takes over. */
export const SEGMENT_ON =
  "text-(--segment-on-ink,var(--au-selected-text)) disabled:text-(--segment-on-off-ink,var(--ink-500)) aria-disabled:text-(--segment-on-off-ink,var(--ink-500)) " +
  SEGMENT_CHIP +
  " " +
  SEGMENT_ON_WEIGHT +
  " " +
  SEGMENT_CHIP_EDGE +
  // Under the indicator the chip's edge goes transparent, never `inset-ring-0`:
  // that one draws a 0px ring in `currentColor`, the ink of the selected label,
  // and Atlas's ink-focus guard (chrome-axe.spec.ts) flags it.
  " group-data-[indicator]/track:bg-transparent group-data-[indicator]/track:shadow-none group-data-[indicator]/track:inset-ring-transparent " +
  // Forced colours drop the chip; the selected segment takes the system
  // Highlight pair, and the focus outline the colour paired with that fill.
  "forced-colors:forced-color-adjust-none forced-colors:bg-[Highlight]! forced-colors:text-[HighlightText]! forced-colors:[--focus-forced:HighlightText]";

/**
 * `not-disabled:`, never `enabled:`: `:enabled` matches form controls only,
 * so a Tabs LINK segment (an `<a>`) never got its hover.
 */
export const SEGMENT_OFF = "text-ink-500 not-disabled:not-aria-disabled:hover:text-ink-900";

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

/** A segment that is off with a reason: it looks off and stays focusable. */
export const SEGMENT_REASONED =
  "cursor-not-allowed text-ink-300 not-disabled:hover:text-ink-300 forced-colors:text-[GrayText]";

/**
 * The popover that carries the reason (segment-reason.ts places it). Closed
 * unless the browser knows `:popover-open`. Its block padding is the gap to
 * the segment, so the pointer never leaves both on its way over.
 */
export const SEGMENT_REASON_LAYER =
  "fixed inset-auto hidden w-max max-w-[min(16rem,calc(100vw-1rem))] overflow-visible bg-transparent py-1.5 [&:popover-open]:block";

/** The reason's bubble, the look of the calendar's. */
export const SEGMENT_REASON =
  "block rounded-inner bg-ink-900 px-2.5 py-1.5 " +
  "text-start text-meta leading-snug font-semibold whitespace-normal text-background shadow-elev-3 " +
  "forced-colors:forced-color-adjust-auto forced-colors:border";
