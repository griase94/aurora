/**
 * A figure is never cut: an amount, a day or a range of them wraps where a
 * name may end in an ellipsis. A figure has at least as many digits as letters
 * ("from $1,234.50", "5 Oct 2026"), a currency code (`CHF`, `CFPF`) not
 * counted. Several picks joined by a comma are none, also when their names are
 * digits only ("2021/22, 2022/23"). Internal: not part of the list query's
 * exports.
 */
export function isFigure(text: string): boolean {
  if (text.includes(", ")) return false;
  const digits = text.match(/\p{Nd}/gu)?.length ?? 0;
  const letters =
    text.replace(/(?<!\p{L})\p{Lu}{2,4}(?!\p{L})/gu, "").match(/\p{L}/gu)
      ?.length ?? 0;
  return digits > 0 && digits >= letters;
}
