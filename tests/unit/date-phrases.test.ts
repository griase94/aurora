/**
 * The words become a day.
 *
 * Every "today" is fixed. The weekday fixtures are chosen so each rule meets
 * its edge: a Wednesday (mid-week), a Monday (the weekday itself), a Sunday
 * (week end), the 31st (month arithmetic clamps), the 1st (month and year
 * boundaries) and 29 Feb 2028.
 */
import { describe, it, expect } from "vitest";
import {
  DATE_PHRASES_EN,
  capitalizeMonths as capitalizeMonthsIn,
  foldPhrase,
  parseDateText as parseDateTextIn,
  readDateText as readDateTextIn,
  readPhrase as readPhraseIn,
  addDays,
  type DateDirection,
} from "@aurora/svelte/date";
import {
  DATE_PHRASES_DE,
  dateEngineMessagesDe,
} from "@aurora/svelte/locales/de";

// These tests read German unless they pass a pack: the engine's default is
// English, the reference app passes the German pack.
const readDateText: typeof readDateTextIn = (text, options) =>
  readDateTextIn(text, { phrases: DATE_PHRASES_DE, ...options });
const parseDateText: typeof parseDateTextIn = (text, options) =>
  parseDateTextIn(text, {
    phrases: DATE_PHRASES_DE,
    messages: dateEngineMessagesDe,
    ...options,
  });
const readPhrase: typeof readPhraseIn = (text, options) =>
  readPhraseIn(text, { pack: DATE_PHRASES_DE, ...options });
const capitalizeMonths: typeof capitalizeMonthsIn = (text, pack) =>
  capitalizeMonthsIn(text, pack ?? DATE_PHRASES_DE);

const WEDNESDAY = "2026-09-30";
const MONDAY = "2026-09-28";
const SUNDAY = "2026-09-27";
const THE_31ST = "2026-03-31";
const THE_1ST = "2026-01-01";
const LEAP_DAY = "2028-02-29";

/** The day a text means, or a label for what it is instead. */
function day(
  text: string,
  today: string,
  direction: DateDirection = "past",
  en = false,
): string {
  const r = readDateText(text, {
    today,
    direction,
    ...(en ? { phrases: DATE_PHRASES_EN } : {}),
  });
  if (r.kind === "date") return r.tentative ? `~${r.iso}` : r.iso;
  return r.kind;
}

function ghost(
  text: string,
  today = WEDNESDAY,
  direction: DateDirection = "past",
): string {
  const r = readDateText(text, { today, direction });
  return r.kind === "date" || r.kind === "partial" ? (r.ghost?.text ?? "") : "";
}

describe("foldPhrase", () => {
  it("writes umlauts out and lower-cases, so both spellings meet", () => {
    expect(foldPhrase("Übermorgen")).toBe("uebermorgen");
    expect(foldPhrase("MÄRZ")).toBe("maerz");
    expect(foldPhrase("nächsten")).toBe(foldPhrase("naechsten"));
    expect(foldPhrase("Straße")).toBe("strasse");
  });

  it("composes a decomposed umlaut first (macOS input)", () => {
    expect(foldPhrase("Ma\u0308rz")).toBe("maerz");
  });
});

describe("relative words — today ± n", () => {
  it.each([
    ["heute", "2026-09-30"],
    ["gestern", "2026-09-29"],
    ["vorgestern", "2026-09-28"],
    ["morgen", "2026-10-01"],
    ["übermorgen", "2026-10-02"],
    ["uebermorgen", "2026-10-02"],
    ["Gestern", "2026-09-29"],
    ["  heute  ", "2026-09-30"],
  ])("%s on a Wednesday", (text, iso) => {
    expect(day(text, WEDNESDAY)).toBe(iso);
  });

  it("crosses the year on the 1st", () => {
    expect(day("gestern", THE_1ST)).toBe("2025-12-31");
    expect(day("vorgestern", THE_1ST)).toBe("2025-12-30");
  });

  it("ignores the direction — a relative word says its own side", () => {
    expect(day("gestern", WEDNESDAY, "future")).toBe("2026-09-29");
    expect(day("morgen", WEDNESDAY, "past")).toBe("2026-10-01");
  });
});

