/**
 * Public class helper: `@aurora/svelte/field-class`.
 *
 * The ONE form-field baseline (the height canon).
 *
 * Every input, select and textarea in the app wears FIELD_CLASS. It lived in
 * `admin/transactions/fields/` until the field consolidation, which meant the Kit imported it
 * UPWARD out of a feature folder (`ui/date-field` → `admin/…`) — a layering
 * inversion that also made the constant look feature-local when it is in fact
 * app-wide.
 *
 * HEIGHT CANON (ratified 2026-08-04): a form field is flat `h-11` — 44px on
 * EVERY viewport, no `md:h-10` step-down. Eight to eleven stacked fields in a
 * dialog gain nothing visible from 40px, lose touch comfort, and reflow on every
 * resize. The `md:h-10` step belongs to ROW controls (toolbar, bulk bars, dense
 * rows), where a single line sits beside a list and each pixel counts — see
 * TOOLBAR_CONTROL in `ui/list-toolbar/toolbar-class.ts`.
 *
 * Other tokens: `rounded-control` (the 10px control radius role), the field edge
 * (`border-field-edge`, one step darker under a pointer; `data-aurora-edges`
 * sets how firm it is, for an app or a subtree, and only `strong` reaches 3:1
 * at rest: the label, the value or placeholder, hover and focus tell a field
 * too),
 * and the `focus-ring` on keyboard focus: a 2px --ring OUTLINE 2px outside the
 * border. Not a box-shadow ring: the invalid state used to paint its own red
 * ring, which replaced the focus ring's colour, so a focused invalid field
 * showed no focus at all; an outline also survives forced colours.
 *
 * INVALID (owner decision, 24.10.2026): a red border, an icon and the message
 * (FieldGroup, DateField), nothing else. The red halo is gone, so focus and
 * invalid read together: red border inside, gap, pink outline outside.
 *
 * STATE ORDER: invalid beats hover. The hover step is `enabled:hover:not-aria-invalid:` — a caller that
 * marks invalid with a plain `border-severity-critical` (the portal IBAN
 * fields) would otherwise turn grey under the pointer, because a `hover:`
 * rule outranks an unvariant border; `enabled:` also keeps a disabled input
 * or a read-only `<div>` from promising a hover it cannot honour. Every
 * invalid field sets `aria-invalid`, so both rules key on it. The ground is
 * `--au-field-ground`: the card's white in Light, in Dark a layer that lies one
 * step below whatever surface the field stands on. It ends at the edge there
 * (`--au-field-ground-clip`), so the edge keeps its contrast against that surface.
 *
 * TYPE: the value is 16px under a coarse pointer, because iOS Safari zooms
 * the viewport into any focused field under 16px, and `text-lead` (15px)
 * with a fine pointer, the running-text role, so a value reads one step
 * above its 13px label. Keyed on the pointer only: a narrow desktop window
 * keeps 15px. Placeholders wear `text-placeholder` here, once, so no field can
 * forget it.
 *
 * INVALID ICON: `aria-invalid` also paints a CircleAlert at the
 * trailing edge, inside the field, as a background image
 * (`--field-invalid-icon`, styles/form-fields.css). A background rather than
 * a wrapper element because FIELD_CLASS is worn by raw `<input>`s, selects
 * and triggers all over the app: one string reaches every one of them. Select
 * and Textarea move the icon (beside the chevron, to the top line).
 *
 * READ-ONLY: `[readonly]` (the attribute, not `:read-only`, which a select and
 * a button match too) has one look in every field, and `data-aurora-readonly`
 * picks it. `boxed`, the default: the field's own box with the ink undimmed,
 * the edge at `--au-field-edge-readonly`, no hover step, and a lock at the
 * inline end (`--field-readonly-icon`, a background as the alert is). `plain`:
 * the value as a line of text, without edge, ground, insets, control height or
 * lock. Both are one set of rules: edge, inset and least height are multiplied
 * by `--field-box`, which only a read-only field sets, to the knob
 * `--au-readonly-box` (1 or 0). So every other field keeps its size, and a
 * caller's `h-*`, `min-h-*`, `px-*` or `border-0` replaces the class as it does
 * on an editable one. The lock's room at the end is a state of its own, as the
 * alert's is, times `--au-readonly-lock`. An invalid read-only
 * field has none of this (`not-aria-invalid:`): the box, its red edge and the
 * alert, in both looks. A raw `<select>` with the attribute can still be changed,
 * so it is not drawn as locked (`:not(select)`; Select locks itself). A disabled one is
 * disabled: `--au-field-disabled-ground` (the well in Light, none in Dark) and
 * `ink-500`, no opacity, so the value stays legible but plainly dead.
 *
 * AUTOFILL: Chrome and Safari paint an autofilled field pale yellow or blue
 * (an `!important` UA rule an author cannot outrank) and drop its background
 * image. A very long transition on both holds the field's own fill and the
 * invalid icon where they were when the browser filled it; round 1's inset
 * shadow painted the card OVER the icon and over the read-only and disabled
 * fill. The text fill follows the theme's ink. Known limit: a field that
 * turns invalid while it is still autofilled shows the red edge and message
 * but no in-field icon in Chromium.
 *
 * WIDTH: `min(100%, var(--au-field-width, 100%))`. A field fills its column
 * by default (on a phone too); a narrower field is the caller's choice,
 * through Input's `width` or the `--au-field-width` knob on an ancestor.
 *
 * HEIGHT: the `md` control token (`--au-control-h-md`, 44px), the same token
 * as every other control at `md`; a row scope (`CONTROL_ROW_SCOPE`) re-points
 * it. Textarea wears FIELD_SURFACE, never the height.
 *
 * INVALID EDGE: `--sev-critical-accent`, the critical MARK role: the
 * `--sev-critical` fill in Light (#dc2626, unchanged) and the reading tone in
 * Dark (#ff7777), where the fill measured 2.6:1 on the card and sat beside an
 * icon and a message drawn in the reading tone, so the edge read as a
 * second, darker red. Edge, icon and message are now one red in each mode.
 */
