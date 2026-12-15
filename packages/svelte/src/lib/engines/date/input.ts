/**
 * The ONE date-input contract: mask, parser and error sentences.
 *
 * Before this module the app had TWO copies of the same parser — one inline in
 * `ui/date-field/DateField.svelte`, one in `ui/hero-field/date-parse.ts` — plus
 * two different error texts for the same mistake. "Same parsing contract" was a
 * comment, not code, and the two copies had already drifted apart in what they
 * said to the user.
 *
 * It is an engine module (framework-free, server-safe) rather than a file
 * next to the components because the SERVER needs the same sentences: the
 * sentences are a `DateEngineMessages` pack (English here, German in
 * `locales/de`), and the field and a server pass the same pack, so a date
 * rejected on the client and the same date rejected on the server are
 * described with one voice.
 *
 * Everything here is pure: no DOM, no Svelte, no clock, no `Date` arithmetic
 * across a time zone. An ISO calendar date carries no zone, so it is handled as
 * a string and only ever compared as a string. Whatever depends on which day
 * it is takes `today` as an argument: the caller counts it in its own zone
 * (`todayIn(tz)` in `./zone.ts`; the reference app's is Europe/Berlin),
 * never `new Date().toISOString()`.
 */

import { DMY_DOT, type DateDisplayOrder } from "./order.js";

export type { DateDisplayOrder, DateOrder } from "./order.js";

/** The separators a human may type instead of the dot. */
const SEPARATORS = new Set([".", ",", "/", "-", " "]);

/**
 * The order the digit grammar types in. Day first and month first are typed;
 * a year-first locale (sv-SE) keeps the day-first grammar with dots for now,
 * and its people type ISO, which every order reads.
 */
function typingOrder(order: DateDisplayOrder | undefined): DateDisplayOrder {
  return !order || order.order === "ymd" ? DMY_DOT : order;
}

/**
 * The text with the locale's separator turned into the grammar's dot. The
 * grammar reads every separator alike, so nothing a person typed changes
 * meaning; the order's groups keep their places.
 */
function toDots(text: string, order: DateDisplayOrder): string {
  return order.separator === "." ? text : text.split(order.separator).join(".");
}

/** The grammar's dots shown as the locale's separator. */
function fromDots(text: string, order: DateDisplayOrder): string {
  return order.separator === "." ? text : text.split(".").join(order.separator);
}

/** Positional `A.B.Y…` of the order read as day first (`MM.DD.` → `DD.MM.`). */
function dotsToDayFirst(dots: string, order: DateDisplayOrder): string {
  if (order.order !== "mdy") return dots;
  const parts = dots.split(".");
  if (parts.length < 2) return dots;
  [parts[0], parts[1]] = [parts[1]!, parts[0]!];
  return parts.join(".");
}

/**
 * The text in the grammar's positional dots, the way the date engine's
 * readers take it (`03/15/2026` in en-US → `03.15.2026`). Exposed for the
 * phrase reader, which reads digits through the same grammar.
 */
export function dateTextToDots(text: string, order?: DateDisplayOrder): string {
  return toDots(text, typingOrder(order));
}

/**
 * Numeric text of one order rewritten in another, group for group: when the
 * locale switches under a field, `03.04.2026` (de-DE) becomes `04/03/2026`
 * (en-US) and is never re-read as 3 April's mirror. Text with a letter (a
 * phrase) is returned as it is.
 *
 * Only a COMPLETE date converts (day, month and a two- or four-digit year).
 * A date still being typed (`03.`, `03.1`) gives `null`: its groups mean
 * something else in the new order, so the caller drops it and shows the
 * committed value again.
 */
export function convertDateText(
  text: string,
  from: DateDisplayOrder | undefined,
  to: DateDisplayOrder | undefined,
): string | null {
  const a = typingOrder(from);
  const b = typingOrder(to);
  if (a === b || text.trim() === "" || /\p{L}/u.test(text)) return text;
  const dots = toDots(text.trim(), a);
  if (!/^\d{1,2}\.\d{1,2}\.(\d{2}|\d{4})$/.test(dots)) return null;
  const dayFirst = dotsToDayFirst(dots, a);
  // The swap is its own inverse: day first → the target's positions.
  return fromDots(dotsToDayFirst(dayFirst, b), b);
}

/** Positional dots of `order` turned day first (`03.15.2026` → `15.03.2026`). */
export function dateDotsToDayFirst(
  dots: string,
  order?: DateDisplayOrder,
): string {
  return dotsToDayFirst(dots, typingOrder(order));
}

/**
 * True iff `s` is a REAL calendar date in strict `YYYY-MM-DD` form.
 *
 * A bare `/^\d{4}-\d{2}-\d{2}$/` regex accepts impossible dates like
 * `2026-02-30` or `2026-13-01`; those then reach Postgres `::date` casts and
 * throw, surfacing as an opaque 500 (and, on the public Auslagen form, an
 * orphaned Blob upload). This round-trips the parts through a UTC `Date` and
 * checks losslessness. `Date.UTC` is safe here precisely because both the
 * input and the comparison are UTC — no local offset is ever consulted.
 */
