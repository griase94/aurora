/**
 * @vitest-environment node
 *
 * The mask must never turn a typo
 * or a US-order date into a DIFFERENT valid date, confirm it and post it.
 *
 * The rule, as a decision table (handoff-date.md "Round 5"):
 *  a. Typed separators are the truth: a group that cannot be (day 32,
 *     month 31, a fifth year digit, a part too many) is kept as typed and
 *     named; the swapped day is OFFERED for US order, never taken.
 *  b. A single digit forms its group (9 → 09., 15.3 → 15.03.) only where no
 *     two-digit group starts so; a digit carried into the year comes back the
 *     moment the person's separator or a fifth year digit shows it belonged
 *     to the month.
 *  c. A year outside the window (1900–2100 by default) is never confirmed.
 *  d. Typing and pasting the same characters give the same text.
 *  e. Nothing posts that the field did not show as a whole dd.mm.yyyy day.
 *
 * The table pins the reported cases; the properties below pin the CLASS over
 * thousands of generated inputs, so the next carry bug fails here too.
 */
import { describe, expect, it } from "vitest";
import { applyInsert } from "@aurora/svelte/smart-field";
import {
  createDateMask,
  datePayload,
  readDate,
  type SmartDateOptions,
} from "@aurora/svelte/date-field";
import { isoToDisplay, isValidIsoDate, TIME_TAIL } from "@aurora/svelte/date";
import { dateMessagesDe } from "@aurora/svelte/locales/de";

const TODAY = "2026-10-12";
// The pure functions take their pack as an argument: the app's German.
const OPTS: SmartDateOptions = {
  today: TODAY,
  max: TODAY,
  messages: dateMessagesDe,
};
const mask = createDateMask(OPTS);

/** Type key by key at the caret, as a person does. */
function typed(keys: string, from = ""): string {
  let state = { raw: from, caret: from.length };
  for (const key of keys)
    state = applyInsert(mask, state.raw, state.caret, state.caret, key, "type");
  return state.raw;
}
/** The same characters as one paste into an empty field. */
const pasted = (text: string) => applyInsert(mask, "", 0, 0, text, "paste").raw;

type Row = {
  keys: string;
  text: string;
  verdict: "valid" | "invalid" | "partial";
  /** The line's sentence, or the offered day (a chip) when there is one. */
  says?: string;
  offer?: string;
};

