/**
 * Durations: whole minutes (or seconds) written as "7 hr, 30 min", "7:30" or
 * "7.5 hr", and the grammar a duration field reads ("7:30", "7,5", "730",
 * "7 h 30 min").
 *
 * `Intl.DurationFormat` writes the units form where the runtime has it; where
 * it does not, `Intl.NumberFormat` units joined by `Intl.ListFormat` write
 * the same text. Which form a screen shows is the caller's choice: every
 * function takes the style as a parameter.
 */
import { toAsciiDigits } from "./time.js";

/** Whole minutes; negative only where a component allows it. */
export type Minutes = number;

/**
 * `units`: "7 hr, 30 min"; `clock`: "7:30" (hours may pass 24);
 * `decimal`: hours with a decimal fraction, "7.5 hr".
 */
export type DurationStyle = "units" | "clock" | "decimal";

/**
 * The form a table column of durations uses when the app sets none: a
 * column of "7:30" lines up and reads like a ledger. A default only: a
 * caller with its own setting passes that style instead.
 */
export const DEFAULT_TABLE_DURATION_STYLE: DurationStyle = "clock";

export interface DurationFormatOptions {
  locale: string;
  /** Default `units`. */
  style?: DurationStyle;
  /** The width of the unit words (`units`, `decimal`); default `short`. */
  unitDisplay?: "narrow" | "short" | "long";
  /** Default: `second` for a value in seconds, else `minute` (seconds rounded away). */
  granularity?: "minute" | "second";
  /** `always` writes a plus sign before a positive duration. */
  signDisplay?: "auto" | "always";
}

export type DurationPart = {
  type: "integer" | "unit" | "literal" | "sign";
  value: string;
};

type DurationFormatLike = {
  formatToParts(d: Record<string, number>): Array<{
    type: string;
    value: string;
  }>;
};

type DurationFormatCtor = new (
  locale: string,
  o: Record<string, string>,
) => DurationFormatLike;

function durationFormatCtor(): DurationFormatCtor | undefined {
  return (Intl as unknown as { DurationFormat?: DurationFormatCtor })
    .DurationFormat;
}

const cache = new Map<string, unknown>();

function cached<T>(key: string, make: () => T): T {
  let v = cache.get(key) as T | undefined;
  if (v === undefined) {
    v = make();
    cache.set(key, v);
  }
  return v;
}

function numberParts(type: string): DurationPart["type"] {
  return type === "integer" ||
    type === "group" ||
    type === "decimal" ||
    type === "fraction"
    ? "integer"
    : type === "unit"
      ? "unit"
      : "literal";
}

/** Merge neighbouring parts of the same type ("1", ",", "5" → "1,5"). */
function merge(parts: DurationPart[]): DurationPart[] {
  const out: DurationPart[] = [];
  for (const p of parts) {
    const last = out[out.length - 1];
    if (last && last.type === p.type && p.type !== "unit")
      last.value += p.value;
    else out.push({ ...p });
  }
  return out;
}

function unitsParts(
  fields: Array<[unit: "hour" | "minute" | "second", n: number]>,
  locale: string,
  width: "narrow" | "short" | "long",
): DurationPart[] {
  const DF = durationFormatCtor();
  if (DF) {
    // A zero duration shows its one unit; DurationFormat hides zero units by default.
    const zero =
      fields.length === 1 && fields[0]![1] === 0 ? fields[0]![0] : "";
    const f = cached(
      `df|${locale}|${width}|${zero}`,
      () =>
        new DF(locale, {
          style: width,
          ...(zero ? { [`${zero}sDisplay`]: "always" } : {}),
        }),
    );
    const record: Record<string, number> = {};
    for (const [u, n] of fields) record[`${u}s`] = n;
    return f.formatToParts(record).map((p) => ({
      type: numberParts(p.type),
      value: p.value,
    }));
  }
  // No Intl.DurationFormat: each unit through NumberFormat, joined the way
  // DurationFormat joins them (a unit list of the same width).
  const list = cached(
    `lf|${locale}|${width}`,
    () => new Intl.ListFormat(locale, { type: "unit", style: width }),
  );
  const pieces = fields.map(([u, n]) =>
    cached(
      `nf|${locale}|${u}|${width}`,
      () =>
        new Intl.NumberFormat(locale, {
          style: "unit",
          unit: u,
          unitDisplay: width,
        }),
    )
      .formatToParts(n)
      .map((p) => ({ type: numberParts(p.type), value: p.value })),
  );
  const out: DurationPart[] = [];
  for (const p of list.formatToParts(pieces.map((_, i) => `\u0000${i}`)))
    if (p.type === "element") out.push(...pieces[Number(p.value.slice(1))]!);
    else out.push({ type: "literal", value: p.value });
  return out;
}

