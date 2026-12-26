/**
 * Public class helper: `@aurora/svelte/hero-field`.
 *
 * Hero-Field-Familie shared anatomy: the hero amount and date fields are one anatomy.
 *
 * AmountField (Betrag) and DateField (Datum) are SIBLINGS of ONE anatomy
 *: identical height, radius, edge, prefix zone (20px glyph,
 * 16px inset, 10px to the value), value metric (tabular 700, right ruler) and
 * focus ring. The ONLY difference is the accent colour (--hero-accent) of the
 * figure and its glyphs, and the prefix glyph. Both components import these
 * exact strings so the anatomy can never drift.
 *
 * The edge is the FIELD edge (`border-field-edge`, the hover step, the
 * critical edge when invalid), no longer a 65% mix of the accent. A pink-plum
 * edge on an empty Betrag read as a state before anything was typed, and it
 * was the one field whose boundary changed colour with the booking type. The
 * accent stays where it carries meaning: the figure, the sign and the €.
 *
 * THE GROUND is the one every other field wears (`--au-field-ground`), so a
 * hero on a tinted page is as white as the
 * fields beside it. On a card it is the brand's shallow well
 * (`--au-surface-hero`): the card sets `--au-field-hero-ground`
 * (styles/surfaces-chrome.css). An app's own colour, `--au-field-hero-surface`,
 * beats both. MoneyField and SmartDateField write the same chain on their shell.
 */

/** The field shell. Set `--hero-accent` on the element for border and glyph.
 *
 *  FOCUS is the same 2px `--ring` outline at 2px offset that every other
 *  control wears (the `focus-ring` utility), drawn on the shell while
 *  its text input has `:focus-visible`. An outline, not a box-shadow ring:
 *  it survives forced colours, and the invalid state cannot repaint it.
 *  Keyed to the TEXT input's `:focus-visible` rather than `focus-within`, so
 *  focusing the calendar trigger inside the shell shows only that trigger's
 *  own ring instead of two rings at once. */
export const HERO_WRAP =
  // `@container` makes the shell an inline-size container, and size
  // containment drops the shell's content from its own intrinsic width: in a
  // shrink-to-fit parent (a `flex-wrap` edit row, a Handbuch matrix cell) a
  // shell without one collapsed to its padding, 41px around the sign
  //. The intrinsic width is therefore DECLARED: the width that
  // still fits „12.345,67" plus the invalid icon at the stepped-down figure
  // (HERO_INPUT), 152px with the phone insets and 176px with the wider ones
  // from sm. It is an intrinsic size, not a `min-width`: round 2's
  // `min-w-[9.5rem]` also held in a definite column and overflowed the
  // side-by-side Betrag/Datum pair (`grid-cols-2`) by 11px at 375 and 66px
  // at 320. A column narrower than the floor now gets a
  // narrower shell, and the figure steps down inside it.
  "@container flex items-center min-w-0 [contain-intrinsic-inline-size:9.5rem] sm:[contain-intrinsic-inline-size:11rem] min-h-[calc(3.5rem*var(--field-box,1))] rounded-control overflow-hidden border-[length:calc(1px*var(--field-box,1))] " +
  "bg-[var(--au-field-hero-surface,var(--au-field-hero-ground,var(--au-field-ground)))] [background-clip:var(--au-field-ground-clip)] transition-[border-color] duration-(--dur-fast) " +
  // The hover step skips a disabled, read-only or invalid field (invalid
  // beats hover, as in FIELD_CLASS).
  "border-field-edge hover:not-has-[input:is(:disabled,[readonly],[aria-invalid=true])]:border-field-edge-hover " +
  // Disabled and read-only follow FIELD_CLASS (a disabled hero must not
  // look like a resting one): disabled is the well with the hairline,
  // read-only the quiet edge on the same ground, or neither, nor the
  // height, without the box (data-aurora-readonly, field-class/index.ts).
  "has-[input:disabled]:border-hairline has-[input:disabled]:bg-(--au-field-disabled-ground) " +
  "has-[input[readonly]:enabled]:not-has-[input[aria-invalid=true]]:border-field-edge-readonly " +
  "has-[input[readonly]:enabled]:not-has-[input[aria-invalid=true]]:[--field-box:var(--au-readonly-box,1)] " +
  "has-[input[readonly]:enabled]:not-has-[input[aria-invalid=true]]:bg-[color-mix(in_srgb,var(--au-field-hero-surface,var(--au-field-hero-ground,var(--au-field-ground)))_calc(var(--au-readonly-box,1)*100%),transparent)] " +
  "has-[input:focus-visible]:focus-ring";

