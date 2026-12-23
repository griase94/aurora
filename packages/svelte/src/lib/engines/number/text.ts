/**
 * Text and number, both ways, for one locale.
 *
 * Reading is forgiving where people differ and strict where a guess would
 * change the value:
 *
 *  - the digits of any script the locale or the keyboard writes are read;
 *  - with both a point and a comma, the last one is the decimal mark
 *    („1.234,5" and "1,234.5" are the same number in every locale: a pasted
 *    figure keeps its value);
 *  - one mark alone is the decimal mark, whichever key it came from, except
 *    the locale's own group mark followed by exactly three digits
 *    („1.234" is 1234 in German, 1.234 in English and in French);
 *  - groups count only where groups stand. A date („12.5.2026"), a version, a
 *    range or two numbers with a space between them are no number;
 *  - text that is no number is `null`, never a number made of its digits.
 */

/** How the number is written; `Intl.NumberFormatOptions` for a decimal, a percentage or a unit. */
export type NumberFormat = Pick<
  Intl.NumberFormatOptions,
  | "style"
  | "unit"
  | "unitDisplay"
  | "minimumFractionDigits"
  | "maximumFractionDigits"
  | "minimumIntegerDigits"
  | "useGrouping"
>;

/** The characters a locale writes numbers with. */
export interface NumberSymbols {
  /** The decimal mark: `.` or `,` (`٫` in Arabic). */
  decimal: string;
  /** The mark between groups of digits: a point, a comma, a space or an apostrophe. */
  group: string;
  /** The digits from 0 to 9. */
  digits: readonly string[];
}

/** A number in the pieces a field shows: the text it holds and what stands around it. */
export interface NumberParts {
  /** Sign, digits, groups and decimal mark: the text to edit. */
  text: string;
  /** What the locale writes before the number (`%` in Turkish), without the space between. */
  prefix: string;
  /** What the locale writes after the number (`%`, `h`, `km/h`), without the space between. */
  suffix: string;
}