function signOf(locale: string, negative: boolean): string {
  return cached(`sign|${locale}|${negative}`, () => {
    const parts = new Intl.NumberFormat(locale, {
      signDisplay: "always",
    }).formatToParts(negative ? -1 : 1);
    return (
      parts.find((p) => p.type === "minusSign" || p.type === "plusSign")
        ?.value ?? (negative ? "-" : "+")
    );
  });
}

/**
 * A duration as parts: `integer` (the numbers), `unit`, `literal` and a
 * leading `sign`, so a display can set the units quieter than the numbers.
 */
export function formatDurationToParts(
  minutesOrSeconds: number,
  unit: "minute" | "second",
  o: DurationFormatOptions,
): DurationPart[] {
  const style = o.style ?? "units";
  const width = o.unitDisplay ?? "short";
  const granularity = o.granularity ?? unit;
  let seconds = unit === "minute" ? minutesOrSeconds * 60 : minutesOrSeconds;
  seconds =
    granularity === "minute"
      ? Math.round(seconds / 60) * 60
      : Math.round(seconds);
  const negative = seconds < 0;
  const abs = Math.abs(seconds);
  const h = Math.floor(abs / 3600);
  const m = Math.floor((abs % 3600) / 60);
  const s = abs % 60;

  let body: DurationPart[];
  if (style === "clock") {
    const nf = cached(
      `int|${o.locale}`,
      () => new Intl.NumberFormat(o.locale, { useGrouping: false }),
    );
    const nf2 = cached(
      `int2|${o.locale}`,
      () =>
        new Intl.NumberFormat(o.locale, {
          useGrouping: false,
          minimumIntegerDigits: 2,
        }),
    );
    body = [
      { type: "integer", value: nf.format(h) },
      { type: "literal", value: ":" },
      { type: "integer", value: nf2.format(m) },
    ];
    if (granularity === "second")
      body.push(
        { type: "literal", value: ":" },
        { type: "integer", value: nf2.format(s) },
      );
  } else if (style === "decimal") {
    const nf = cached(
      `dec|${o.locale}|${width}`,
      () =>
        new Intl.NumberFormat(o.locale, {
          style: "unit",
          unit: "hour",
          unitDisplay: width,
          maximumFractionDigits: 2,
        }),
    );
    body = merge(
      nf
        .formatToParts(abs / 3600)
        .map((p) => ({ type: numberParts(p.type), value: p.value })),
    );
  } else {
    const fields: Array<["hour" | "minute" | "second", number]> = [];
    if (h) fields.push(["hour", h]);
    if (m) fields.push(["minute", m]);
    if (s && granularity === "second") fields.push(["second", s]);
    if (fields.length === 0)
      fields.push([granularity === "second" ? "second" : "minute", 0]);
    body = merge(unitsParts(fields, o.locale, width));
  }
  if (negative)
    return [{ type: "sign", value: signOf(o.locale, true) }, ...body];
  if (o.signDisplay === "always" && abs > 0)
    return [{ type: "sign", value: signOf(o.locale, false) }, ...body];
  return body;
}

/**
 * A duration as text: `formatDuration(450, "minute", { locale: "en" })` is
 * "7 hr, 30 min"; `style: "clock"` "7:30"; `style: "decimal"` "7.5 hr".
 */
export function formatDuration(
  minutesOrSeconds: number,
  unit: "minute" | "second",
  o: DurationFormatOptions,
): string {
  return formatDurationToParts(minutesOrSeconds, unit, o)
    .map((p) => p.value)
    .join("");
}

// ---------------------------------------------------------------------------
// The grammar
// ---------------------------------------------------------------------------

/** Unit words the grammar reads beyond `h`, `hr`, `min` and `m` ("Std.", "Stunden", "時間"). */
export interface DurationWords {
  hour: string[];
  minute: string[];
}

export type DurationRead =
  | { kind: "empty" }
  | { kind: "partial"; ghost: string }
  | { kind: "duration"; minutes: Minutes; display: string }
  | {
      kind: "problem";
      reason: "unknown" | "min" | "max" | "step" | "negative";
      suggestions: Minutes[];
    };