const TABLE: Row[] = [
  // US order: kept as typed, the swapped day offered, nothing posted.
  {
    keys: "12.31.2025",
    text: "12.31.2025",
    verdict: "invalid",
    offer: "2025-12-31",
  },
  {
    keys: "12312025",
    text: "12.31.2025",
    verdict: "invalid",
    offer: "2025-12-31",
  },
  {
    keys: "3/15/2026",
    text: "03.15.2026",
    verdict: "invalid",
    offer: "2026-03-15",
  },
  {
    keys: "1.13.2026",
    text: "01.13.2026",
    verdict: "invalid",
    offer: "2026-01-13",
  },
  {
    keys: "05202026",
    text: "05.20.2026",
    verdict: "invalid",
    offer: "2026-05-20",
  },
  // A day the calendar lacks: the person's text and the ratified sentence.
  {
    keys: "31.02.2026",
    text: "31.02.2026",
    verdict: "invalid",
    says: "Den 31.02.2026 gibt’s nicht.",
  },
  {
    keys: "31.9.2026",
    text: "31.09.2026",
    verdict: "invalid",
    says: "Den 31.09.2026 gibt’s nicht.",
  },
  {
    keys: "29.02.2027",
    text: "29.02.2027",
    verdict: "invalid",
    says: "Den 29.02.2027 gibt’s nicht.",
  },
  // Groups that cannot be: kept, named, never refused into a stuck prefix.
  {
    keys: "32",
    text: "32.",
    verdict: "invalid",
    says: "Den 32. gibt’s nicht – bis 31.",
  },
  {
    keys: "1513",
    text: "15.13.",
    verdict: "invalid",
    says: "Einen Monat 13 gibt’s nicht – bis 12.",
  },
  {
    keys: "3002",
    text: "30.02.",
    verdict: "invalid",
    says: "Den 30.02. gibt’s nicht.",
  },
  {
    keys: "3113",
    text: "31.13.",
    verdict: "invalid",
    says: "Einen Monat 13 gibt’s nicht – bis 12.",
  },
  // One digit too many, a part too many: never the first four, never 0202.
  {
    keys: "02.10.20026",
    text: "02.10.20026",
    verdict: "invalid",
    says: "Das Jahr hat eine Ziffer zu viel.",
  },
  {
    keys: "121.0.2026",
    text: "12.01.0.2026",
    verdict: "invalid",
    says: "Ein Teil zu viel – nur Tag.Monat.Jahr.",
  },
  {
    keys: "12.100.2026",
    text: "12.10.0.2026",
    verdict: "invalid",
    says: "Ein Teil zu viel – nur Tag.Monat.Jahr.",
  },
  // Half typed: partial, nothing posted.
  {
    keys: "1.1.1",
    text: "01.01.1",
    verdict: "partial",
    says: "Tag.Monat.Jahr, z. B. 15.09.2026.",
  },
  // The digits-only phone path still forms the structure itself.
  { keys: "9102026", text: "09.10.2026", verdict: "valid" },
  { keys: "4102026", text: "04.10.2026", verdict: "valid" },
  { keys: "12102026", text: "12.10.2026", verdict: "valid" },
  { keys: "1532026", text: "15.03.2026", verdict: "valid" },
  { keys: "15.3.2026", text: "15.03.2026", verdict: "valid" },
  { keys: "1,5,2026", text: "01.05.2026", verdict: "valid" },
];

describe("the round-5 decision table, typed key by key and pasted", () => {
  it.each(TABLE)(
    "$keys → $text ($verdict)",
    ({ keys, text, verdict, says, offer }) => {
      const t = typed(keys);
      expect(t).toBe(text);
      expect(pasted(keys)).toBe(text); // rule d
      const r = readDate(t, OPTS);
      expect(r.verdict).toBe(verdict);
      if (says) expect(r.problem?.text).toBe(says);
      expect(r.offer).toBe(offer ?? null);
      // Rule e: only a valid day posts an ISO date, and it is the shown one.
      const posted = datePayload(t, OPTS);
      if (verdict === "valid") expect(isoToDisplay(posted)).toBe(r.settled);
      else expect(posted).toBe(t);
    },
  );

  it("15.3, a pause, then 2026 stays the March the pause showed", () => {
    const first = typed("15.3");
    expect(first).toBe("15.03.");
    expect(readDate(first, OPTS).echo?.text).toBe("Sonntag, 15. März 2026");
    // A pause changes no text (the mask is pure): the year follows the month.
    expect(typed("2026", first)).toBe("15.03.2026");
  });

  it("a carried digit never confirms a year outside the window on its way (rule c)", () => {
    // `12.3` + `1202` is 12.03.1202 for one keystroke: invalid, not unusual.
    expect(readDate(typed("12.31202"), OPTS)).toMatchObject({
      verdict: "invalid",
      problem: { text: "Das Jahr 1202 geht hier nicht – 1900 bis 2100." },
    });
    expect(readDate("12.03.2101", OPTS).verdict).toBe("invalid");
    expect(
      readDate("12.03.2101", { ...OPTS, max: undefined, years: [1900, 2200] })
        .verdict,
    ).toBe("unusual");
  });
});

// ---------------------------------------------------------------------------
// The class, over generated inputs
// ---------------------------------------------------------------------------

