/**
 * A formatted amount split before its minor units, so StatCard can demote
 * the cents. The value itself is the one source: the split reads the
 * separator the formatter wrote, so it agrees with the format whatever locale
 * formatted it ("1.173,00 €" from a German formatter in an English page
 * demotes ",00 €", never ".173,00 €").
 *
 * The decimal separator is the last `.`, `,` or `٫` between two digits when
 * the number carries two different separators (`1.234,56`, `1,234.56`). A
 * digit is any decimal digit (`\p{Nd}`), so an amount in Arabic-Indic digits
 * (`١٬١٧٣٫٠٠`) splits at its `٫` too. With one kind only: more than one of
 * it is grouping (`1.234.567`); a single one followed by other than three
 * digits is the decimal (`12,50`); a single one followed by exactly three digits (`1,173`) is ambiguous, and counts as the
 * decimal only when it is `localeDecimal`, the decimal of the page's locale.
 */
export function splitMinor(
  value: string,
  localeDecimal: string,
): { main: string; rest: string } {
  const seps = [...value.matchAll(/(?<=\p{Nd})[.,٫](?=\p{Nd})/gu)];
  const whole = { main: value, rest: "" };
  if (!seps.length) return whole;
  const last = seps[seps.length - 1]!;
  const at = last.index!;
  const kinds = new Set(seps.map((m) => m[0]));
  if (kinds.size === 1) {
    if (seps.length > 1) return whole;
    const digits = /^\p{Nd}+/u.exec(value.slice(at + 1))![0].length;
    if (digits === 3 && last[0] !== localeDecimal) return whole;
  }
  return { main: value.slice(0, at), rest: value.slice(at) };
}