export function isValidIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number) as [number, number, number];
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * ISO `YYYY-MM-DD` → the display of `order` (default `TT.MM.JJJJ`; en-US
 * `MM/DD/YYYY`). Empty string when unusable.
 */
export function isoToDisplay(
  iso: string | null | undefined,
  order?: DateDisplayOrder,
): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [y, m, d] = iso.split("-");
  const o = typingOrder(order);
  return fromDots(dotsToDayFirst(`${d}.${m}.${y}`, o), o);
}

/**
 * Expand a two-digit year around a pivot of "current year + 1".
 *
 * Ratified 02.09.2026: `15.09.26` is accepted and blur shows the four-digit
 * year back, so the human SEES which year the field understood. The pivot sits
 * one year ahead of today because a date one year out (a Frist, a Leistungs-
 * datum) is ordinary while a date 74 years out is not: with today in 2026, `27`
 * reads as 2027 and `28` as 1928.
 *
 * Century-agnostic on purpose — it derives the century from the pivot instead
 * of hard-coding 1900/2000, so it does not quietly rot in 2074.
 */
export function expandTwoDigitYear(yy: number, today: string): number {
  const pivot = Number(today.slice(0, 4)) + 1;
  const candidate = Math.floor(pivot / 100) * 100 + yy;
  return candidate <= pivot ? candidate : candidate - 100;
}

/**
 * Format whatever the human typed into `TT.MM.JJJJ` while they type it.
 *
 * The dot is never demanded of a person again: eight digits are enough
 * (`15092026` → `15.09.2026`). A typed separator terminates the current group
 * early and pads it (`1,` → `01.`), which is what makes the de-DE decimal
 * keyboard (a comma and no dot) work retroactively.
 *
 * A complete string is normalised losslessly and IDEMPOTENTLY: `15.09.2026`,
 * `15/09/2026`, `15,09,2026`, `15092026` and the ISO form `2026-09-15` all mask
 * to `15.09.2026`, and masking that again changes nothing. Idempotence is the
 * condition under which the seven existing e2e specs that `fill()` a full
 * display string keep passing.
 *
 * Calendar validity is NOT this function's job — `30.02.2026` masks cleanly and
 * is rejected later, with the raw text left standing so the human can fix it.
 *
 * @param raw   current field text (may already carry mask dots)
 * @param caret caret offset into `raw`; the returned offset keeps the same
 *              number of digits to its left, so editing mid-string does not
 *              throw the cursor to the end
 */
/**
 * A whole date written year first: ISO `2026-10-03`, and the same with dots or
 * slashes (`2026.10.03`, `2026/10/03`), which pasted text and the no-JS server
 * read alike.
 */
// Any four-digit year, as main reads ISO: one outside the typed window
// (`2101-01-01`) is read as that year and gets the year's own sentence,
// never a day-first misreading („Das Jahr 101 …").
const YEAR_FIRST_PASTE = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/;
/** A year a person types, as four digits: TYPED_YEAR_MIN (1900) to TYPED_YEAR_MAX (2100). */
const TYPED_YEAR = "(?:19\\d{2}|20\\d{2}|2100)";

export function maskDateInput(
  raw: string,
  caret: number = raw.length,
  order?: DateDisplayOrder,
): { display: string; caret: number } {
  const o = typingOrder(order);
  if (o === DMY_DOT) return maskDots(raw, caret, o);
  const r = maskDots(toDots(raw, o), caret, o);
  return { display: fromDots(r.display, o), caret: r.caret };
}

