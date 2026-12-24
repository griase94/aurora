/**
 * smart-date — what the smart DateField knows about its text.
 *
 * Pure: no DOM, no Svelte, no timers. The component asks `readDate()` on every
 * edit and hands the verdict, closure and `atRest` to the foundation's timing
 * machine (`smart-field/timing.ts`), which decides WHEN anything is shown;
 * this module only decides WHAT is true and what the line would say.
 *
 * The reading itself lives in the date engine (`$lib/engines/date`:
 * `phrases.ts`, `calendar.ts`, `input.ts`) because the server reads the same
 * text on the no-JS path. This layer adds what only a field has: bounds as verdicts,
 * the soft "stimmt das Jahr?" for far dates, progress, the echo line, the
 * ghost, arrow-key stepping, and the strings in two languages.
 */
import type { Verdict } from "../smart-field/timing.js";
import { dateChromeMessagesEn, dayEn, type DateChromeMessages } from "./date-chrome.js";
import {
  addDays,
  addMonths,
  addYears,
  dayExists,
  defaultDirection,
  isoParts,
  toIso,
  weekdayOf,
  type DateDirection,
} from "../../../engines/date/calendar.js";
import {
  DEFAULT_YEAR_WINDOW,
  formatDateTyping,
  isoToDisplay,
  type BoundMessage,
  type DateTextMode,
  type DateTypingRefusal,
} from "../../../engines/date/input.js";
import type { DateDisplayOrder } from "../../../engines/date/order.js";
import {
  DATE_PHRASES_EN,
  readDateText,
  type DateGhost,
  type DatePhrasePack,
  type DateTextRead,
} from "../../../engines/date/phrases.js";

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

export interface DateMessages extends DateChromeMessages {
  /** The phrase grammar that goes with this language. */
  phrases: DatePhrasePack;
  /** The understood day as a sentence: „Montag, 28. September 2026". */
  echo(iso: string): string;
  /** A word's day: „gestern · Montag, 28. September 2026". */
  echoRelative(phrase: string, iso: string): string;
  /**
   * The echo where the long one does not fit the line on one row (a paired
   * date in half a column): „So, 27.09.2026".
   */
  echoShort(iso: string): string;
  /** The same in one row of half a phone column, where even the unquoted sentence wraps. */
  notUnderstoodShort: string;
  /** Understood words with their tail missing (`letzten`): one whole example. */
  phraseTail(example: string): string;
  /** A day outside the plausible range; `from` / `to` are null for the default ±1 year. */
  farPast(from: string | null): string;
  farFuture(to: string | null): string;
  /** Both far questions where they do not fit (half a phone column). */
  farShort: string;
  /**
   * A day after today where the field expects the past (`plausible: "past"`)
   * or before today where it expects the future (`"future"`): the year is
   * not the likely slip there, so the question is the day itself.
   */
  inFuture: string;
  inPast: string;
  /** Both of those where they do not fit (half a phone column). */
  sideShort: string;
  /** Only a day was typed and no month within one fits it: ask, don't guess. */
  dayOnly: string;
  /**
   * A date typed without its year where the field takes none on its own
   * (`yearRequired`, a birth date): ask for it with an example.
   */
  yearNeeded: string;
  /** A written weekday that is not the date's: „Der 03.10. ist ein Samstag – nicht Freitag?" */
  weekdayMismatch(iso: string, stated: number): string;
  /** Said after the echo when the inferred year is not this year („letztes Jahr"), or null. */
  yearNote(year: number, thisYear: number): string | null;
  /** Before a row of choices: „Meintest du [Sa 03.10.] [Fr 02.10.]?" */
  choosePrompt: string;
  /** A day as a short choice chip: „Sa 03.10." */
  dayChip(iso: string): string;
  /** Spoken once when a chip is taken, with the day it became. */
  taken(echo: string): string;
  /** Labels people copy along with a date; cut from a paste. */
  pasteLabels: readonly string[];
  /**
   * A character the field did not keep (never dropped silently), and the
   * sentence for a group the person typed that cannot be (`day`, `month`,
   * `calendar`, `yearLong`, `yearShort`, `parts`, `leap`).
   */
  refused(refusal: DateTypingRefusal): string;
  /**
   * An arrow step that ran into min or max: the field holds the bound, which
   * is a fine value, so the sentence says the wall, never „too late“.
   */
  wall(bound: "min" | "max", iso: string, today: string): string;
  /** Screen-reader hint that words work too (the visible hint and placeholder carry the format). */
  formatHint: string;
  /** A paste with words glued to a complete date: what the field cut. */
  cutTail(tail: string): string;
  /** The in-field key that switches the phone keypad to letters; starts with its visible „Abc". */
  lettersKey: string;
}