/** Error override for the shell (adds after HERO_WRAP). Invalid is the
 *  red border, the in-shell icon (HERO_INVALID_ICON) and the message the
 *  caller renders; focus stays the pink outline outside it, so the two states
 *  read apart. The edge is the critical MARK role, like FIELD_CLASS. */
export const HERO_WRAP_ERROR =
  "border-severity-critical-accent hover:not-has-[input:disabled]:border-severity-critical-accent";

/** The alert icon INSIDE an invalid hero shell, at the value's trailing edge
 *  (after the € of a Betrag, at the ruler of a Datum): the icon goes in
 *  the field, as FIELD_CLASS does for every compact control, and the message
 *  under it then carries none (FieldGroup), so every error shows one icon.
 *  The red edge alone once stood here. Same red as the edge (the critical
 *  mark role, ≥ 3:1 in both modes). */
export const HERO_INVALID_ICON =
  "flex-none size-4 text-severity-critical-accent forced-colors:text-[CanvasText]";

/** The accent prefix zone: a 24px box around the 20px glyph, so the Datum
 *  field's calendar trigger (which wears this class) meets the 24px minimum
 *  target on its own. The margins give back exactly the 4px the box grew
 *  (6+24+2 = 8+20+4 on mobile, 14+24+8 = 16+20+10 from sm), so the glyph's
 *  centre and the value's room are unchanged to the pixel.
 *
 *  The insets tighten on mobile (glyph-to-edge 8px/4px vs 16px/10px) so a
 *  full date (TT.MM.JJJJ) never clips in the side-by-side hero.
 *
 *  The field consolidation measured this: the previous mobile insets (10px/6px) were tuned
 *  against 390px and fall 3px short at 375px — a real device width (iPhone SE /
 *  mini) and the narrowest one we support. There `04.08.2026` needed 111px in a
 *  108px box and dropped its last digit. 8px/4px buys the 4px that closes it;
 *  390px and up are unaffected in appearance beyond 4px more value room. */
export const HERO_PREFIX =
  "flex-none grid place-items-center size-6 ml-1.5 mr-0.5 sm:ml-3.5 sm:mr-2 text-[color:var(--hero-accent)]";

/** Added to a read-only hero's glyph, where the lock stands: it goes with the box, as the insets do. */
export const READONLY_GLYPH =
  "[--field-lock:1.125rem] w-[calc(1.5rem*var(--au-readonly-box,1))] ml-[calc(0.375rem*var(--au-readonly-box,1))] mr-[calc(0.125rem*var(--au-readonly-box,1))] sm:ml-[calc(0.875rem*var(--au-readonly-box,1))] sm:mr-[calc(0.5rem*var(--au-readonly-box,1))]";

/** Added to a read-only hero's input: with the box the figure stands at its
 *  ruler, without one the input takes its text's width and starts where the
 *  label does. */
export const READONLY_FIGURE =
  "flex-[var(--au-readonly-box,1)_1_auto] field-sizing-content pr-[calc(0.625rem*var(--au-readonly-box,1))] sm:pr-[calc(1rem*var(--au-readonly-box,1))]";