/** {@link maskDateInput} in the grammar's positional dots. */
function maskDots(
  raw: string,
  caret: number,
  o: DateDisplayOrder,
): { display: string; caret: number } {
  // A pasted ISO date is the one shape whose separator means something else
  // (`-` between YEAR and month, not day and month), so it is converted before
  // the generic walk sees it.
  const iso = YEAR_FIRST_PASTE.exec(raw.trim());
  let source = raw;
  if (iso) {
    const [, isoYear = "", isoMonth = "", isoDay = ""] = iso;
    source = dotsToDayFirst(
      `${isoDay.padStart(2, "0")}.${isoMonth.padStart(2, "0")}.${isoYear}`,
      o,
    );
  }

  const walked = maskWalk(source, o.order).display;
  if (o.order === "mdy") {
    // Eight compact digits typed year first (`20261003`) walk month first to
    // `02.02.61003`, a five-digit year no month-first date has.
    const c = /^0(2)\.(\d{2})\.(\d)(\d{2})(\d{2})$/.exec(walked);
    const cIso = c ? `${c[1]}${c[2]}${c[3]}-${c[4]}-${c[5]}` : null;
    const display =
      !iso && cIso && isValidIsoDate(cIso)
        ? `${c![4]}.${c![5]}.${cIso.slice(0, 4)}`
        : walked;
    const nextCaret =
      iso || display !== walked
        ? display.length
        : maskWalk(source.slice(0, caret), o.order).display.length;
    return { display, caret: Math.min(nextCaret, display.length) };
  }
  // Eight compact digits whose day-first reading has a five-digit year
  // (`20.02.61003`) are the year-first date they spell (`20261003`), when it
  // is a real one; otherwise the long year stays the shown problem it is.
  const compact = /^(19|20)\.0([2-9])\.(\d)(\d{2})(\d{2})$/.exec(walked);
  const compactIso = compact
    ? `${compact[1]}${compact[2]}${compact[3]}-${compact[4]}-${compact[5]}`
    : null;
  // The window's last year typed compact: `21001231` walks to `21.00.1231`,
  // a month 00 that no day-first date has, so it is the 31.12.2100.
  const last = /^21\.00\.(\d{2})(\d{2})$/.exec(walked);
  if (!iso && last && isValidIsoDate(`2100-${last[1]}-${last[2]}`)) {
    const display = `${last[2]}.${last[1]}.2100`;
    return { display, caret: display.length };
  }
  // Only when the day-first reading's year was never a year a person types
  // (outside TYPED_YEAR_MIN–MAX: `20.02.6100…` is `2026…` typed compact). A plausible
  // one (`20.02.2072` and a ninth digit) is a long year to say, never a day to
  // invent by dropping a typed digit (rule e: the typed digits, in order).
  const dayFirstYear = compact
    ? Number(`${compact[3]}${compact[4]}${compact[5]!.slice(0, 1)}`)
    : 0;
  const display =
    compact &&
    compactIso &&
    isValidIsoDate(compactIso) &&
    (dayFirstYear < TYPED_YEAR_MIN || dayFirstYear > TYPED_YEAR_MAX)
      ? `${compact[5]}.${compact[4]}.${compact[1]}${compact[2]}${compact[3]}`
      : walked;

  // The caret is the LENGTH OF THE MASKED PREFIX, not a digit count.
  //
  // Counting digits looked equivalent and was not: a typed separator makes the
  // mask insert a padding zero (`1,` → `01.`), and that zero is a new digit
  // sitting BEFORE the caret. Positioning after the n-th digit then landed
  // inside the day, so `1,5,2026` typed key by key came out as `05.20.260` —
  // the comma keyboard worked on paste and broke while typing
  //. The walk has no lookahead, so masking a prefix yields
  // exactly the prefix of the full result, including any padding it triggered;
  // its length is therefore where the human's next keystroke belongs.
  const nextCaret =
    iso || display !== walked
      ? display.length
      : maskWalk(source.slice(0, caret)).display.length;

  return { display, caret: Math.min(nextCaret, display.length) };
}

/**
 * The years a typed date may have at all (rule c): outside them nothing is
 * confirmed, so a carried digit can never post 12.03.1202. A TYPING bound for
 * any date (a birthday, a receipt, a deadline), not a year set: which
 * Buchungsjahre exist is year-menu.ts, the storage bound is year.ts.
 */
export const TYPED_YEAR_MIN = 1900;
export const TYPED_YEAR_MAX = 2100;

/** The default `years` range of a date field, built from the two bounds above. */
export const DEFAULT_YEAR_WINDOW: readonly [from: number, to: number] = [
  TYPED_YEAR_MIN,
  TYPED_YEAR_MAX,
];

/**
 * A typed year outside the field's `years` (rule c), in English.
 * @deprecated since 0.1, remove in 0.2: use `yearRange` of a `DateEngineMessages` pack.
 */
export function yearRangeMessage(
  year: number,
  from: number,
  to: number,
): string {
  return DATE_ENGINE_MESSAGES_EN.yearRange({ year, from, to });
}

/**
 * A month the walk formed from one digit 2–9 (`12.3` → `12.03.`) and the
 * digit it then carried into the year (`12.03.1`): undone when the person's
 * own separator or a fifth year digit shows the two digits were ONE month
 * group (`12.31.`). Only `0[2-9]` can come from that carry.
 */
function carriedMonth(month: string | undefined): boolean {
  return (
    month !== undefined &&
    month.length === 2 &&
    month[0] === "0" &&
    month[1]! >= "2"
  );
}

/**
 * The mask itself: source characters in, `TT.MM.JJJJ`-shaped text out.
 *
 * The walk keeps NO state its own output does not show, so masking the
 * display plus one key gives exactly what masking the whole typed text gives:
 * typing and pasting the same characters cannot disagree (rule d). That is
 * why it never drops a digit (a fifth year digit stays and is blamed), never
 * hides a separator that ended a short year (`12.01.0.` stays visible) and
 * never looks ahead.
 *
 * Decision table (the tests pin each row):
 *  - a full day or month group (2 digits) gets its dot at once, possible or
 *    not (`32` → `32.`, blamed by the reader, never refused or carried);
 *  - a first day digit 4–9 or month digit 2–9 forms its group at once
 *    (`9` → `09.`, `15.3` → `15.03.`): no two-digit day or month starts so;
 *  - a digit after such a month goes to the year (`1532026` → 15.03.2026),
 *    and comes BACK when the person shows the month had two digits: their
 *    separator after one year digit (`12.31.` → `12.31.`), or a fifth year
 *    digit when the swapped day and month make a real date (`12312025`);
 *  - a separator pads a one-digit group (`1,` → `01.`); after a two- or
 *    four-digit year it changes nothing; after a one- or three-digit year it
 *    stays as a fourth dot, so the digits after it can never slide into the
 *    year (`121.0.2026` → `12.01.0.2026`, a shown problem);
 *  - anything else is `dropped` and reported by the caller.
 */