export function echoFormatter(locale: string): (iso: string) => string {
  const fmt = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return (iso) => {
    const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
    return fmt.format(new Date(Date.UTC(y, m - 1, d)));
  };
}

const echoEn = echoFormatter("en-GB");

export function weekdayNamer(locale: string): (weekday: number) => string {
  const fmt = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" });
  // 2026-10-04 is a Sunday: weekday 0.
  return (wd) => fmt.format(new Date(Date.UTC(2026, 9, 4 + wd)));
}
const weekdayEn = weekdayNamer("en-GB");
const weekdayShortEn = (wd: number) => weekdayEn(wd).slice(0, 3);

export const dateMessagesEn: DateMessages = {
  ...dateChromeMessagesEn,
  phrases: DATE_PHRASES_EN,
  echo: echoEn,
  echoRelative: (phrase, iso) => `${phrase} · ${echoEn(iso)}`,
  echoShort: (iso) =>
    `${weekdayShortEn(weekdayOf(iso))}, ${iso.split("-").reverse().join("/")}`,
  notUnderstoodShort: "Unclear. Try 15.3.",
  phraseTail: (example) => `Something's missing – e.g. ‘${example}’.`,
  farPast: (from) =>
    from
      ? `That's before ${dayEn(from)}. Is the year right?`
      : "That's over a year ago. Is the year right?",
  farFuture: (to) =>
    to
      ? `That's after ${dayEn(to)}. Is the year right?`
      : "That's over a year away. Is the year right?",
  farShort: "Is the year right?",
  inFuture: "That's in the future. Is that right?",
  inPast: "That's in the past. Is that right?",
  sideShort: "Is that right?",
  dayOnly: "Which month? Add it too.",
  yearNeeded: "With the year, please – e.g. 15.03.1989.",
  weekdayMismatch: (iso, stated) =>
    `${dayEn(iso).replace(/ \d{4}$/, "")} is a ${weekdayEn(weekdayOf(iso))}, not a ${weekdayEn(stated)}?`,
  yearNote: (year, thisYear) =>
    year === thisYear - 1 ? "last year" : year === thisYear + 1 ? "next year" : null,
  choosePrompt: "Did you mean",
  taken: (echo) => `Applied: ${echo}.`,
  dayChip: (iso) => `${weekdayShortEn(weekdayOf(iso))} ${dayEn(iso).replace(/ \d{4}$/, "")}`,
  pasteLabels: ["Invoice date", "Receipt date", "Service date", "Payment date", "Date"],
  refused: (r) => {
    switch (r.reason) {
      case "letters":
        return "Digits only here. The field adds the dots.";
      case "full":
        return "The date is already complete.";
      case "day":
        return Number(r.chars) === 0
          ? "There's no day 0 – start at 1."
          : `There's no day ${Number(r.chars)} – up to 31.`;
      case "month":
        return Number(r.chars) === 0
          ? "There's no month 0 – start at 1."
          : `There's no month ${Number(r.chars)} – up to 12.`;
      case "calendar":
        // `chars` is the typed day and month with its dot („31.02.“): one
        // full stop, not two.
        return `There's no ${r.chars.replace(/\.$/, "")}.`;
      case "yearLong":
        return r.chars.length === 1
          ? "The year has one digit too many."
          : `The year has ${r.chars.length} digits too many.`;
      case "yearShort":
        return "A year has four digits, e.g. 2026.";
      case "parts":
        return "One part too many – just day.month.year.";
      case "leap":
        return `${r.chars} has no 29 February.`;
      default:
        return `‘${r.chars}’ isn't part of a date.`;
    }
  },
  wall: (bound, iso, today) =>
    bound === "max"
      ? `Can't go further – ${iso === today ? "today" : dayEn(iso)} at the latest.`
      : `Can't go further back – ${iso === today ? "today" : dayEn(iso)} at the earliest.`,
  formatHint: "Words like ‘yesterday’ work too.",
  cutTail: (tail) => `Left out: “${tail}”.`,
  lettersKey: "Abc – type words",
};

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