/** The single-line field height: the `md` control token. */
const FIELD_H =
  "h-control-md min-h-[calc(var(--au-control-h-md)*var(--field-box,1))]";

/**
 * The single-line field height.
 * @deprecated Use `FIELD_CLASS`, or a control's `size` prop (the height is the `--au-control-h-*` token).
 */
export const FIELD_HEIGHT = "h-control-md min-h-control-md";

/** Everything a field wears except its height: the Textarea's whole class. */
export const FIELD_SURFACE = [
  "w-[min(100%,var(--au-field-width,100%))] rounded-control border-[length:calc(1px*var(--field-box,1))] border-field-edge bg-(--au-field-ground) [background-clip:var(--au-field-ground-clip)] px-[calc(0.75rem*var(--field-box,1))] text-base pointer-fine:text-lead text-foreground",
  "placeholder:text-placeholder",
  // Forced colours: the hint is GrayText, named rather than left to the
  // engine (High Contrast White paints GrayText #600000, the dark red the
  // r5 finish review saw under the Bezeichnung).
  "forced-colors:placeholder:text-[GrayText]",
  // A value or example longer than the field ends in „…" rather than a cut
  // letter beside the invalid mark („z. B. Münche" at 320). While someone
  // types there the browser scrolls the text and draws no ellipsis.
  "text-ellipsis",
  // State order: invalid beats hover; a read-only field promises no hover.
  "enabled:hover:not-aria-invalid:[&:not([readonly])]:border-field-edge-hover",
  "aria-invalid:border-severity-critical-accent",
  "transition-[border-color] duration-(--dur-fast)",
  // The mark sits at the inline end: `--field-icon-pos` flips with `dir`
  // (styles/form-fields.css), the padding is logical.
  "aria-invalid:bg-(image:--field-invalid-icon) aria-invalid:bg-no-repeat aria-invalid:bg-size-[1rem] aria-invalid:bg-position-(--field-icon-pos) aria-invalid:pe-9",
  "[&:not(select)[readonly]]:enabled:not-aria-invalid:[--field-box:var(--au-readonly-box,1)] [&:not(select)[readonly]]:enabled:not-aria-invalid:border-field-edge-readonly [&:not(select)[readonly]]:enabled:not-aria-invalid:bg-(--au-field-readonly-ground)",
  // The end inset: the lock's room (2.25rem) with a lock, the box's inset without.
  "[&:not(select)[readonly]]:enabled:not-aria-invalid:pe-[calc(2.25rem*var(--au-readonly-lock,1)_+_0.75rem*var(--field-box)*(1_-_var(--au-readonly-lock,1)))]",
  "[&:not(select)[readonly]]:enabled:not-aria-invalid:bg-(image:--field-readonly-icon) [&:not(select)[readonly]]:enabled:not-aria-invalid:bg-no-repeat [&:not(select)[readonly]]:enabled:not-aria-invalid:bg-size-[calc(0.875rem*var(--au-readonly-lock,1))] [&:not(select)[readonly]]:enabled:not-aria-invalid:bg-position-(--field-icon-pos)",
  "disabled:cursor-not-allowed disabled:border-hairline disabled:bg-(--au-field-disabled-ground) disabled:text-ink-500",
  // Forced colours map the well and ink-500 to Canvas and CanvasText, so a
  // disabled field looked editable: GrayText is the
  // system's own word for it.
  "forced-colors:disabled:border-[GrayText] forced-colors:disabled:text-[GrayText]",
  "autofill:[transition:background-color_600000s_0s,background-image_600000s_0s_allow-discrete] autofill:[-webkit-text-fill-color:var(--foreground)]",
  "focus-visible:focus-ring",
].join(" ");