function maskWalk(
  source: string,
  order: "dmy" | "mdy" | "ymd" = "dmy",
): { display: string; dropped: string } {
  // Month first, the first group is the month (a digit 2–9 forms it alone)
  // and the second the day (4–9); the carried-month repair is day first only.
  const monthFirst = order === "mdy";
  const groups: string[] = [];
  let current = "";
  let year = "";
  let extra: string | null = null;
  let dropped = "";

  const uncarry = (rest: string) => {
    groups[1] = `${groups[1]![1]}${year[0]}`;
    year = rest;
  };

  for (const char of source) {
    if (char >= "0" && char <= "9") {
      if (extra !== null) {
        extra += char;
        continue;
      }
      if (groups.length === 2) {
        if (year.length < 4) year += char;
        else if (
          !monthFirst &&
          carriedMonth(groups[1]) &&
          swapIsReal(
            groups[0]!,
            `${groups[1]![1]}${year[0]}`,
            `${year.slice(1)}${char}`,
          )
        )
          uncarry(`${year.slice(1)}${char}`);
        else year += char;
        continue;
      }
      if (current === "") {
        const alone =
          (groups.length === 0) !== monthFirst ? char >= "4" : char >= "2";
        // No year-first window here: `2032026` is the 20.03.2026 a German
        // types, so `20.3` pads like every other day. A year
        // typed first is read by `yearFirstTyping` once a dash says so.
        if (alone) {
          groups.push(`0${char}`);
          continue;
        }
      }
      current += char;
      if (current.length === 2) {
        groups.push(current);
        current = "";
      }
      continue;
    }
    if (SEPARATORS.has(char)) {
      if (extra !== null) continue;
      if (groups.length === 2) {
        if (year === "") continue; // the dot after the month, or a doubled one
        if (year.length === 1 && !monthFirst && carriedMonth(groups[1]))
          uncarry("");
        else if (year.length === 1 || year.length === 3) extra = "";
        continue;
      }
      if (current === "") continue; // leading or doubled separator
      groups.push(current.padStart(2, "0"));
      current = "";
      continue;
    }
    // Letters and anything else are not part of a numeric date.
    dropped += char;
  }

  let display: string;
  if (groups.length === 0) display = current;
  else if (groups.length === 1) display = `${groups[0]}.${current}`;
  else
    display = `${groups[0]}.${groups[1]}.${year}${extra === null ? "" : `.${extra}`}`;
  return { display, dropped };
}

/** `dd`.`mm` read the other way round (`12.31.` → 31.12.) is a real day of `yyyy`. */
function swapIsReal(dd: string, mm: string, yyyy: string): boolean {
  if (yyyy.length !== 4) return false;
  return isValidIsoDate(
    `${yyyy}-${dd.padStart(2, "0")}-${mm.padStart(2, "0")}`,
  );
}

/** How the typed text is read: digits are masked, a letter makes it a phrase. */
export type DateTextMode = "empty" | "numeric" | "phrase";

const LETTER = /\p{L}/u;

/**
 * The mode of the text, derived on every edit and never stored: any letter
 * makes it a phrase (`gestern`, and `15. mä` on its way to `15. März`).
 */
export function dateTextMode(text: string): DateTextMode {
  if (text.trim() === "") return "empty";
  return LETTER.test(text) ? "phrase" : "numeric";
}

/**
 * A date typed YEAR FIRST (`2026-10-03`), on its way. The auto-dot has no way
 * to know that `2026` is a year, so it dots and pads it into `20.02.6`; the
 * person says it was one by typing a dash (or a dot or slash) after the four
 * digits: `20.02.6-` and `2012-` are years. An impossible month of 13 to 19
 * (`20.15.`) is a year on its own, since no day-month can be meant. A 20 or 19
 * followed by a single month digit is the day first (`2032026` is the
 * 20.03.2026), never a year the auto-dot made up. Eight
 * compact digits are read by `maskDateInput` (`20261003`).
 *
 * Returns the text in year-first form (`2026-`, `2026-10-`, `2026-10-0`), the
 * finished date as `TT.MM.JJJJ` once the day has two digits, or `null` when
 * the text is not a year-first date.
 */
export function yearFirstTyping(
  raw: string,
  order?: DateDisplayOrder,
): string | null {
  const o = typingOrder(order);
  const read = yearFirstDots(toDots(raw, o), o.order === "mdy");
  // The finished date comes back day first; it is shown in the order's places.
  return read !== null && read.includes(".") ? dotsToDayFirst(read, o) : read;
}

