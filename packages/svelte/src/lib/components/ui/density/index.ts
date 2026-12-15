/**
 * `@aurora/svelte/density`: the density of a scope and the size vocabulary
 * every control shares.
 *
 * - `Density`, `DENSITIES`, `densityAttrs`, `useDensity`: which density is in
 *   effect and how a scope component stamps one.
 * - `ControlSize`, `CONTROL_SIZES`, `resolveControlSize`, `controlHeightVar`:
 *   the `size` prop of every control and the height token behind it.
 * - `FieldWidth`, `FIELD_WIDTHS`: the widths of a field narrower than its
 *   column.
 * - `CONTROL_ROW_SCOPE`: the scope of a toolbar, bulk bar or row-action
 *   cell, where the default control takes the row height.
 */
export {
  DENSITIES,
  densityAttrs,
  useDensity,
  type Density,
} from "./density.js";
export {
  CONTROL_ROW_SCOPE,
  CONTROL_SIZES,
  FIELD_WIDTHS,
  controlHeightVar,
  resolveControlSize,
  type ControlSize,
  type FieldWidth,
} from "../_shared/control-size.js";