/** The value input — identical metric in both fields (right-aligned tabular
 *  700). The figure is sized from its FIELD, not the viewport: the shell is an inline-size container and the value takes 8cqi between
 *  18 and 24px, so a Betrag in a half-width cell at 390 shrinks before it
 *  clips while a full-width one keeps its 24. Below the width where a
 *  five-digit Betrag with the invalid icon still fits at 18px, the figure
 *  steps down one more role, to `text-lead` (15px): 10.5rem with the phone
 *  insets (so the side-by-side hero at 390, 173px a cell, keeps its 18) and
 *  12rem with the wider insets from sm. A clamp floor alone clipped the value
 *  („12.1(" in a 60px value box) instead of stepping down. One
 *  more step below 9rem, to `text-body` (13px): at 320 (400 % zoom) the
 *  Datum's value box is 85px and „27.10.2026" needs 94 at 15px (WCAG 1.4.10); 13px fits it, and a 9rem shell only exists there.
 *
 *  THE PLACEHOLDER IS A SIZE SMALLER ON MOBILE, and that is not cosmetics: the
 *  VALUE is tabular („04.08.2026" = 8 fixed-width digits), the PLACEHOLDER is
 *  not („TT.MM.JJJJ" = 8 letters, and T/M/J are wider than a tabular digit).
 *  At 18px the hint needed 113px in the 110px cell at 390 and in 103px at 375 —
 *  so the field that never clips its value clipped the hint that teaches the
 *  format. 15px measures 94px and fits both; from `sm` the placeholder
 *  goes back to the value's own 24px, where it always had room.
 *
 *  `self-stretch`: the input spans the shell's full height, so a tap above or
 *  below the figure lands in it. With `leading-none` alone it was a 21px strip
 *  in the 56px shell, and the rest of the shell took taps and did nothing (the
 *  44px target check at 390). An input centres its text on its own. */
export const HERO_INPUT =
  "flex-1 self-stretch min-w-0 border-0 bg-transparent p-0 text-[clamp(1.125rem,8cqi,1.5rem)] @max-[10.5rem]:text-lead @max-[9rem]:text-body sm:@max-[12rem]:text-lead font-bold leading-none " +
  "tabular-nums tracking-[-0.01em] text-right focus-visible:[outline:2px_solid_transparent] " +
  // The shell owns the focus ring. In forced colours app.css paints every
  // :focus-visible with a !important outline in the base layer, which no
  // utility can outrank, so the input drew a second box inside the shell's
  // ring. Opting the input out of colour forcing lets its
  // --focus-forced be transparent; its text then takes the system colours
  // by hand, so nothing else changes.
  "forced-colors:forced-color-adjust-none forced-colors:[--focus-forced:transparent] forced-colors:text-[CanvasText] " +
  "forced-colors:placeholder:text-[GrayText] forced-colors:disabled:text-[GrayText] " +
  "disabled:cursor-not-allowed disabled:text-ink-500 " +
  "placeholder:text-placeholder placeholder:font-semibold " +
  "placeholder:text-[clamp(0.9375rem,8cqi,1.5rem)]";

/** Added to HERO_INPUT where the placeholder is a format („TT.MM.JJJJ") and
 *  not a figure („0,00"): at the figure's size, for a pair has one, in the plain
 *  weight, so an empty date is not the loudest thing of its form. Both date
 *  engines read `--au-date-mask-weight` and `--au-date-mask-scale` (0.75 is
 *  18 px beside a figure of 24); a smaller mask stands in the figure's middle,
 *  not on its line, by the half of what their capitals differ in height. */
export const HERO_MASK =
  "placeholder:font-[weight:var(--au-date-mask-weight,400)] " +
  "placeholder:text-[length:max(0.9375rem,clamp(0.9375rem,8cqi,1.5rem)_*_var(--au-date-mask-scale,1))] " +
  "placeholder:[translate:0_calc((1em_-_clamp(1.125rem,8cqi,1.5rem))_*_0.364)]";

/** The trailing currency glyph (€) — accent-coloured, 18/700. */
export const HERO_SUFFIX =
  "flex-none grid place-items-center pl-1.5 pr-4 text-title-s font-bold text-[color:var(--hero-accent)]";