function yearFirstDots(raw: string, monthFirst: boolean): string | null {
  const t = raw.trim();
  let year: string;
  let rest: string;
  // The mask padded a month digit after 19/20 (`20.02.6`): its digits are the
  // year as typed (`2026`) when a separator follows. Month first, a 2 forms
  // the month alone (`02.02.6` is `2026`) and the day pads 4–9 (`19.04.0`).
  const paddedMonthFirst = monthFirst
    ? /^0(2)\.(\d{2})\.(\d)([-./].*)?$/.exec(t)
    : null;
  const padded =
    paddedMonthFirst ??
    (monthFirst
      ? /^(19|20)\.0([4-9])\.(\d)([-./].*)?$/
      : /^(19|20)\.0([2-9])\.(\d)([-./].*)?$/
    ).exec(t);
  const dotted = /^(\d{2})\.(\d{2})\.?(.*)$/.exec(t);
  const plain = /^(\d{4})(.*)$/.exec(t);
  if (padded && padded[4] !== undefined) {
    year = `${padded[1]}${padded[2]}${padded[3]}`;
    rest = padded[4].replace(/[./]/g, "-");
  } else if (dotted) {
    year = `${dotted[1]}${dotted[2]}`;
    rest = dotted[3] ?? "";
    // The mask's own dot follows the second pair (`20.12.`), so a dot or
    // slash typed right after it is the year-first separator, as the dash
    // is (`2012.10.03` and `2012/10/03` read as typed).
    if (/^[./]/.test(rest)) rest = rest.replace(/[./]/g, "-");
  } else if (plain) {
    year = plain[1]!;
    rest = plain[2] ?? "";
    // After four typed digits a dot or slash is a separator like the dash.
    rest = rest.replace(/[./]/g, "-");
  } else return null;
  if (!new RegExp(`^${TYPED_YEAR}$`).test(year)) return null;
  if (!/^[\d-]*$/.test(rest)) return null;
  const dashed = rest.startsWith("-") || (plain !== null && rest === "");
  // Only a month no day-month can have, and that the person typed whole
  // (13 to 19; 20 to 99 would be the mask's padded single digit).
  const monthDigits = Number(year.slice(2));
  // Typed (`20.15`) and pasted (`20151012`) read the same way.
  const impossibleMonth = !padded && monthDigits > 12 && monthDigits < 20;
  if (!dashed && !impossibleMonth) return null;
  if (plain && !dotted && rest === "" && !impossibleMonth) return null;

  // Month and day, each up to two digits; a dash ends a group and pads it.
  const groups: string[] = [];
  let current = "";
  let consumed = 0;
  for (const ch of rest) {
    if (ch === "-") {
      consumed += 1;
      if (current === "") continue;
      groups.push(current.padStart(2, "0"));
      current = "";
    } else {
      if (current.length === 2) {
        groups.push(current);
        current = "";
      }
      if (groups.length === 2) break;
      consumed += 1;
      current += ch;
    }
    if (groups.length === 2) break;
  }
  if (current.length === 2 && groups.length < 2) {
    groups.push(current);
    current = "";
  }
  // Never a group that cannot be: `1996-41` is no month, so the text is
  // not read year first and the day-month walk names it instead.
  const impossible = (g: string, max: number) =>
    g.length === 2 && (Number(g) < 1 || Number(g) > max);
  if (impossible(groups[0] ?? "", 12) || impossible(groups[1] ?? "", 31))
    return null;
  if (groups.length === 2) {
    const [month, day] = groups as [string, string];
    // Digits after the day are a fifth, sixth … year digit, kept like typing
    // keeps them (never dropped: `1989-11-11694` is not 11.11.1989).
    const after = rest.slice(consumed).replace(/\D/g, "");
    return `${day}.${month}.${year}${after}`;
  }
  if (groups.length === 1) return `${year}-${groups[0]}-${current}`;
  return `${year}-${current}`;
}

/** Why the typing formatter did not keep a character. */
export interface DateTypingRefusal {
  /** The characters that were not kept, in typing order. */
  chars: string;
  /**
   * Refusals: `letters` (words are switched off for this field), `chars` (a
   * symbol no date has), `full` (a key after a complete date).
   *
   * Shown problems of a group the person typed (kept, never
   * refused, so typing and pasting agree): `day` (00, 32–99), `month` (00,
   * 13–99), `calendar` (30.02.), `yearLong` (`chars` = the digits past four),
   * `yearShort` (a one- or three-digit year the person ended with a
   * separator), `parts` (digits after that: `chars` = them), `yearRange`
   * (`chars` = the year, outside the field's window) and `leap` (`chars` =
   * the inferred year that has no 29 February).
   */
  reason:
    | "letters"
    | "chars"
    | "full"
    | "day"
    | "month"
    | "calendar"
    | "yearLong"
    | "yearShort"
    | "parts"
    | "yearRange"
    | "leap";
}

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/**
 * The first group of a masked numeric date that can never become a real date
 * whatever follows, or `null`: `32.`, `00.`, `12.13.`, `30.02.`, a year with
 * a fifth digit, a short year the person ended with a separator. The reader
 * names it as the field's own problem; nothing refuses or moves it (rule a).
 * 29.02. stands: the year is not typed yet. `chars` is the group (`32`,
 * `13`), the day and month (`30.02.`) or the year digits concerned.
 */