describe("a bare weekday — the most recent in the field's direction, today counting", () => {
  it.each([
    ["mo", "2026-09-28"],
    ["montag", "2026-09-28"],
    ["di", "2026-09-29"],
    ["mi", "2026-09-30"], // today counts
    ["do", "2026-09-24"],
    ["fr", "2026-09-25"],
    ["sa", "2026-09-26"],
    ["so", "2026-09-27"],
    ["Freitag", "2026-09-25"],
    ["Fr.", "2026-09-25"],
  ])("%s on a Wednesday, looking back", (text, iso) => {
    expect(day(text, WEDNESDAY, "past")).toBe(iso);
  });

  it("looks forward in a Frist field", () => {
    expect(day("mo", WEDNESDAY, "future")).toBe("2026-10-05");
    expect(day("mi", WEDNESDAY, "future")).toBe("2026-09-30");
    expect(day("fr", WEDNESDAY, "future")).toBe("2026-10-02");
  });

  it("takes the nearer one in a nearest field", () => {
    expect(day("mo", WEDNESDAY, "nearest")).toBe("2026-09-28");
    expect(day("fr", WEDNESDAY, "nearest")).toBe("2026-10-02");
  });

  it("on the weekday itself, it is today", () => {
    expect(day("mo", MONDAY, "past")).toBe(MONDAY);
    expect(day("so", SUNDAY, "past")).toBe(SUNDAY);
  });
});

describe("letzten / nächsten + weekday — strictly before / after today", () => {
  it.each([
    ["letzten mo", WEDNESDAY, "2026-09-28"],
    ["letzten Montag", MONDAY, "2026-09-21"],
    ["letzter montag", MONDAY, "2026-09-21"],
    ["vergangenen Montag", MONDAY, "2026-09-21"],
    ["letzten fr", WEDNESDAY, "2026-09-25"],
    ["letzten so", SUNDAY, "2026-09-20"],
    ["letzten mi", WEDNESDAY, "2026-09-23"],
    ["nächsten mo", WEDNESDAY, "2026-10-05"],
    ["nächsten Montag", MONDAY, "2026-10-05"],
    ["naechsten montag", MONDAY, "2026-10-05"],
    ["kommenden Montag", MONDAY, "2026-10-05"],
    ["nächsten so", SUNDAY, "2026-10-04"],
  ])("%s (today %s)", (text, today, iso) => {
    expect(day(text, today)).toBe(iso);
  });

  it("does not depend on the field's direction", () => {
    expect(day("letzten mo", WEDNESDAY, "future")).toBe("2026-09-28");
    expect(day("nächsten mo", WEDNESDAY, "past")).toBe("2026-10-05");
  });
});

describe("vor / in + count + unit", () => {
  it.each([
    ["vor 3 Tagen", WEDNESDAY, "2026-09-27"],
    ["vor 1 Tag", WEDNESDAY, "2026-09-29"],
    ["vor 2 Wochen", WEDNESDAY, "2026-09-16"],
    ["vor 1 Woche", WEDNESDAY, "2026-09-23"],
    ["vor einer Woche", WEDNESDAY, "2026-09-23"],
    ["vor einem Monat", WEDNESDAY, "2026-08-30"],
    ["vor zwei Monaten", WEDNESDAY, "2026-07-30"],
    ["vor zwölf Tagen", WEDNESDAY, "2026-09-18"],
    ["vor 0 Tagen", WEDNESDAY, WEDNESDAY],
    ["in 3 Tagen", WEDNESDAY, "2026-10-03"],
    ["in 2 Wochen", WEDNESDAY, "2026-10-14"],
    ["in einem Monat", WEDNESDAY, "2026-10-30"],
    ["vor 3 tagen", THE_1ST, "2025-12-29"],
  ])("%s (today %s)", (text, today, iso) => {
    expect(day(text, today)).toBe(iso);
  });

  it("clamps a month back from the 31st to the end of February", () => {
    expect(day("vor einem Monat", THE_31ST)).toBe("2026-02-28");
    expect(day("vor einem Monat", "2028-03-31")).toBe("2028-02-29");
    expect(day("in einem Monat", LEAP_DAY)).toBe("2028-03-29");
    expect(day("vor 12 Monaten", LEAP_DAY)).toBe("2027-02-28");
  });

  it("reads every number word from ein to zwölf", () => {
    const words = [
      "eins",
      "zwei",
      "drei",
      "vier",
      "fünf",
      "sechs",
      "sieben",
      "acht",
      "neun",
      "zehn",
      "elf",
      "zwölf",
    ];
    words.forEach((word, i) => {
      expect(day(`vor ${word} Tagen`, WEDNESDAY)).toBe(
        addDays(WEDNESDAY, -(i + 1)),
      );
    });
    expect(day("vor fuenf Tagen", WEDNESDAY)).toBe("2026-09-25");
  });
});

