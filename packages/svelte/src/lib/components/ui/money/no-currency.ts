/**
 * One dev warning per component and page when an amount has no currency:
 * Aurora names no default currency (a library does not guess money), so
 * `<Money>` and `MoneyField` fall back to a plain number, which is rarely
 * what an app means.
 */
const warned = new Set<string>();

export function warnNoCurrency(component: string): void {
  if (warned.has(component)) return;
  warned.add(component);
  console.warn(
    `${component}: no currency, so the amount is a plain number. Pass \`currency\`, or provide one with provideAurora({ currency }).`,
  );
}
