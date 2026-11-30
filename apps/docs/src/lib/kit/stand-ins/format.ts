/**
 * A one-decimal percent for the type pages, local to the docs app, with the
 * real minus sign (U+2212). Money goes through the kit's own engine
 * (`formatMoney` from `@aurora/svelte/money`), not through here.
 */
const pct1 = new Intl.NumberFormat("de-DE", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const realMinus = (s: string) => s.replace(/-/g, "−");

/** One-decimal percent: `31.5` → `31,5 %`. */
export function pctOne(n: number): string {
  return realMinus(pct1.format(n)) + " %";
}