describe("day + month (+ year)", () => {
  it.each([
    ["15. März", "2026-03-15"],
    ["15. märz", "2026-03-15"],
    ["15 mär", "2026-03-15"],
    ["15.märz", "2026-03-15"],
    ["15. Maerz", "2026-03-15"],
    ["15. mrz", "2026-03-15"],
    ["15. März 2025", "2025-03-15"],
    ["15. März 25", "2025-03-15"],
    ["März 15", "2026-03-15"],
    ["märz 15.", "2026-03-15"],
    ["März 15 2024", "2024-03-15"],
    ["3. Okt", "2025-10-03"],
    ["1. Sept.", "2026-09-01"],
    ["24. Dezember", "2025-12-24"],
  ])("%s, looking back from a Wednesday in September", (text, iso) => {
    expect(day(text, WEDNESDAY)).toBe(iso);
  });

  it("infers the year by direction", () => {
    expect(day("15. Oktober", WEDNESDAY, "past")).toBe("2025-10-15");
    expect(day("15. Oktober", WEDNESDAY, "future")).toBe("2026-10-15");
    expect(day("15. März", WEDNESDAY, "future")).toBe("2027-03-15");
    expect(day("15. Oktober", WEDNESDAY, "nearest")).toBe("2026-10-15");
  });

  it("on 1 January, 31. Dezember is yesterday", () => {
    expect(day("31. Dezember", THE_1ST, "past")).toBe("2025-12-31");
    expect(day("31. Dezember", THE_1ST, "future")).toBe("2026-12-31");
  });

  it("29. Februar out of a leap year's reach names the year, and a day no year has", () => {
    expect(
      readDateText("29. Februar", { today: WEDNESDAY, direction: "past" }),
    ).toMatchObject({
      kind: "calendar",
      display: "29.02.2026",
    });
    expect(day("29. Februar", LEAP_DAY, "past")).toBe(LEAP_DAY);
    expect(readDateText("31. Februar", { today: WEDNESDAY })).toEqual({
      kind: "calendar",
      mode: "phrase",
      display: "31.02.",
    });
    expect(
      readDateText("30. Februar 2028", { today: WEDNESDAY }),
    ).toMatchObject({
      kind: "calendar",
      display: "30.02.2028",
    });
  });

  it("a four-digit year closes the date; an inferred one leaves it open", () => {
    expect(readDateText("15. März 2025", { today: WEDNESDAY })).toMatchObject({
      closed: true,
      yearInferred: false,
    });
    expect(readDateText("15. März", { today: WEDNESDAY })).toMatchObject({
      closed: false,
      yearInferred: true,
    });
  });
});