/**
 * The calendar day of the device the code runs on, ISO: what these pure
 * functions fall back to when no `today` is passed. The components never rely
 * on it; they pass AuroraContext's `today()` (the reference app counts in
 * Europe/Berlin).
 */
export function localTodayIso(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Years either side of today in the `recent` plausibility window (the default). */
export const PLAUSIBLE_RECENT_YEARS = 1;
/** Years back from today in the `past` window: birth dates, start dates. */
export const PLAUSIBLE_PAST_YEARS = 120;
/** Years ahead of today in the `future` window: due dates, deadlines. */
export const PLAUSIBLE_FUTURE_YEARS = 10;

/** A named plausibility window, `false` for none, or an own `{ from, to }`. */
export type PlausibleOption =
  | "recent"
  | "past"
  | "future"
  | false
  | { from: string; to: string };

/** The window a `plausible` option means on `today`; `false` for no window. */
export function plausibleRange(
  option: PlausibleOption | undefined,
  today: string,
): { from: string; to: string } | false {
  if (option === false) return false;
  if (option === "past")
    return { from: addYears(today, -PLAUSIBLE_PAST_YEARS), to: today };
  if (option === "future")
    return { from: today, to: addYears(today, PLAUSIBLE_FUTURE_YEARS) };
  if (option === undefined || option === "recent")
    return {
      from: addYears(today, -PLAUSIBLE_RECENT_YEARS),
      to: addYears(today, PLAUSIBLE_RECENT_YEARS),
    };
  return option;
}

export interface SmartDateOptions {
  /** The day “today” is, ISO. Default: the device's calendar day (`localTodayIso`). */
  today?: string;
  /**
   * How many characters of an unreadable text the line has room to quote
   * (glyph-weighted). SmartDateField measures its line: 12 from 300 px, 8
   * below. Default 12, the signed-off cap.
   */
  quoteMax?: number;
  /** Which side of today a year-less date falls on. Default derived from min/max. */
  direction?: DateDirection;
  /**
   * The first day of the period this date ends, ISO. Without a year the date is the first such day on
   * or after it: after 05.06.2025 a `15.7.` is that summer's, never the next one's.
   */
  start?: string;
  /** The earliest date the field accepts, an ISO date. */
  min?: string;
  /** The latest date the field accepts, an ISO date. */
  max?: string;
  /** The caller's own wording for a date before `min`. */
  minError?: BoundMessage;
  /** The caller's own wording for a date after `max`. */
  maxError?: BoundMessage;
  /** Words and the phrase ghost. Default true. */
  phrases?: boolean;
  /**
   * The year is never inferred (a birth date: `15.3.` is not this year's
   * 15 March, it is a date still missing its year). A year-less day stays
   * `partial` and asks for the year on leave; no year ghost, no offer.
   * Default false.
   */
  yearRequired?: boolean;
  /**
   * The soft "stimmt das Jahr?" range: a named window, `false` for none, or
   * your own `{ from, to }`. Default `"recent"`, one year either side of
   * today, so an ordinary past date (a birth date) gets the "unusual" hint:
   * name `"past"` for such a field, `"future"` for a due date.
   */
  plausible?: PlausibleOption;
  /**
   * The years the field accepts at all, inclusive (rule c). Default
   * 1900–2100. A year outside is the field's own problem, never confirmed.
   */
  years?: readonly [from: number, to: number];
  /** The field's words (problems, hints, the phrase ghost). Default English. */
  messages?: DateMessages;
  /**
   * The order digits are typed and shown in: `dateOrderOf(locale)` of the
   * context's locale (en-US `03/15/2026`). Default day first with dots.
   */
  order?: DateDisplayOrder;
  /**
   * Whether a line text fits the line on one row. SmartDateField measures
   * its line; where the long echo does not fit, the short one stands in
   * (`echoShort`), so the echo never wraps past the line's reserve.
   */
  fitsLine?: (text: string) => boolean;
}

export interface DateLineText {
  key:
    | "dateEcho"
    | "dateFarPast"
    | "dateFarFuture"
    | "dateNotUnderstood"
    | "dateIncomplete"
    | "dateCalendar"
    | "dateMin"
    | "dateMax"
    | "dateDayOnly"
    | "datePhraseTail"
    | "dateWeekday"
    | "dateGroup"
    | "dateYear"
    | "dateYearNeeded";
  text: string;
  /** What the line says where `text` does not fit (half a phone column). */
  short?: string;
}

/** The first sentence of a two-sentence line („Das liegt in der Zukunft."), or nothing. */
function firstSentence(text: string): string | undefined {
  const m = /^(.+?[.?!])\s+\S/.exec(text);
  return m ? m[1] : undefined;
}

export interface DateReading {
  mode: DateTextMode;
  verdict: Verdict;
  /**
   * The understood day. Set for `valid` and `unusual`, and for an `invalid`
   * one that exists but lies outside min/max (so arrows can step it back in).
   */
  iso: string | null;
  /** What → or End would add, and the day that gives. */
  ghost: DateGhost | null;
  /** 0..1, or NaN while a phrase is not a day yet. */
  progress: number;
  /** `closed` once a four-digit year is typed: the check may bloom at once. */
  closure: "open" | "closed";
  /** A pause may reveal something here (drives the timing machine's pause timer). */
  atRest: boolean;
  /** `TT.MM.JJJJ` the field shows after leave, or null to leave the text standing. */
  settled: string | null;
  /** The confirmation line: the day as a sentence (also a preview while a ghost is open). */
  echo: DateLineText | null;
  /** What the line says when the timing machine shows a problem or a soft hint. */
  problem: DateLineText | null;
  /**
   * Only a day was typed (`15.`): the day the field would guess, offered as a
   * chip on leave instead of being taken (a pause is not a decision). `null`
   * when there is nothing worth offering.
   */
  offer: string | null;
  /**
   * A question with a few answers, each one tap: the endings of an ambiguous
   * word (`letzten m`), or the written date and the day the written weekday
   * means („Sa 03.10." / „Fr 02.10."). `value` is what taking it writes.
   */
  choices: { value: string; label: string }[] | null;
  /**
   * The next keystroke may still make it another day (`15.1`, `15.10.`,
   * `15.10.20`, `mo`): a field names no day for it while typing and its
   * progress stays below 1, so nothing completes before the pause or leave.
   */
  growing: boolean;
  /**
   * The year was the field's guess and is not this year („letztes Jahr"),
   * or null. The leave writes that year in, so the field keeps the words
   * with the settled text.
   */
  yearNote: string | null;
}

interface Resolved {
  today: string;
  direction: DateDirection;
  messages: DateMessages;
}

function resolve(options: SmartDateOptions): Resolved {
  const today = options.today ?? localTodayIso();
  return {
    today,
    direction:
      options.direction ?? defaultDirection(options.min, options.max, today),
    messages: options.messages ?? dateMessagesEn,
  };
}

/** A year the person left out, brought back to the first one that ends a period from `start`. */
function endsPeriod(r: DateTextRead, start: string | undefined): DateTextRead {
  if (!start || r.kind !== "date" || !r.yearInferred || r.dayOnly) return r;
  const [year, month, day] = isoParts(r.iso);
  let iso = r.iso;
  for (let y = year - 1; toIso(y, month, day) >= start; y--)
    if (dayExists(y, month, day)) iso = toIso(y, month, day);
  if (iso === r.iso) return r;
  return {
    ...r,
    iso,
    ghost:
      r.ghost?.kind === "year"
        ? { ...r.ghost, text: iso.slice(0, 4), iso }
        : r.ghost,
  };
}

function boundText(
  message: BoundMessage | undefined,
  iso: string,
): string | undefined {
  if (message === undefined) return undefined;
  return typeof message === "function" ? message(iso) : message;
}

/** Digits the person typed toward a full date (the mask's padding zeros count: the separator asked for them). */
function numericProgress(text: string, order?: DateDisplayOrder): number {
  const display = formatDateTyping(text.trim(), undefined, { order }).display;
  const digits = (display.match(/\d/g) ?? []).length;
  // Always against eight: the ring only ever fills while a date is
  // typed. The year the field could infer is carried by the ghost and the
  // bloom at rest, not pre-counted, so a year digit never pulls it back.
  return Math.min(1, digits / 8);
}

/**
 * Everything the field knows about `text` right now.
 *
 * Verdicts: `partial` while digits or a phrase can still
 * become a day (and while a day rests on an untaken ghost), `valid` for a real
 * day within bounds, `unusual` for one outside the plausible range (a soft
 * hint, never blocking), `invalid` for a day the calendar does not have or one
 * outside min/max, `malformed` for words the grammar cannot read.
 */
export function readDate(
  text: string,
  options: SmartDateOptions = {},
): DateReading {
  const { today, direction, messages } = resolve(options);
  const r = endsPeriod(
    readDateText(text, {
      today,
      direction,
      phrases: options.phrases === false ? false : messages.phrases,
      ...(options.order ? { order: options.order } : {}),
    }),
    options.start,
  );
  const trimmed = text.trim();
  const base = {
    mode: r.mode,
    iso: null,
    ghost: null,
    closure: "open" as const,
    atRest: false,
    settled: null,
    echo: null,
    problem: null,
    offer: null,
    choices: null,
    growing: false,
    yearNote: null,
  };
  const progress = r.mode === "numeric" ? numericProgress(text, options.order) : NaN;
  const notUnderstood: DateLineText = {
    key: "dateNotUnderstood",
    text: messages.notUnderstood({ text: trimmed, quoteMax: options.quoteMax }),
    // Half a phone column: the unquoted sentence still wraps.
    short: messages.notUnderstoodShort,
  };

  switch (r.kind) {
    case "empty":
      return { ...base, verdict: "empty", progress: 0 };
    case "unreadable":
      return {
        ...base,
        verdict: "malformed",
        progress,
        atRest: true,
        problem: notUnderstood,
        choices: r.suggestions
          ? r.suggestions.map((value) => ({ value, label: value }))
          : null,
      };
    case "calendar":
      return {
        ...base,
        verdict: "invalid",
        progress,
        atRest: true,
        // The group the person typed is named (`Den 32. gibt’s nicht`); a
        // date the calendar lacks keeps the ratified sentence with its year.
        problem:
          r.problem && r.problem.reason !== "calendar"
            ? { key: "dateGroup", text: messages.refused(r.problem) }
            : { key: "dateCalendar", text: messages.calendar(padDisplay(r.display)) },
        // `3/15/2026` (US order) reads 03.15.2026: the day the person meant
        // is offered as a question, never taken and never blamed on them.
        offer: r.offer ?? null,
      };
    case "partial":
      if (r.dayOnly) {
        return {
          ...base,
          verdict: "partial",
          progress,
          problem: { key: "dateDayOnly", text: messages.dayOnly },
        };
      }
      // No echo while a year is being typed over the inference: the field
      // must not name a day it will then refuse. The year it would take is
      // offered on leave or submit as a chip, never settled.
      return {
        ...base,
        verdict: "partial",
        progress,
        ghost: r.ghost,
        problem:
          r.mode === "numeric"
            ? { key: "dateIncomplete", text: messages.incomplete }
            : r.example
              ? { key: "datePhraseTail", text: messages.phraseTail(r.example) }
              : notUnderstood,
        offer: r.ghost?.kind === "year" ? r.ghost.iso : null,
        choices: r.alternatives
          ? r.alternatives.map((value) => ({ value, label: value }))
          : null,
      };
  }

  // Only a day: the month is a guess. Nothing blooms, nothing is echoed; on
  // leave the field offers the guess as a chip.
  if (r.dayOnly) {
    return {
      ...base,
      verdict: "partial",
      progress,
      problem: { key: "dateDayOnly", text: messages.dayOnly },
      offer: r.iso,
    };
  }

  // A field that never infers the year (a birth date): a year-less day is
  // still missing its year, not this year's day („01.01" became
  // 01.01.2026 in the Geburtsdatum and the gate said „Passt").
  if (options.yearRequired && r.yearInferred && !r.phrase) {
    return {
      ...base,
      verdict: "partial",
      progress,
      atRest: true,
      problem: { key: "dateYearNeeded", text: messages.yearNeeded },
    };
  }

  // A day, perhaps resting on a ghost.
  const plain = messages.echo(r.iso);
  const year = isoParts(r.iso)[0];
  const note = r.yearInferred
    ? messages.yearNote(year, isoParts(today)[0])
    : null;
  const long = r.phrase
    ? messages.echoRelative(r.phrase, r.iso)
    : note
      ? `${plain} – ${note}`
      : plain;
  const echo: DateLineText = {
    key: "dateEcho",
    text:
      !options.fitsLine || options.fitsLine(long)
        ? long
        : messages.echoShort(r.iso),
  };
  if (r.tentative) {
    return {
      ...base,
      verdict: "partial",
      progress,
      ghost: r.ghost,
      echo,
      problem: notUnderstood,
    };
  }
  // Rule c: a year outside the window is the field's own problem, never a
  // day it confirms (a carried digit once made 12.03.1202 and posted it).
  // A day the caller's own bound also refuses says the bound's sentence
  // instead: it names the reason (the Verein's founding day, say), where the
  // window only names the years; both refuse, so nothing is ever posted.
  const [fromYear, toYear] = options.years ?? DEFAULT_YEAR_WINDOW;
  const boundRefuses =
    (options.min !== undefined && r.iso < options.min) ||
    (options.max !== undefined && r.iso > options.max);
  if ((year < fromYear || year > toYear) && !boundRefuses) {
    return {
      ...base,
      verdict: "invalid",
      progress,
      atRest: true,
      problem: { key: "dateYear", text: messages.yearRange({ year, from: fromYear, to: toYear }) },
    };
  }
  const closure = r.closed ? ("closed" as const) : ("open" as const);
  const { min, max } = options;
  const growing = !!r.growing;
  const common = {
    ...base,
    ghost: r.ghost,
    closure,
    atRest: true,
    progress: Math.min(growing ? 0.9 : 1, r.mode === "phrase" ? 1 : progress),
    growing,
    yearNote: r.phrase ? null : note,
  };

  if (min && r.iso < min) {
    const text = boundText(options.minError, r.iso) ?? messages.min(min);
    return {
      ...common,
      verdict: "invalid",
      iso: r.iso,
      echo,
      problem: { key: "dateMin", text, short: firstSentence(text) },
    };
  }
  if (max && r.iso > max) {
    const text = boundText(options.maxError, r.iso) ?? messages.max({ max, today });
    return {
      ...common,
      verdict: "invalid",
      iso: r.iso,
      echo,
      problem: { key: "dateMax", text, short: firstSentence(text) },
    };
  }

  const settled = isoToDisplay(r.iso, options.order);
  // A written weekday that is not the date's: ask, and leave the text
  // standing so the question survives the leave. Never blocks.
  if (r.statedWeekday !== undefined && weekdayOf(r.iso) !== r.statedWeekday) {
    const meant = nearestWeekday(r.iso, r.statedWeekday);
    const inBounds = (iso: string) =>
      !(min && iso < min) && !(max && iso > max);
    return {
      ...common,
      verdict: "unusual",
      iso: r.iso,
      echo,
      choices: inBounds(meant)
        ? [
            { value: isoToDisplay(r.iso, options.order), label: messages.dayChip(r.iso) },
            { value: isoToDisplay(meant, options.order), label: messages.dayChip(meant) },
          ]
        : null,
      problem: {
        key: "dateWeekday",
        text: messages.weekdayMismatch(r.iso, r.statedWeekday),
      },
    };
  }
  // `recent` (also the default) keeps the one-year wording; every other window
  // names its bound in the sentence.
  const custom =
    options.plausible !== undefined && options.plausible !== "recent";
  const plausible = plausibleRange(options.plausible, today);
  // `future` starts today and `past` ends today: a day on the wrong side of
  // today is a wrong side, not a wrong year.
  const before =
    options.plausible === "future"
      ? { text: messages.inPast, short: messages.sideShort }
      : null;
  const after =
    options.plausible === "past"
      ? { text: messages.inFuture, short: messages.sideShort }
      : null;
  if (plausible && r.iso < plausible.from) {
    return {
      ...common,
      verdict: "unusual",
      iso: r.iso,
      settled,
      echo,
      problem: {
        key: "dateFarPast",
        text: before?.text ?? messages.farPast(custom ? plausible.from : null),
        short: before?.short ?? messages.farShort,
      },
    };
  }
  if (plausible && r.iso > plausible.to) {
    return {
      ...common,
      verdict: "unusual",
      iso: r.iso,
      settled,
      echo,
      problem: {
        key: "dateFarFuture",
        text: after?.text ?? messages.farFuture(custom ? plausible.to : null),
        short: after?.short ?? messages.farShort,
      },
    };
  }
  return { ...common, verdict: "valid", iso: r.iso, settled, echo };
}

/** `31.9.2026` → `31.09.2026`: a sentence quotes the date in its written form. */
function padDisplay(display: string): string {
  return display.replace(/(^|\.)(\d)(?=\.)/g, (_, dot: string, digit: string) => `${dot}0${digit}`);
}

/** The day nearest `iso` that falls on `weekday` (0 = Sunday), at most three days away. */
function nearestWeekday(iso: string, weekday: number): string {
  const shift = (((weekday - weekdayOf(iso)) % 7) + 7) % 7;
  return addDays(iso, shift <= 3 ? shift : shift - 7);
}

/** The text with its ghost taken (→ or End, or the completion chip). */
export function acceptDateGhost(text: string, reading: DateReading): string {
  return reading.ghost ? `${text}${reading.ghost.text}` : text;
}

/**
 * What the form posts for this text: the ISO date when the field understood
 * a day (valid or merely unusual), otherwise the text as typed, so the server
 * can name the same problem in the same words (`formdata`).
 */
export function datePayload(
  text: string,
  options: SmartDateOptions = {},
): string {
  const r = readDate(text, options);
  return (r.verdict === "valid" || r.verdict === "unusual") && r.iso
    ? r.iso
    : text.trim();
}

// ---------------------------------------------------------------------------
// Arrow keys
// ---------------------------------------------------------------------------

export interface DateStepKey {
  key: string;
  shiftKey?: boolean;
}

export interface DateStep {
  /** The new text, always `TT.MM.JJJJ`. */
  display: string;
  iso: string;
  /** The caret, kept in the group (day, month, year) it was in. */
  caret: number;
  /** The step ran into min or max and stopped there. */
  clamped: boolean;
}

/** The day, month and year groups of `TT.MM.JJJJ`: start and width. */
const GROUPS = [
  [0, 2],
  [3, 2],
  [6, 4],
] as const;

/**
 * One step of the arrow keys: `↑`/`↓` ± 1 day, with Shift ± 7, PageUp or
 * PageDown ± 1 month (clamped to the month's last day). Steps from the day
 * the field understood — an out-of-bounds one included, so `↓` walks a
 * "Spätestens heute." back into range — and never past min/max.
 *
 * From an EMPTY field the first press lands on today (clamped into range),
 * as a native date input does: the person sees a day before stepping from it.
 *
 * `null` when the key is not a step key, or the text is not a day yet (a
 * half-typed date is never overwritten by a keystroke meant for the caret).
 */
export function stepDate(
  text: string,
  caret: number,
  event: DateStepKey,
  options: SmartDateOptions = {},
): DateStep | null {
  const delta = stepOf(event);
  if (!delta) return null;
  const { today } = resolve(options);
  const reading = readDate(text, options);

  let target: string;
  if (reading.verdict === "empty") {
    target = today;
  } else if (reading.iso) {
    target =
      delta.unit === "month"
        ? addMonths(reading.iso, delta.n)
        : addDays(reading.iso, delta.n);
  } else {
    return null;
  }

  let iso = target;
  if (options.min && iso < options.min) iso = options.min;
  if (options.max && iso > options.max) iso = options.max;
  const display = isoToDisplay(iso, options.order);
  return {
    display,
    iso,
    caret: caretInGroup(text, caret, reading.mode, display[2] ?? "."),
    clamped: iso !== target,
  };
}

function stepOf(
  event: DateStepKey,
): { unit: "day" | "month"; n: number } | null {
  const days = event.shiftKey ? 7 : 1;
  switch (event.key) {
    case "ArrowUp":
      return { unit: "day", n: days };
    case "ArrowDown":
      return { unit: "day", n: -days };
    case "PageUp":
      return { unit: "month", n: 1 };
    case "PageDown":
      return { unit: "month", n: -1 };
    default:
      return null;
  }
}

/** Map a caret in the old text to the same group of `TT.MM.JJJJ`. A phrase caret goes to the end. */
function caretInGroup(
  text: string,
  caret: number,
  mode: DateTextMode,
  sep = ".",
): number {
  if (mode !== "numeric") return 10;
  const before = text.slice(0, caret);
  const group = Math.min(2, before.split(sep).length - 1);
  const groupStart = group === 0 ? 0 : before.lastIndexOf(sep) + 1;
  const [start, width] = GROUPS[group]!;
  return start + Math.min(width, Math.max(0, caret - groupStart));
}