/** The first digit of the scripts a keyboard may type beside the locale's own. */
const ZEROS = [0x30, 0x660, 0x6f0, 0x966, 0x9e6, 0xff10];
const MINUS = /[-\u2212\u2013\uFE63\uFF0D]/;
/** Direction marks and the word joiner: they draw nothing and mean nothing. */
const UNSEEN = /[\u061C\u200E\u200F\u2060]/g;
/** The spaces that may stand between groups; never a tab or a line break, which part two values. */
const SPACE = /[ \u00A0\u2007\u2009\u202F]/;
const APOSTROPHE = /['\u2019\u066C]/;
const NUMERIC = new Set([
  "minusSign",
  "plusSign",
  "integer",
  "group",
  "decimal",
  "fraction",
]);

const cache = new Map<string, NumberSymbols>();

/** The decimal mark and the digits of a locale. */
export function numberSymbols(locale: string): NumberSymbols {
  let found = cache.get(locale);
  if (!found) {
    const plain = new Intl.NumberFormat(locale, { useGrouping: false });
    // Seven digits: some locales write no group in a number of four.
    const parts = new Intl.NumberFormat(locale).formatToParts(1234567.5);
    found = {
      decimal: parts.find((p) => p.type === "decimal")?.value ?? ".",
      group: parts.find((p) => p.type === "group")?.value ?? "",
      digits: Array.from({ length: 10 }, (_, n) => plain.format(n)),
    };
    cache.set(locale, found);
  }
  return found;
}

/** `0` to `9` for a digit of any script the engine reads, else `null`. */
function digitOf(char: string, symbols: NumberSymbols): string | null {
  const own = symbols.digits.indexOf(char);
  if (own >= 0) return String(own);
  const code = char.codePointAt(0) ?? 0;
  for (const zero of ZEROS)
    if (code >= zero && code < zero + 10) return String(code - zero);
  return null;
}

/** The decimal and group marks folded to a point and a comma; anything else is itself. */
const fold = (char: string) =>
  char === "\u066B" || char === "\uFF0E" ? "." : char === "\uFF0C" ? "," : char;

/** What one character is in a number of this locale; `null` when it can never be part of one. */
export function numberCharacter(
  char: string,
  locale: string,
): "digit" | "minus" | "mark" | "space" | null {
  if (digitOf(char, numberSymbols(locale)) !== null) return "digit";
  if (MINUS.test(char)) return "minus";
  const plain = fold(char);
  if (plain === "." || plain === ",") return "mark";
  return SPACE.test(char) ||
    APOSTROPHE.test(char) ||
    char.replace(UNSEEN, "") === ""
    ? "space"
    : null;
}

/**
 * The number a text means in a locale, or `null` when it is none: empty, a
 * lone sign, a date, or anything else a number cannot be. A percentage reads
 * as its fraction ("42 %" and "42" are 0.42), as `Intl` writes it. More
 * fraction digits than `format.maximumFractionDigits` are rounded, halves
 * away from zero. A number too large to be exact is `null` too.
 *
 *   parseNumber("1.234,5", "de-DE")                       // 1234.5
 *   parseNumber("1.5", "de-DE")                           // 1.5
 *   parseNumber("12.5.2026", "de-DE")                     // null
 *   parseNumber("42 %", "en", { style: "percent" })       // 0.42
 */
export function parseNumber(
  text: string,
  locale: string,
  format: NumberFormat = {},
): number | null {
  const symbols = numberSymbols(locale);
  const { prefix, suffix } = numberParts(0, locale, format);
  let rest = text.replace(UNSEEN, "").trim();
  for (const affix of [suffix, prefix, format.style === "percent" ? "%" : ""]) {
    if (!affix) continue;
    if (rest.endsWith(affix)) rest = rest.slice(0, -affix.length);
    else if (rest.startsWith(affix)) rest = rest.slice(affix.length);
  }
  rest = rest.trim();

  const first = rest.charAt(0);
  const negative = MINUS.test(first);
  if (negative || first === "+") rest = rest.slice(1).trimStart();

  // One alphabet: ASCII digits, "." and ",", a blank for any space, "'" for any apostrophe.
  let body = "";
  for (const char of rest) {
    const mark = fold(char);
    const plain =
      digitOf(char, symbols) ??
      (mark === "." || mark === ","
        ? mark
        : SPACE.test(char)
          ? " "
          : APOSTROPHE.test(char)
            ? "'"
            : null);
    if (plain === null) return null;
    body += plain;
  }

  const cut = decimalAt(body, fold(symbols.decimal), fold(symbols.group));
  const whole = ungroup(body.slice(0, cut));
  const fraction = body.slice(cut + 1);
  if (whole === null || /\D/.test(fraction) || !(whole || fraction))
    return null;

  const shift = format.style === "percent" ? 2 : 0;
  const plain = `${whole || "0"}.${fraction || "0"}`;
  const digits = format.maximumFractionDigits;
  const size = Number(digits === undefined ? plain : round(plain, digits));
  if (size > Number.MAX_SAFE_INTEGER) return null;
  // The shift in the exponent is exact; a size printed with one of its own is far below any digit shown.
  const value = shift
    ? String(size).includes("e")
      ? size / 100
      : Number(`${size}e-${shift}`)
    : size;
  return negative && value !== 0 ? -value : value;
}

/** Where the decimal mark stands; the end when there is none. */
function decimalAt(body: string, decimal: string, group: string): number {
  const at = Math.max(body.lastIndexOf("."), body.lastIndexOf(","));
  if (at < 0) return body.length;
  const mark = body[at] as string;
  // The same mark twice is a group or nothing; `ungroup` decides.
  if (body.indexOf(mark) !== at) return body.length;
  // The other one stands before it: this is the decimal mark.
  if (body.includes(mark === "." ? "," : ".")) return at;
  const grouped =
    mark === group && mark !== decimal && /^[1-9]\d{0,2}[.,]\d{3}$/.test(body);
  return grouped ? body.length : at;
}

/** The digits of a whole part, or `null` when its groups are none: three digits each, or two and a last three as in India. */
function ungroup(whole: string): string | null {
  if (/^\d*$/.test(whole)) return whole;
  const groups =
    /^[1-9]\d{0,2}([.,' ])\d{3}(\1\d{3})*$/.test(whole) ||
    /^[1-9]\d?(,\d{2})+,\d{3}$/.test(whole);
  return groups ? whole.replace(/\D/g, "") : null;
}

/** A plain decimal text to `digits` fraction digits, halves away from zero. */
function round(plain: string, digits: number): string {
  const scaled = Math.round(Number(`${plain}e${digits}`));
  return Number.isSafeInteger(scaled) ? `${scaled}e-${digits}` : plain;
}

/**
 * A number the way a locale writes it, in the pieces a field shows: the text
 * to edit, and the unit or percent sign that stands beside it.
 *
 *   numberParts(1234.5, "de-DE")                          // { text: "1.234,5", prefix: "", suffix: "" }
 *   numberParts(0.42, "de-DE", { style: "percent" })      // { text: "42", prefix: "", suffix: "%" }
 */
export function numberParts(
  value: number,
  locale: string,
  format: NumberFormat = {},
): NumberParts {
  let text = "";
  let prefix = "";
  let suffix = "";
  for (const part of new Intl.NumberFormat(locale, format).formatToParts(
    value,
  )) {
    if (NUMERIC.has(part.type)) text += part.value;
    else if (/\p{Nd}/u.test(text)) suffix += part.value;
    else prefix += part.value;
  }
  return { text, prefix: bare(prefix), suffix: bare(suffix) };
}

/** An affix without the space and the direction marks around it. */
const bare = (affix: string) =>
  affix.replace(/^[\s\u061C\u200E\u200F]+|[\s\u061C\u200E\u200F]+$/g, "");