describe("matching order (pinned)", () => {
  // `~` marks a day that rests on the ghost of the last word.
  it.each([
    ["mo", "2026-09-28", ""], // exact token beats the prefix of „morgen"
    ["mor", "~2026-10-01", "gen"],
    ["mä", "partial", "rz"], // März, unique — a month alone is not a day yet
    ["mai", "partial", ""], // exact
    ["ma", "partial", ""], // Mai vs maerz: nothing
    ["mi", "2026-09-30", ""], // exact token
    ["mit", "~2026-09-30", "twoch"],
    ["do", "2026-09-24", ""],
    ["so", "2026-09-27", ""],
    ["ü", "~2026-10-02", "bermorgen"], // ü is the two letters ue
    ["üb", "~2026-10-02", "ermorgen"],
  ])("%s → %s, ghost „%s“", (text, meaning, rest) => {
    expect(day(text, WEDNESDAY)).toBe(meaning);
    expect(ghost(text)).toBe(rest);
  });

  it("an exact word beats a longer word it begins (`vor` is not `vorgestern`)", () => {
    expect(day("vor", WEDNESDAY)).toBe("partial");
    expect(ghost("vor")).toBe("");
    expect(day("vorg", WEDNESDAY)).toBe("~2026-09-28");
    expect(ghost("vorg")).toBe("estern");
  });

  it("an ambiguous prefix yields no ghost and no day", () => {
    for (const text of ["ju", "vo", "m", "d", "s", "15. ju"]) {
      expect(ghost(text)).toBe("");
      expect(day(text, WEDNESDAY)).toBe("partial");
    }
  });

  it("a single letter is never enough, even when only one word fits", () => {
    expect(ghost("h")).toBe("");
    expect(ghost("he")).toBe("ute");
    expect(ghost("vor 3 t")).toBe("");
    expect(ghost("vor 3 ta")).toBe("gen");
  });

  it("the ae/oe/ue spellings complete in the spelling being typed", () => {
    expect(ghost("mae")).toBe("rz");
    expect(ghost("nä")).toBe("chsten");
    expect(ghost("na")).toBe("echsten");
    expect(ghost("ue")).toBe("bermorgen");
    expect(day("uebermorgen", WEDNESDAY)).toBe("2026-10-02");
  });

  it("a ghost keeps the typed case when the word is shouted", () => {
    expect(ghost("GES")).toBe("TERN");
    expect(ghost("Ges")).toBe("tern");
  });
});

describe("the phrase finishes itself", () => {
  it.each([
    ["ges", "tern"],
    ["letzt", "en"],
    ["letzten mon", "tag"],
    ["verg", "angenen"],
    ["komm", "enden"],
    ["vor ei", "nem"],
    ["vor 3 wo", "chen"],
    ["vor 1 wo", "che"],
    ["vor einem mo", "nat"],
    ["in 2 ta", "gen"],
    ["15. mä", "rz"],
    ["15. septe", "mber"],
  ])("%s → %s", (text, rest) => {
    expect(ghost(text)).toBe(rest);
  });

  it("a word already followed by a space is taken as meant", () => {
    expect(day("ges ", WEDNESDAY)).toBe("2026-09-29");
    expect(day("letzt fr", WEDNESDAY)).toBe("2026-09-25");
  });

  it("the tentative reading carries the finished phrase for the echo", () => {
    expect(readDateText("ges", { today: WEDNESDAY })).toMatchObject({
      kind: "date",
      tentative: true,
      phrase: "gestern",
      ghost: { text: "tern", kind: "phrase", iso: "2026-09-29" },
    });
  });
});

describe("the year arrives on its own", () => {
  it("after a whole day and month word, as a year ghost", () => {
    expect(
      readDateText("15. März", { today: WEDNESDAY, direction: "past" }),
    ).toMatchObject({
      ghost: { text: " 2026", kind: "year", iso: "2026-03-15" },
    });
    expect(ghost("15. März ")).toBe("2026");
    expect(ghost("15. Oktober", WEDNESDAY, "future")).toBe(" 2026");
    expect(ghost("15. Oktober", WEDNESDAY, "past")).toBe(" 2025");
  });

  it("finishing a year that begins it", () => {
    expect(ghost("15. März 2")).toBe("026");
    expect(ghost("15. März 20")).toBe("26");
    expect(ghost("15. März 202")).toBe("6");
    expect(ghost("15. März 19")).toBe("");
    expect(day("15. März 202", WEDNESDAY)).toBe("partial");
  });
});