/** Without the box a read-only field is one line of text high; with it nothing is capped. */
const READONLY_H =
  "[&:is(input)[readonly]]:enabled:not-aria-invalid:max-h-[calc(1lh_+_var(--field-box)*100vh)]";

export const FIELD_CLASS = `${FIELD_H} ${FIELD_SURFACE} ${READONLY_H}`;

/**
 * The same field as a SHELL around an inner `<input>` (smart fields).
 *
 * A smart field draws affixes, a ghost, a status mark and a refused-glyph pop
 * INSIDE the field's edge, so the edge belongs to a wrapper and the input is
 * borderless inside it. Everything else is FIELD_SURFACE's grammar, keyed on
 * the inner input instead of the element itself: the height canon
 * (FIELD_HEIGHT), the control radius, the field edge with its hover step,
 * the read-only edge, the disabled well, the value type (16px below md
 * or on touch, `text-lead` from md with a fine pointer) and the
 * `focus-ring` outline while the input has
 * `:focus-visible` (the hero-shell precedent, HERO_WRAP).
 *
 * The edge follows the shell's TONE, not `aria-invalid`, because a smart
 * field knows two kinds of trouble:
 *  - `data-tone="critical"` — the server's word, and (by default) a
 *    problem the field shows while it marks itself invalid: the critical mark edge, as FIELD_CLASS paints
 *    `aria-invalid`;
 *  - `data-tone="warn"` — the amber edge of option A in the same decision
 *    (29.09: "amber means a human must act, red means failure").
 * The icon is the field's own (the status slot), never a background image:
 * the shell has no `aria-invalid`, and the slot keeps one place for it.
 *
 * Padding and gap read `--smart-pad-x` / `--smart-gap`, so `[data-aurora-density]`
 * can tighten them without touching the height.
 */
export const FIELD_SHELL_CLASS = [
  `relative flex items-center ${FIELD_H} w-[min(100%,var(--au-field-width,100%))] min-w-0 cursor-text`,
  "gap-(--smart-gap,0.5rem) px-[calc(var(--smart-pad-x,0.75rem)*var(--field-box,1))]",
  "rounded-control border-[length:calc(1px*var(--field-box,1))] border-field-edge bg-(--au-field-ground) [background-clip:var(--au-field-ground-clip)] text-base pointer-fine:text-lead text-foreground",
  // State order as FIELD_SURFACE: a tone beats hover; a read-only or disabled
  // field promises no hover.
  "hover:not-data-tone:not-has-[input:is(:disabled,[readonly])]:border-field-edge-hover",
  "data-[tone=warn]:border-severity-warn-accent",
  "data-[tone=critical]:border-severity-critical-accent",
  // Read-only, as FIELD_SURFACE; the lock is the field's own, in its status slot.
  "has-[input[readonly]:enabled]:not-data-tone:[--field-box:var(--au-readonly-box,1)] has-[input[readonly]:enabled]:not-data-tone:max-h-[calc(1lh_+_var(--field-box)*100vh)]",
  "has-[input[readonly]:enabled]:not-data-tone:border-field-edge-readonly has-[input[readonly]:enabled]:not-data-tone:bg-(--au-field-readonly-ground)",
  "has-[input:disabled]:cursor-not-allowed has-[input:disabled]:border-hairline has-[input:disabled]:bg-(--au-field-disabled-ground) has-[input:disabled]:text-ink-500",
  "forced-colors:has-[input:disabled]:border-[GrayText] forced-colors:has-[input:disabled]:text-[GrayText]",
  "has-[input:focus-visible]:focus-ring",
  "transition-[border-color] duration-(--dur-fast)",
].join(" ");

/**
 * The ONE checkbox anatomy.
 *
 * `accent-primary` rather than a raw palette colour: the app had eleven
 * checkbox anatomies including `accent-indigo-600` and `accent-pink-600`, which
 * state a brand that is not ours and do not follow a theme flip.
 */
export const CHECKBOX_CLASS =
  "size-4 shrink-0 rounded border-hairline accent-primary";

/** The row scope, re-exported beside the field classes (`ui/_shared/control-size.ts`). */
export { CONTROL_ROW_SCOPE } from "../_shared/control-size.js";
