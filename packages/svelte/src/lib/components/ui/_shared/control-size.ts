/**
 * The size vocabulary every control shares: one `size` prop, one height
 * ladder, one set of field widths, one row scope.
 *
 * Heights are tokens (`--au-control-h-sm|md|lg|xl|row`, Tailwind
 * `h-control-sm` …), so a coarse pointer or a density scope changes them
 * without a component knowing. This file holds the names and the rule that
 * picks a size; it holds no pixel value.
 *
 *   sm  2rem (2.75rem under a coarse pointer): rows, toolbars, table cells,
 *       never a form column
 *   md  2.75rem, the default: fields, form actions, standalone buttons
 *   lg  3.25rem
 *   xl  4rem
 *
 * Inside a toolbar, bulk bar, filter bar, list head, pager or row-action
 * cell, stamp `CONTROL_ROW_SCOPE`: `md` there is the row height
 * (`--au-control-h-row`, 2.5rem, 2.75rem under a coarse pointer; a `Table`'s
 * rows take the small step). It replaces the old `size="row"`.
 */

/** The size of a control. `md` is the default. */
export type ControlSize = "sm" | "md" | "lg" | "xl";

/** Every control size, smallest first. */
export const CONTROL_SIZES: readonly ControlSize[] = Object.freeze([
  "sm",
  "md",
  "lg",
  "xl",
]);

/**
 * The size a control renders at: the `size` prop when the caller names one,
 * else `md`. A control whose sizes stop at `lg` (it passes `supported`
 * without `xl`) draws an `xl` as `lg`. Density never picks a size: it moves
 * the heights behind the names instead.
 *
 *   resolveControlSize(undefined)                    // "md"
 *   resolveControlSize("xl", ["sm", "md", "lg"])     // "lg"
 */
export function resolveControlSize(
  size: ControlSize | undefined,
  supported: readonly ControlSize[] = CONTROL_SIZES,
): ControlSize {
  const wanted = size ?? "md";
  if (supported.includes(wanted)) return wanted;
  if (wanted === "xl" && supported.includes("lg")) return "lg";
  return "md";
}

/** The token that holds a size's height, for inline styles and CSS. */
export function controlHeightVar(size: ControlSize): string {
  return `var(--au-control-h-${size})`;
}

/**
 * The width of a field that is not the column's full width: `xs` 6rem
 * (a postcode), `sm` 10rem (a date), `md` 20rem, `lg` 28rem, `full` 100 %
 * (the default). Any other width is the `--au-field-width` knob. IbanField
 * never goes under the width of an IBAN in its groups, and in PostcodeCity the
 * width is that of the pair.
 */
export type FieldWidth = "xs" | "sm" | "md" | "lg" | "full";

/** Each field width as a CSS length. */
export const FIELD_WIDTHS: Readonly<Record<FieldWidth, string>> =
  Object.freeze({
    xs: "6rem",
    sm: "10rem",
    md: "20rem",
    lg: "28rem",
    full: "100%",
  });

/**
 * What a field's `width` writes into `--au-field-width`; nothing for `full`.
 * The width caps the field only where the column is at least a quarter wider:
 * a 20rem field in a phone's 22rem column would end a few pixels short of its
 * neighbours, which reads as a mistake, so there it fills the column. The
 * second term is the switch: huge while the column is narrower than that,
 * below zero from there on. On a phone every field fills its column, whatever
 * its name: `--_field-fill` is 100 % under 48rem (styles/foundations.css).
 */
export function fieldWidthKnob(width: FieldWidth | undefined): string | undefined {
  if (!width || width === "full") return undefined;
  const own = FIELD_WIDTHS[width];
  return `max(${own}, (1.25 * ${own} - 100%) * 9999, var(--_field-fill, 0px))`;
}

/**
 * The row scope: spread on a toolbar, bulk bar, filter bar, list head, pager
 * or row-action cell. Inside it, a control at the default size `md` takes
 * the row height. The rule lives in the generated token CSS
 * (`[data-control-scope="row"]`), so it needs no component code.
 *
 *   <div class="flex gap-2 {CONTROL_ROW_SCOPE.class}" {...CONTROL_ROW_SCOPE.attrs}>
 */
export const CONTROL_ROW_SCOPE = Object.freeze({
  /** A class that names the scope in the markup (no style of its own). */
  class: "control-scope-row",
  /** The attribute the token rule keys on. */
  attrs: Object.freeze({ "data-control-scope": "row" } as const),
});