describe("partial and unreadable", () => {
  it.each([
    "letzten",
    "letzten ",
    "vor",
    "vor 3",
    "vor 3 ",
    "in",
    "nächsten",
    "15. m",
    "März",
    "15 März 2",
  ])("%s is still on its way", (text) => {
    expect(day(text, WEDNESDAY)).toBe("partial");
  });

  it.each([
    "bald",
    "xyz",
    "gestern x",
    "letzten gestern",
    "vor 3 jahren",
    "15.09.2026x",
    "heute!",
    "vor 1000 tagen",
    "15. März 20266",
  ])("%s cannot be read", (text) => {
    expect(day(text, WEDNESDAY)).toBe("unreadable");
  });

  it("the direct reader reports a phrase prefix without a ghost", () => {
    expect(
      readPhrase("letzten ", { today: WEDNESDAY, direction: "past" }),
    ).toEqual({
      kind: "partial",
      ghost: "",
      ghostKind: "phrase",
      ghostIso: null,
    });
  });

  it("with phrases off, any word is unreadable", () => {
    expect(
      readDateText("gestern", { today: WEDNESDAY, phrases: false }),
    ).toEqual({
      kind: "unreadable",
      mode: "phrase",
    });
  });
});

describe("numeric mode with the year left out", () => {
  it.each([
    ["15.3.", "2026-03-15"],
    ["15.03.", "2026-03-15"],
    ["15.3", "2026-03-15"],
    ["1503", "2026-03-15"],
    ["15,3,", "2026-03-15"],
    ["15.10.", "2025-10-15"],
    ["15.3.26", "2026-03-15"],
    ["15.03.2026", "2026-03-15"],
    ["2026-03-15", "2026-03-15"],
  ])("%s, looking back from a Wednesday in September", (text, iso) => {
    expect(day(text, WEDNESDAY, "past")).toBe(iso);
  });

  it("follows the direction for a year-less date", () => {
    expect(day("15.3.", WEDNESDAY, "future")).toBe("2027-03-15");
    expect(day("15.10.", WEDNESDAY, "future")).toBe("2026-10-15");
    expect(day("31.12.", THE_1ST, "past")).toBe("2025-12-31");
    expect(day("1.1.", "2026-12-31", "future")).toBe("2027-01-01");
    expect(day("1.1.", "2026-12-31", "past")).toBe("2026-01-01");
  });

  it("reads a bare day (`15.`) in the current or neighbouring month", () => {
    expect(day("15.", WEDNESDAY, "past")).toBe("2026-09-15");
    expect(day("1.", WEDNESDAY, "past")).toBe("2026-09-01");
    expect(day("31.", WEDNESDAY, "past")).toBe("2026-08-31");
    expect(day("15.", WEDNESDAY, "future")).toBe("2026-10-15");
    expect(day("31.", THE_31ST, "past")).toBe(THE_31ST);
  });

  it("offers the inferred year as a structural ghost after the dots", () => {
    expect(
      readDateText("15.03.", { today: WEDNESDAY, direction: "past" }),
    ).toMatchObject({
      kind: "date",
      iso: "2026-03-15",
      yearInferred: true,
      closed: false,
      ghost: { text: "2026", kind: "year", iso: "2026-03-15" },
    });
    expect(ghost("15.03.2")).toBe("026");
    expect(ghost("15.03.20")).toBe("26");
    expect(ghost("15.03.202")).toBe("6");
    expect(ghost("15.03.2026")).toBe("");
    expect(ghost("15.1")).toBe(""); // no ghost before the month stands
  });

  it("keeps the ratified two-digit reading while the ghost offers the inferred year", () => {
    // `15.03.20` is 2020 (02.09.2026 ruling); the ghost says 2026 would follow.
    expect(
      readDateText("15.03.20", { today: WEDNESDAY, direction: "past" }),
    ).toMatchObject({
      kind: "date",
      iso: "2020-03-15",
      ghost: { text: "26", kind: "year", iso: "2026-03-15" },
    });
  });

  it("calls a one- or three-digit year partial", () => {
    expect(day("15.03.2", WEDNESDAY)).toBe("partial");
    expect(day("15.03.202", WEDNESDAY)).toBe("partial");
  });

  it("calls a half-typed day or month partial, not wrong", () => {
    expect(day("1", WEDNESDAY)).toBe("partial");
    expect(day("15.0", WEDNESDAY)).toBe("partial");
    expect(day("31.1", WEDNESDAY)).toBe("2026-01-31"); // January — or 31.12. on its way
    expect(day("31.0", WEDNESDAY)).toBe("partial");
  });

  it("names a day the calendar does not have, with or without a year", () => {
    expect(readDateText("31.02.", { today: WEDNESDAY })).toMatchObject({
      kind: "calendar",
      mode: "numeric",
      display: "31.02.",
      problem: { reason: "calendar", chars: "31.02." },
    });
    expect(readDateText("31.02.2026", { today: WEDNESDAY })).toMatchObject({
      kind: "calendar",
      mode: "numeric",
      display: "31.02.2026",
    });
    expect(readDateText("15.13.", { today: WEDNESDAY })).toMatchObject({
      kind: "calendar",
      display: "15.13.",
    });
    expect(readDateText("32.", { today: WEDNESDAY })).toMatchObject({
      kind: "calendar",
      display: "32.",
    });
    expect(readDateText("31.2", { today: WEDNESDAY })).toMatchObject({
      kind: "calendar",
    });
    expect(readDateText("31.02.2", { today: WEDNESDAY })).toMatchObject({
      kind: "calendar",
    });
  });

  it("29.02. never walks years for a leap year: it names the year it does not exist in", () => {
    expect(
      readDateText("29.02.", { today: WEDNESDAY, direction: "past" }),
    ).toMatchObject({
      kind: "calendar",
      display: "29.02.2026",
    });
    expect(
      readDateText("29.02.", { today: WEDNESDAY, direction: "future" }),
    ).toMatchObject({
      kind: "calendar",
      display: "29.02.2027",
    });
    expect(ghost("29.02.")).toBe("");
    expect(day("29.02.", "2027-10-06", "future")).toBe("2028-02-29");
  });
});

