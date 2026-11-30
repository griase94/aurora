/**
 * The money ruler's input, read strictly: German (`1.234,56`, `1 234,5`,
 * `12,`) or English with a dot decimal (`1,234.56`, `12.5`), an optional
 * leading minus and a trailing €. Anything a lenient parser would re-read
 * (a third decimal, a lone comma group like `1,234`, `0.005`) is refused:
 * the ruler shows the format that works instead of a different amount.
 * The digits are read as integers, never through a float (money is integer
 * cents).
 */
const GERMAN = /^(?:[1-9]\d{0,2}(?:[.\u00a0\u202f ]\d{3})+|\d+)(?:,\d{0,2})?$/u;
const ENGLISH = /^(?:[1-9]\d{0,2}(?:,\d{3})+|\d+)\.\d{1,2}$/;

/**
 * The largest amount the ruler sets: 999.999.999,99 €. Past nine integer
 * digits the ledger beside it squeezed to a word a line at 390, and past
 * 2^53 cents a float can no longer hold the amount exactly (99999999999999,99
 * came back as 100.000.000.000.000,00 €).
 */
export const RULER_MAX_CENTS = 99_999_999_999;

export function rulerCents(raw: string): number | null {
  const s = raw.trim();
  const neg = /^[-−]/.test(s);
  const body = s.replace(/^[-−]\s*/, "").replace(/\s*€$/, "");
  const decimal = GERMAN.test(body) ? "," : ENGLISH.test(body) ? "." : null;
  if (!decimal) return null;
  const c = digitsToCents(body, decimal);
  if (c === null || !Number.isSafeInteger(c) || c > RULER_MAX_CENTS)
    return null;
  return neg ? -c : c;
}

/** `1.234,5` (decimal ",") or `1,234.5` (decimal "."), already validated, in cents. */
function digitsToCents(body: string, decimal: "," | "."): number | null {
  const at = body.lastIndexOf(decimal);
  const whole = (at < 0 ? body : body.slice(0, at)).replace(/\D/g, "");
  const minor = (at < 0 ? "" : body.slice(at + 1)).padEnd(2, "0");
  if (!whole && minor === "00") return at < 0 ? null : 0;
  const cents = Number(whole || "0") * 100 + Number(minor);
  return Number.isFinite(cents) ? cents : null;
}