export function impossibleDateGroup(
  display: string,
  order?: DateDisplayOrder,
): DateTypingRefusal | null {
  const o = typingOrder(order);
  const dots = toDots(display, o);
  if (!/^[\d.]*$/.test(dots)) return null;
  const [first = "", second = "", year = "", extra] = dots.split(".");
  const monthFirst = o.order === "mdy";
  const [day, month] = monthFirst ? [second, first] : [first, second];
  if (monthFirst && month.length === 2) {
    // The month is the first group month first: named before the day.
    const n = Number(month);
    if (n < 1 || n > 12) return { chars: month, reason: "month" };
  }
  if (day.length === 2) {
    const n = Number(day);
    if (n < 1 || n > 31) return { chars: day, reason: "day" };
  }
  if (month.length === 2) {
    const n = Number(month);
    if (n < 1 || n > 12) return { chars: month, reason: "month" };
    if (day.length === 2 && Number(day) > DAYS_IN_MONTH[n - 1]!) {
      return {
        chars: fromDots(`${first}.${second}.`, o),
        reason: "calendar",
      };
    }
  }
  if (extra !== undefined) {
    return extra === ""
      ? { chars: year, reason: "yearShort" }
      : { chars: extra, reason: "parts" };
  }
  if (year.length > 4) return { chars: year.slice(4), reason: "yearLong" };
  return null;
}

export interface DateTypingResult {
  display: string;
  caret: number;
  mode: DateTextMode;
  /** Set when a character was not kept — the field must say so, never drop silently. */
  refused: DateTypingRefusal | null;
}

/**
 * The typing contract of the smart DateField: numeric text is
 * masked exactly as {@link maskDateInput} always did (auto-dot, the comma
 * keyboard, padding on a separator); a letter switches to phrase mode, where
 * the text is left as typed — which is what fixes the old silent swallow of
 * `gestern`.
 *
 * One piece of structure is still drawn in phrase mode: a day that the mask
 * already dotted gets its space back before the month word (`15.m` → `15. m`,
 * the dot came from the mask and the space it swallowed was the person's).
 *
 * `phrases: false` keeps the old digits-only field, but a letter is then
 * REFUSED and reported, not dropped without a word.
 */
export function formatDateTyping(
  raw: string,
  caret: number = raw.length,
  options: { phrases?: boolean; order?: DateDisplayOrder } = {},
): DateTypingResult {
  const phrases = options.phrases ?? true;
  const order = typingOrder(options.order);
  const mode = dateTextMode(raw);
  if (mode === "phrase" && phrases) {
    const spaced = /^(\s*\d{1,2}\.)(?=\p{L})/u.exec(raw);
    if (spaced) {
      const at = spaced[1]!.length;
      return {
        display: `${raw.slice(0, at)} ${raw.slice(at)}`,
        caret: caret >= at ? caret + 1 : caret,
        mode,
        refused: null,
      };
    }
    return { display: raw, caret, mode, refused: null };
  }

  const yearFirst = yearFirstTyping(raw, order);
  if (yearFirst !== null) {
    const shown = yearFirst.includes(".")
      ? fromDots(yearFirst, order)
      : yearFirst;
    return {
      display: shown,
      caret: shown.length,
      mode: "numeric",
      refused: null,
    };
  }

  const { display, caret: nextCaret } = maskDateInput(raw, caret, order);
  const iso = YEAR_FIRST_PASTE.test(raw.trim());
  const { dropped } = iso
    ? { dropped: "" }
    : maskWalk(toDots(raw, order), order.order);
  // The walk never drops a digit (a fifth year digit is kept and blamed), so
  // what it drops is a letter (phrases off) or a symbol no date has.
  const refused: DateTypingRefusal | null =
    dropped === ""
      ? null
      : { chars: dropped, reason: LETTER.test(dropped) ? "letters" : "chars" };
  return { display, caret: nextCaret, mode: dateTextMode(display), refused };
}

/**
 * German display → canonical ISO, or `null` when it is not a real date.
 *
 * Accepts one or two digits for day and month and two or four for the year
 * (two-digit years go through {@link expandTwoDigitYear}). Returns `null` for
 * BOTH "incomplete" and "impossible" — callers that need to tell those apart
 * (and every user-facing one does) use {@link parseDateInput}.
 */
export function displayToIso(
  display: string,
  today: string,
  order?: DateDisplayOrder,
): string | null {
  const o = typingOrder(order);
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/.exec(
    toDots(display.trim(), o),
  );
  if (!m) return null;
  const [, first = "", second = "", yy = ""] = m;
  const [dd, mm] = o.order === "mdy" ? [second, first] : [first, second];
  const day = Number(dd);
  const month = Number(mm);
  const year =
    yy.length === 2 ? expandTwoDigitYear(Number(yy), today) : Number(yy);
  const iso = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return isValidIsoDate(iso) ? iso : null;
}