describe("English basics", () => {
  const en = (text: string, direction: DateDirection = "past") =>
    day(text, WEDNESDAY, direction, true);
  it.each([
    ["today", "2026-09-30"],
    ["yesterday", "2026-09-29"],
    ["tomorrow", "2026-10-01"],
    ["mon", "2026-09-28"],
    ["Friday", "2026-09-25"],
    ["last fri", "2026-09-25"],
    ["last wed", "2026-09-23"],
    ["next mon", "2026-10-05"],
    ["3 days ago", "2026-09-27"],
    ["a week ago", "2026-09-23"],
    ["two months ago", "2026-07-30"],
    ["in 3 days", "2026-10-03"],
    ["15 mar", "2026-03-15"],
    ["mar 15", "2026-03-15"],
    ["15 March 2025", "2025-03-15"],
  ])("%s", (text, iso) => {
    expect(en(text)).toBe(iso);
  });

  it("completes and refuses like the German pack", () => {
    const r = readDateText("yes", {
      today: WEDNESDAY,
      phrases: DATE_PHRASES_EN,
    });
    expect(r).toMatchObject({
      kind: "date",
      tentative: true,
      ghost: { text: "terday" },
    });
    expect(en("to")).toBe("partial"); // today vs tomorrow
    expect(en("gestern")).toBe("unreadable");
  });
});