export interface DurationTextOptions {
  locale: string;
  /** The style `display` is written in. */
  style: DurationStyle;
  min?: Minutes;
  max?: Minutes;
  step?: number;
  words: DurationWords;
}

const HOUR_WORDS = ["h", "hr", "hrs", "hour", "hours"];
const MINUTE_WORDS = ["m", "min", "mins", "minute", "minutes"];

function foldWord(w: string): string {
  return w.toLowerCase().replace(/\.$/, "");
}

function bad(
  reason: "unknown" | "min" | "max" | "step" | "negative",
  suggestions: Minutes[] = [],
): DurationRead {
  return { kind: "problem", reason, suggestions };
}

/**
 * Read whatever was typed into a duration field: `7:30`, `7.5` or `7,5`
 * (both separators in every locale), `7h30`, `7 h 30 min`, `7h`, `450m`,
 * `90 min`, `0:45`; bare digits, one or two are hours, three or four h:mm
 * when the last two are below 60 (`730` is 7 h 30 min). Hours may pass 24.
 * A leading minus only when `min` is below zero. No day unit: how long a
 * "day" of work is depends on the reader.
 */
export function readDurationText(
  text: string,
  o: DurationTextOptions,
): DurationRead {
  let t = toAsciiDigits(text).trim().toLowerCase();
  if (t === "") return { kind: "empty" };
  let sign = 1;
  if (t[0] === "-" || t[0] === "−") {
    if (o.min === undefined || o.min >= 0) return bad("negative");
    sign = -1;
    t = t.slice(1).trim();
    if (t === "") return { kind: "partial", ghost: "0" };
  }
  const hours = new Set([...HOUR_WORDS, ...o.words.hour].map(foldWord));
  const mins = new Set([...MINUTE_WORDS, ...o.words.minute].map(foldWord));
  const minutes = readMagnitude(t, hours, mins);
  if (minutes === "partial:") return { kind: "partial", ghost: "00" };
  if (minutes === "partial.") return { kind: "partial", ghost: "0" };
  if (minutes === null) return bad("unknown");
  const value = sign * minutes;
  if (o.step && o.step > 0 && value % o.step !== 0) {
    const lower = Math.floor(value / o.step) * o.step;
    return bad("step", [lower, lower + o.step]);
  }
  if (o.min !== undefined && value < o.min) return bad("min", [o.min]);
  if (o.max !== undefined && value > o.max) return bad("max", [o.max]);
  return {
    kind: "duration",
    minutes: value,
    display: formatDuration(value, "minute", {
      locale: o.locale,
      style: o.style,
    }),
  };
}

function readMagnitude(
  t: string,
  hours: Set<string>,
  mins: Set<string>,
): number | null | "partial:" | "partial." {
  let m: RegExpExecArray | null;
  if ((m = /^(\d+):(\d{2})$/.exec(t)))
    return Number(m[2]) < 60 ? Number(m[1]) * 60 + Number(m[2]) : null;
  if (/^\d+:\d?$/.test(t)) return "partial:";
  if (/^\d+[.,]$/.test(t)) return "partial.";
  if ((m = /^(\d*)[.,](\d+)$/.exec(t)) && m[0] !== ".")
    return Math.round(Number(`${m[1] || "0"}.${m[2]}`) * 60);
  if ((m = /^\d+$/.exec(t))) {
    const d = m[0];
    if (d.length <= 2) return Number(d) * 60;
    if (d.length <= 4) {
      const mm = Number(d.slice(-2));
      return mm < 60 ? Number(d.slice(0, -2)) * 60 + mm : null;
    }
    return null;
  }
  // Units: "7h30", "7 h 30 min", "7,5 h", "450m", "90 min".
  m = /^(\d+(?:[.,]\d+)?)\s*([\p{L}.]+)\s*(?:(\d+)\s*([\p{L}.]+)?)?$/u.exec(t);
  if (!m) return null;
  const first = Number(m[1]!.replace(",", "."));
  const u1 = foldWord(m[2]!);
  if (mins.has(u1) && !hours.has(u1))
    return m[3] === undefined && Number.isInteger(first) ? first : null;
  if (!hours.has(u1)) return null;
  if (m[3] === undefined) return Math.round(first * 60);
  if (!Number.isInteger(first)) return null;
  if (m[4] !== undefined && !mins.has(foldWord(m[4]))) return null;
  const rest = Number(m[3]);
  return rest < 60 ? first * 60 + rest : null;
}