/** Inclusive `min`/`max` bounds check on two ISO strings (lexical = chronological). */
export function isWithinBounds(
  iso: string,
  min?: string,
  max?: string,
): boolean {
  if (min && iso < min) return false;
  if (max && iso > max) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Error sentences: ONE pack for client and server. Never "Enter a valid date"
// for a date that plainly exists: an out-of-bounds date is its own class with
// its own sentence.
// ---------------------------------------------------------------------------

/**
 * The sentences the date engine says, as a pack: the field's chrome family
 * extends it, and a server that reads dates passes the same pack, so both
 * say the same words. English is the default; `locales/de` has the German.
 */
export interface DateEngineMessages {
  /** A date that stopped halfway: `15.09` or `15.09.20`. */
  incomplete: string;
  /** A year typed with more than four digits: how many are too many. */
  yearTooLong(extra: number): string;
  /** A date the calendar does not have (`30.02.2026`); `display` may be empty. */
  calendar(display: string): string;
  /**
   * Words the grammar cannot read (`soon`, `15.09.2026x`): names what was
   * typed (`notUnderstoodQuote`) and offers the one shape that always works.
   */
  notUnderstood(a: { text: string; quoteMax?: number }): string;
  /** The default bound sentences when the caller supplies none. */
  min(min: string): string;
  max(a: { max: string; today: string }): string;
  /** A typed year outside the field's `years` (rule c). */
  yearRange(a: { year: number; from: number; to: number }): string;
}

const enDayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** `2026-03-15` as "15 March 2026". */
function enDay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return enDayFormat.format(new Date(Date.UTC(y, m - 1, d)));
}

/** The engine's English sentences: the default of every reading. */
export const DATE_ENGINE_MESSAGES_EN: DateEngineMessages = {
  incomplete: "Day.month.year, e.g. 15.09.2026.",
  yearTooLong: (extra) =>
    extra === 1
      ? "The year has one digit too many."
      : `The year has ${extra} digits too many.`,
  calendar: (display) =>
    display.trim()
      ? `There's no ${display.trim()}.`
      : "That date doesn't exist.",
  notUnderstood: ({ text, quoteMax }) => {
    const quote = notUnderstoodQuote(text, quoteMax);
    return quote === null
      ? "That isn't a date. Try 15.3."
      : `‘${quote}’ isn't a date. Try 15.3.`;
  },
  min: (min) => `No earlier than ${enDay(min)}.`,
  max: ({ max, today }) =>
    max === today ? "Today at the latest." : `No later than ${enDay(max)}.`,
  yearRange: ({ year, from, to }) =>
    `Year ${year} isn't possible here – ${from} to ${to}.`,
};

/**
 * A date that stopped halfway, in English.
 * @deprecated since 0.1, remove in 0.2: use `incomplete` of a `DateEngineMessages` pack.
 */
export const INCOMPLETE_DATE_MESSAGE = DATE_ENGINE_MESSAGES_EN.incomplete;

/**
 * A year with too many digits, in English.
 * @deprecated since 0.1, remove in 0.2: use `yearTooLong` of a `DateEngineMessages` pack.
 */
export function yearTooLongMessage(extra: number): string {
  return DATE_ENGINE_MESSAGES_EN.yearTooLong(extra);
}

/**
 * A date the calendar does not have, in English.
 * @deprecated since 0.1, remove in 0.2: use `calendar` of a `DateEngineMessages` pack.
 */
export function calendarDateMessage(display?: string): string {
  return DATE_ENGINE_MESSAGES_EN.calendar(display ?? "");
}

/**
 * Words the grammar cannot read, in English.
 * @deprecated since 0.1, remove in 0.2: use `notUnderstood` of a `DateEngineMessages` pack.
 */
export function dateNotUnderstoodMessage(
  text: string,
  quoteMax: number = NOT_UNDERSTOOD_QUOTE_MAX,
): string {
  return DATE_ENGINE_MESSAGES_EN.notUnderstood({ text, quoteMax });
}

/** The longest text the not-understood sentence still quotes (signed off: 12). */
export const NOT_UNDERSTOOD_QUOTE_MAX = 12;

/** The quote room of a line narrower than 300 px (the 360 px phone: 288). */
export const NOT_UNDERSTOOD_QUOTE_NARROW = 8;

/**
 * A glyph's width in ordinary lowercase letters (about 7 px at the line's
 * 12 px Inter), measured in the lab: i/l/t/r and spaces 3-4.5 px, W 11.8,
 * M/m 10.5-10.8, w 9.8, capitals up to 9.2. Rounded up, never down: an
 * underestimate wraps the line.
 */