describe("A weekday written first, ISO typed year first, a bare day flagged", () => {
  it.each([
    ["Mi, 30.09.2026", "2026-09-30"],
    ["Mi. 30. Sept. 2026", "2026-09-30"],
    ["Mittwoch, 30. September 2026", "2026-09-30"],
    ["mi 30.9.", "2026-09-30"],
  ])("%s is the date, with the weekday kept to check it", (text, iso) => {
    const r = readDateText(text, { today: WEDNESDAY, direction: "past" });
    expect(r).toMatchObject({
      kind: "date",
      iso,
      statedWeekday: 3,
      phrase: null,
    });
  });

  it("a phrase whose weekday comes last is not a weekday prefix", () => {
    const r = readDateText("letzten mi", {
      today: WEDNESDAY,
      direction: "past",
    });
    expect(r).toMatchObject({
      kind: "date",
      iso: "2026-09-23",
      phrase: "letzten Mittwoch",
    });
    expect(r).not.toHaveProperty("statedWeekday");
  });

  it.each(["2026-", "2026-1", "2026-10-", "2026-10-0", "2026"])(
    "%s is a year-first date on its way",
    (text) => {
      expect(readDateText(text, { today: WEDNESDAY }).kind).toBe("partial");
    },
  );

  it.each([
    ["2032026", "2026-03-20"],
    ["1932026", "2026-03-19"],
    ["2052026", "2026-05-20"],
    ["2026/10/03", "2026-10-03"],
    ["2026.10.03", "2026-10-03"],
    ["20261003", "2026-10-03"],
  ])("%s, sent without JavaScript, reads as %s", (text, iso) => {
    expect(parseDateText(text, { today: WEDNESDAY })).toMatchObject({
      ok: true,
      iso,
    });
  });

  it("a bare day is a date flagged dayOnly, and none beyond one month", () => {
    expect(
      readDateText("15.", { today: WEDNESDAY, direction: "past" }),
    ).toMatchObject({ kind: "date", dayOnly: true });
    expect(
      readDateText("31.", { today: "2026-10-06", direction: "past" }),
    ).toMatchObject({ kind: "partial", dayOnly: true });
  });

  it("the server takes the weekday-prefixed and the year-first text like the field", () => {
    expect(parseDateText("Mi, 30.09.2026", { today: WEDNESDAY })).toMatchObject(
      { ok: true, iso: "2026-09-30" },
    );
    expect(parseDateText("2026-09-30", { today: WEDNESDAY })).toMatchObject({
      ok: true,
      iso: "2026-09-30",
    });
  });
});

describe("parseDateText — the server's reading of posted text (no-JS)", () => {
  const today = WEDNESDAY;
  it("reads words and year-less dates with the bounds' direction", () => {
    expect(parseDateText("gestern", { today, max: today })).toEqual({
      ok: true,
      iso: "2026-09-29",
      display: "29.09.2026",
    });
    expect(parseDateText("15.3.", { today, max: today })).toMatchObject({
      ok: true,
      iso: "2026-03-15",
    });
    expect(parseDateText("15.3.", { today, min: today })).toMatchObject({
      ok: true,
      iso: "2027-03-15",
    });
  });

  it("speaks the field's sentences", () => {
    expect(parseDateText("morgen", { today, max: today })).toEqual({
      ok: false,
      kind: "max",
      iso: "2026-10-01",
      message: "Das liegt in der Zukunft. Spätestens heute.",
    });
    expect(parseDateText("31.02.", { today })).toEqual({
      ok: false,
      kind: "calendar",
      message: "Den 31.02. gibt’s nicht.",
    });
    expect(parseDateText("bald", { today })).toEqual({
      ok: false,
      kind: "unreadable",
      message: "‚bald‘ verstehen wir nicht – probier 15.3.",
    });
    expect(parseDateText("15.0", { today })).toMatchObject({
      ok: false,
      kind: "incomplete",
    });
    expect(parseDateText("", { today })).toEqual({ ok: false, kind: "empty" });
  });

  it.each([
    ["2012.10.03", "2012-10-03"],
    ["2005/03/04", "2005-03-04"],
    ["1901.10.03", "1901-10-03"],
    ["20151012", "2015-10-12"],
  ])("reads year-first %s as typing does", (text, iso) => {
    expect(parseDateText(text, { today })).toMatchObject({ ok: true, iso });
  });

  it("refuses a year outside the field's years, as the JS field does", () => {
    expect(parseDateText("19.01.1003", { today })).toEqual({
      ok: false,
      kind: "year",
      iso: "1003-01-19",
      message: "Das Jahr 1003 geht hier nicht – 1900 bis 2100.",
    });
    expect(parseDateText("01.01.2101", { today })).toMatchObject({
      ok: false,
      kind: "year",
    });
    expect(parseDateText("01.01.1899", { today })).toMatchObject({
      ok: false,
      kind: "year",
    });
    expect(
      parseDateText("01.01.1990", { today, years: [2000, 2030] }),
    ).toMatchObject({
      ok: false,
      kind: "year",
      message: "Das Jahr 1990 geht hier nicht – 2000 bis 2030.",
    });
  });

  it("does not take a completion nobody saw", () => {
    expect(parseDateText("ges", { today })).toMatchObject({
      ok: false,
      kind: "unreadable",
    });
  });

  it("uses the caller's bound sentence", () => {
    expect(
      parseDateText("vor 3 Tagen", {
        today,
        min: today,
        minError: (iso) => `Nicht vor heute (${iso}).`,
      }),
    ).toMatchObject({
      ok: false,
      kind: "min",
      message: "Nicht vor heute (2026-09-27).",
    });
  });
});