/** Deterministic: a failing case reproduces with the same seed. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}
function generate(
  n: number,
  alphabet: string,
  maxLen: number,
  seed: number,
): string[] {
  const r = rng(seed);
  const out = new Set<string>();
  while (out.size < n) {
    const len = 1 + Math.floor(r() * maxLen);
    let s = "";
    for (let i = 0; i < len; i++)
      s += alphabet[Math.floor(r() * alphabet.length)];
    out.add(s);
  }
  return [...out];
}
const DIGITS_AND_SEPARATORS = generate(
  4000,
  "0123456789012345678901..//,- ",
  12,
  0x5eed,
);
const DIGITS_ONLY = generate(2000, "0123456789", 9, 0xd161);

/**
 * The digit strings a person may type for the day `dd.mm.yyyy`: each group
 * with or without its padding zero, the year in full, as two digits or left
 * for the field to infer, and year first (ISO order).
 */
function spellings(display: string): Set<string> {
  const [dd, mm, yyyy] = display.split(".") as [string, string, string];
  const unpad = (g: string) => (g[0] === "0" ? [g, g[1]!] : [g]);
  const years = [yyyy, yyyy.slice(2), ""];
  const out = new Set<string>();
  for (const d of unpad(dd))
    for (const m of unpad(mm))
      for (const y of years) {
        out.add(`${d}${m}${y}`);
        if (y) out.add(`${y}${m}${d}`);
      }
  return out;
}

describe("the class (generated inputs)", () => {
  it("rule d: every string typed key by key gives what the same paste gives", () => {
    const differ: string[] = [];
    for (const text of DIGITS_AND_SEPARATORS) {
      // A paste alone cuts a trailing time (`15.09.2026 10.30`), so such
      // strings are a paste-only normalisation, not a disagreement.
      if (TIME_TAIL.test(text) || text.trim() !== text) continue;
      if (typed(text) !== pasted(text))
        differ.push(`${text} → ${typed(text)} / ${pasted(text)}`);
    }
    expect(differ).toEqual([]);
  });

  it("rule e: a confirmed day is the typed digits in their order, plus only padding and a year", () => {
    const invented: string[] = [];
    for (const text of [...DIGITS_AND_SEPARATORS, ...DIGITS_ONLY]) {
      const raw = typed(text);
      const r = readDate(raw, OPTS);
      if (r.verdict !== "valid" && r.verdict !== "unusual") continue;
      const digits = text.replace(/\D/g, "");
      if (!spellings(isoToDisplay(r.iso!)).has(digits))
        invented.push(`${text} → ${r.iso}`);
    }
    expect(invented).toEqual([]);
  });

  it("rule a: with all three groups typed and separated, the day is exactly the typed one or none", () => {
    const wrong: string[] = [];
    for (const text of DIGITS_AND_SEPARATORS) {
      const g = /^(\d{1,2})[.,/ -](\d{1,2})[.,/ -](\d{4})$/.exec(text);
      if (!g) continue;
      const literal = `${g[3]}-${g[2]!.padStart(2, "0")}-${g[1]!.padStart(2, "0")}`;
      const year = Number(g[3]);
      const real = isValidIsoDate(literal) && year >= 1900 && year <= 2100;
      const r = readDate(typed(text), { today: TODAY, plausible: false });
      const confirmed = r.verdict === "valid" || r.verdict === "unusual";
      if (confirmed !== real || (confirmed && r.iso !== literal))
        wrong.push(`${text} → ${r.verdict} ${r.iso ?? ""}`);
    }
    expect(wrong).toEqual([]);
  });

  it("rule c: no confirmed day has a year outside the window", () => {
    for (const text of [...DIGITS_AND_SEPARATORS, ...DIGITS_ONLY]) {
      const r = readDate(typed(text), OPTS);
      if (r.verdict === "valid" || r.verdict === "unusual") {
        const year = Number(r.iso!.slice(0, 4));
        expect(year >= 1900 && year <= 2100, text).toBe(true);
      }
    }
  });
});