function glyphWeight(c: string): number {
  if (/[ijlfrtI1.,:;'!|\s]/.test(c)) return 0.55;
  if (/[W@%]/.test(c)) return 1.7;
  if (/[mM]/.test(c)) return 1.55;
  if (/w/.test(c)) return 1.4;
  if (/\p{Lu}/u.test(c)) return 1.3;
  if (/\d/.test(c)) return 1.05;
  return 1;
}

/** The ellipsis of a cut quote takes about half a letter more than a letter. */
const ELLIPSIS_WEIGHT = 0.5;

/**
 * What the not-understood sentence quotes of `text`, or null for the unquoted
 * sentence. The sentence holds ONE row (the FieldLine ruling), so the quote
 * must fit the room the line has: `quoteMax` characters, glyph-weighted
 * (twelve `m` measure about 1.5 times twelve ordinary letters; a cut quote
 * also pays for its ellipsis).
 *  - over 12 characters: never quoted (signed off);
 *  - fits `quoteMax`: quoted whole;
 *  - otherwise cut to what fits, with „…“ (`blubberblubb` at 360 px →
 *    `blubberb…`; twelve `m` at 390 → seven). The same text is never quoted
 *    in full on a narrow line and dropped on a wide one.
 */
export function notUnderstoodQuote(
  text: string,
  quoteMax: number = NOT_UNDERSTOOD_QUOTE_MAX,
): string | null {
  const chars = [...text];
  if (chars.length > NOT_UNDERSTOOD_QUOTE_MAX) return null;
  const room = Math.min(quoteMax, NOT_UNDERSTOOD_QUOTE_MAX);
  /** How many leading characters fit in `units` (and in `room` characters). */
  const fitting = (units: number) => {
    let width = 0;
    let n = 0;
    for (const c of chars) {
      width += glyphWeight(c);
      if (width > units || n === room) break;
      n++;
    }
    return n;
  };
  if (fitting(room) === chars.length) return text;
  const cut = fitting(room - ELLIPSIS_WEIGHT);
  return cut === 0 ? null : `${chars.slice(0, cut).join("").trimEnd()}…`;
}

/** A caller sentence: either fixed text or built from the ISO the human typed. */
export type BoundMessage = string | ((iso: string) => string);

/**
 * The default lower-bound sentence, in English.
 * @deprecated since 0.1, remove in 0.2: use `min` of a `DateEngineMessages` pack.
 */
export function minBoundMessage(min: string): string {
  return DATE_ENGINE_MESSAGES_EN.min(min);
}

/**
 * The default upper-bound sentence, in English.
 * @deprecated since 0.1, remove in 0.2: use `max` of a `DateEngineMessages` pack.
 */
export function maxBoundMessage(max: string, today: string): string {
  return DATE_ENGINE_MESSAGES_EN.max({ max, today });
}

export type DateInputResult =
  | { ok: true; iso: string; display: string }
  | { ok: false; kind: "empty" }
  | { ok: false; kind: "incomplete" | "calendar"; message: string }
  | { ok: false; kind: "min" | "max"; message: string; iso: string };

export interface ParseDateInputOptions {
  min?: string;
  max?: string;
  minError?: BoundMessage;
  maxError?: BoundMessage;
  /** Today, ISO, in the caller's zone (two-digit years and "today" count from it). */
  today: string;
  /** The sentences of a refusal; English by default. */
  messages?: DateEngineMessages;
  /** The order the display is written in (`dateOrderOf(locale)`); day first with dots by default. */
  order?: DateDisplayOrder;
}

/**
 * The whole commit decision in one place: what the value is, or which of the
 * three failure classes it is and exactly which sentence names it.
 *
 * Out-of-bounds keeps its ISO in the result — the caller may want to echo the
 * typed date inside its own sentence ("Am 12.03.1990 gab es den Verein noch
 * nicht …") — but the field still commits an empty hidden value, so the server
 * never has to reject a value the client already refused with a sentence.
 */
export function parseDateInput(
  display: string,
  options: ParseDateInputOptions,
): DateInputResult {
  const { min, max, minError, maxError, today } = options;
  const say = options.messages ?? DATE_ENGINE_MESSAGES_EN;
  const trimmed = display.trim();
  if (trimmed === "") return { ok: false, kind: "empty" };

  const order = typingOrder(options.order);
  const dots = toDots(trimmed, order);
  const iso = displayToIso(dots, today, { order: order.order, separator: "." });
  if (!iso) {
    // "Incomplete" is what a person still typing looks like; "calendar" is a
    // finished date that the calendar does not have. Telling them apart is the
    // difference between a nudge and an accusation.
    const complete = /^\d{1,2}\.\d{1,2}\.(\d{2}|\d{4})$/.test(dots);
    if (complete) {
      return {
        ok: false,
        kind: "calendar",
        message: say.calendar(trimmed),
      };
    }
    // A year with digits past four (`01.03.20266`) is not unfinished: say
    // what is too much, as the smart engine does, not „Tag.Monat.Jahr“.
    const longYear = /^\d{1,2}\.\d{1,2}\.\d{4}(\d+)$/.exec(dots);
    return {
      ok: false,
      kind: "incomplete",
      message: longYear ? say.yearTooLong(longYear[1]!.length) : say.incomplete,
    };
  }

  if (min && iso < min) {
    return {
      ok: false,
      kind: "min",
      iso,
      message: resolveBoundMessage(minError, iso) ?? say.min(min),
    };
  }
  if (max && iso > max) {
    return {
      ok: false,
      kind: "max",
      iso,
      message: resolveBoundMessage(maxError, iso) ?? say.max({ max, today }),
    };
  }
  return { ok: true, iso, display: isoToDisplay(iso, options.order) };
}

function resolveBoundMessage(
  message: BoundMessage | undefined,
  iso: string,
): string | undefined {
  if (message === undefined) return undefined;
  return typeof message === "function" ? message(iso) : message;
}