describe("one choice per day", () => {
  it("`letzen fr` does not ask letzten / letzter: both are the same Friday", () => {
    const r = readDateText("letzen fr", {
      today: WEDNESDAY,
      direction: "past",
    });
    if (r.kind === "unreadable") {
      expect((r.suggestions ?? []).length).toBeLessThanOrEqual(1);
    }
  });
});

describe("month names in chips", () => {
  it("capitalises a whole month word and nothing else", () => {
    expect(capitalizeMonths("15. märz")).toBe("15. März");
    expect(capitalizeMonths("märz 15")).toBe("März 15");
    expect(capitalizeMonths("letzten montag")).toBe("letzten montag");
    expect(capitalizeMonths("15. mä")).toBe("15. mä");
  });
});

describe("parseDateText — year first at the window's edges", () => {
  it("2100-12-31 is a date; 2101-01-01 is the year 2101, not 101", () => {
    const ok = parseDateText("2100-12-31", { today: "2026-10-14" });
    expect(ok.ok).toBe(true);
    const out = parseDateText("2101-01-01", { today: "2026-10-14" });
    expect(out.ok).toBe(false);
    if (!out.ok && "message" in out) expect(out.message).toContain("2101");
  });
});

describe("a date written after a word", () => {
  it.each([
    ["am 5. mai", "2026-05-05"],
    ["Am 5. Mai", "2026-05-05"],
    ["vom 03.09.2026", "2026-09-03"],
    ["den 3.9.", "2026-09-03"],
    ["am Montag, 28.09.2026", "2026-09-28"],
  ])("%s reads the date behind the word", (text, iso) => {
    const r = readDateText(text, { today: WEDNESDAY, direction: "past" });
    expect(r).toMatchObject({ kind: "date", iso, mode: "phrase" });
  });

  it("the word alone is still being typed, never a refusal", () => {
    for (const text of ["am", "am ", "vom "])
      expect(readDateText(text, { today: WEDNESDAY }).kind).toBe("partial");
  });

  it("English reads a date after on", () => {
    const r = readDateText("on 5 may", {
      today: WEDNESDAY,
      direction: "past",
      phrases: DATE_PHRASES_EN,
    });
    expect(r).toMatchObject({ kind: "date", iso: "2026-05-05" });
  });

  it("a word that is no lead word stays unreadable", () => {
    expect(readDateText("um 5. mai", { today: WEDNESDAY }).kind).toBe(
      "unreadable",
    );
  });
});
