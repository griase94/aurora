/**
 * @vitest-environment node
 *
 * What the smart DateField knows about its text:
 * verdicts, the echo line, progress, the ghost, the soft far-date hint and
 * arrow stepping. Timing (when any of it is shown) is the foundation's and is
 * tested in `smart-field/timing.test.ts`; this file pins the inputs it gets.
 */
import { describe, it, expect } from "vitest";
import { initialTiming, reduceTiming } from "../smart-field/timing.js";
import {
  acceptDateGhost,
  dateMessagesEn,
  datePayload as datePayloadCore,
  localTodayIso,
  PLAUSIBLE_FUTURE_YEARS,
  PLAUSIBLE_PAST_YEARS,
  plausibleRange,
  readDate as readDateCore,
  stepDate as stepDateCore,
  type SmartDateOptions,
} from "./smart-date.js";
import { dateMessagesDe } from "../../../locales/de/index.js";
import { addYears } from "../../../engines/date/calendar.js";

// These tests pin the German pack of the reference configuration.
const readDate = (text: string, o: SmartDateOptions = {}) =>
  readDateCore(text, { messages: dateMessagesDe, ...o });
const datePayload = (text: string, o: SmartDateOptions = {}) =>
  datePayloadCore(text, { messages: dateMessagesDe, ...o });
const stepDate = (
  text: string,
  caret: number,
  event: Parameters<typeof stepDateCore>[2],
  o: SmartDateOptions = {},
) => stepDateCore(text, caret, event, { messages: dateMessagesDe, ...o });


const TODAY = "2026-09-29"; // a Tuesday
const BELEG: SmartDateOptions = { today: TODAY, max: TODAY }; // looks back
const FRIST: SmartDateOptions = { today: TODAY, min: TODAY }; // looks forward

describe("readDate — verdicts", () => {
  it("empty is empty, with nothing to say", () => {
    expect(readDate("", BELEG)).toMatchObject({
      verdict: "empty",
      progress: 0,
      echo: null,
      problem: null,
    });
  });

  it("a word becomes a valid day, echoed with the word and its weekday", () => {
    const r = readDate("gestern", BELEG);
    expect(r).toMatchObject({
      mode: "phrase",
      verdict: "valid",
      iso: "2026-09-28",
      settled: "28.09.2026",
      progress: 1,
      closure: "open",
      atRest: true,
      problem: null,
    });
    expect(r.echo).toEqual({
      key: "dateEcho",
      text: "gestern · Montag, 28. September 2026",
    });
  });

  it.each([
    ["  letzten   Fr ", "letzten Freitag · Freitag, 25. September 2026"],
    ["vergangenen mo", "vergangenen Montag · Montag, 28. September 2026"],
    ["vor 3 tagen", "vor 3 Tagen · Samstag, 26. September 2026"],
    ["vor einer woche", "vor einer Woche · Dienstag, 22. September 2026"],
    ["vor einem tag", "vor einem Tag · Montag, 28. September 2026"],
    ["Gestern", "gestern · Montag, 28. September 2026"],
  ])("a relative phrase is echoed in its canonical form: %s", (typed, echo) => {
    expect(readDate(typed, BELEG).echo?.text).toBe(echo);
  });

  it.each([
    ["Montag", "Montag, 28. September 2026"],
    ["mo", "Montag, 28. September 2026"],
    ["3. September 2026", "Donnerstag, 3. September 2026"],
    ["01. september 2026", "Dienstag, 1. September 2026"],
  ])("an absolute phrase gets the plain echo, never itself again: %s", (typed, echo) => {
    expect(readDate(typed, BELEG).echo?.text).toBe(echo);
  });

  it("a numeric day is echoed as the full sentence, weekday first", () => {
    expect(readDate("15.09.2026", BELEG).echo?.text).toBe(
      "Dienstag, 15. September 2026",
    );
  });

  it("a day on an untaken ghost is partial, previewing the day it would be", () => {
    const r = readDate("ges", BELEG);
    expect(r).toMatchObject({
      verdict: "partial",
      iso: null,
      settled: null,
      ghost: { text: "tern", kind: "phrase", iso: "2026-09-28" },
      atRest: false,
    });
    expect(r.progress).toBeNaN();
    expect(r.echo?.text).toBe("gestern · Montag, 28. September 2026");
  });

  it("a year-less date is valid and open, with the year as a structural ghost", () => {
    const r = readDate("15.03.", BELEG);
    expect(r).toMatchObject({
      verdict: "valid",
      iso: "2026-03-15",
      closure: "open",
      settled: "15.03.2026",
      ghost: { text: "2026", kind: "year" },
    });
    expect(readDate("15.03.", FRIST)).toMatchObject({
      iso: "2027-03-15",
      ghost: { text: "2027" },
    });
  });

  it("a four-digit year closes the date", () => {
    expect(readDate("15.03.2026", BELEG).closure).toBe("closed");
    expect(readDate("15.03.26", BELEG).closure).toBe("open");
    expect(readDate("15. März 2026", BELEG).closure).toBe("closed");
  });

  it("a day the calendar does not have is invalid, in the ratified sentence", () => {
    expect(readDate("31.02.2026", BELEG)).toMatchObject({
      verdict: "invalid",
      iso: null,
      settled: null,
      problem: { key: "dateCalendar", text: "Den 31.02.2026 gibt’s nicht." },
    });
    expect(readDate("31.02.", BELEG).problem?.text).toBe(
      "Den 31.02. gibt’s nicht.",
    );
  });

  it("outside min/max is invalid, keeps the day, and uses the bound sentences", () => {
    expect(readDate("morgen", BELEG)).toMatchObject({
      verdict: "invalid",
      iso: "2026-09-30",
      settled: null,
      problem: { key: "dateMax", text: "Das liegt in der Zukunft. Spätestens heute." },
    });
    expect(readDate("gestern", FRIST).problem).toEqual({
      key: "dateMin",
      text: "Geht erst ab dem 29.09.2026.",
    });
    expect(
      readDate("01.01.1990", {
        ...BELEG,
        min: "2000-01-01",
        minError: (iso) => `Nicht vor 2000 (${iso}).`,
      }).problem?.text,
    ).toBe("Nicht vor 2000 (1990-01-01).");
  });

  it("words the grammar cannot read are malformed, at rest, with the friendly sentence", () => {
    expect(readDate("bald", BELEG)).toMatchObject({
      verdict: "malformed",
      atRest: true,
      problem: {
        key: "dateNotUnderstood",
        text: "‚bald‘ verstehen wir nicht – probier 15.3.",
      },
    });
  });

  it.each(["0a", "00a", "0 a", "32a"])(
    "a number that cannot become a day whatever follows rests like xyz does: %j",
    (text) => {
      expect(readDate(text, BELEG)).toMatchObject({
        verdict: "malformed",
        atRest: true,
        problem: { key: "dateNotUnderstood" },
      });
    },
  );

  it.each(["0", "1a", "01a", "a", "ge"])(
    "what can still become a date stays partial and quiet: %j",
    (text) => {
      expect(readDate(text, BELEG)).toMatchObject({ verdict: "partial", atRest: false });
    },
  );

  it("a half-typed number is partial and says the format only when shown on leave", () => {
    expect(readDate("15.0", BELEG)).toMatchObject({
      verdict: "partial",
      atRest: false,
      problem: {
        key: "dateIncomplete",
        text: "Tag.Monat.Jahr, z. B. 15.09.2026.",
      },
    });
  });
});

describe("Only a day is not a decision", () => {
  const OCT = "2026-10-06"; // a Tuesday
  const beleg = { today: OCT, max: OCT };

  it("an auto-dotted `15.` is partial: no echo, no bloom, nothing at rest, the guess kept as an offer", () => {
    const r = readDate("15.", beleg);
    expect(r).toMatchObject({
      verdict: "partial",
      iso: null,
      echo: null,
      atRest: false,
      settled: null,
      offer: "2026-09-15",
      problem: { key: "dateDayOnly" },
    });
  });

  it("a 31st never walks two months back: no offer, the field asks for the month", () => {
    const r = readDate("31.", beleg);
    expect(r).toMatchObject({ verdict: "partial", offer: null, problem: { key: "dateDayOnly", text: "Welcher Monat? Tipp ihn noch dazu." } });
  });

  it("typing 1-5-0-3 never echoes a month the person did not type", () => {
    const echoes = ["1", "15.", "15.0", "15.03."].map((t) => readDate(t, beleg).echo?.text ?? null);
    expect(echoes).toEqual([null, null, null, "Sonntag, 15. März 2026"]);
  });

  it("0. and 32. are still days no month has", () => {
    expect(readDate("32.", beleg).verdict).toBe("invalid");
  });
});

describe("a US-order date and a bare hour", () => {
  const OCT = "2026-10-06";
  const beleg = { today: OCT, max: OCT };

  it.each(["15.1", "15.10", "15.10.", "15.10.20", "mo", "fr", "letzten fr"])(
    "%s may still grow into another day: growing, below 1",
    (t) => {
      const r = readDate(t, beleg);
      expect(r.growing).toBe(true);
      expect(r.progress).toBeLessThan(1);
    },
  );

  it.each(["15.10.2026", "gestern", "morgen", "montag", "letzten freitag", "mo "])("%s stands: not growing", (t) => {
    expect(readDate(t, { today: OCT }).growing).toBe(false);
  });

  it("US order 3/15/2026 offers 15.03.2026 instead of blaming the person", () => {
    expect(readDate("03.15.2026", { today: OCT })).toMatchObject({ verdict: "invalid", offer: "2026-03-15" });
    expect(readDate("31.02.2026", { today: OCT }).offer).toBeNull();
  });

  it.each([
    ["gesterm", "gestern"],
    ["gestren", "gestern"],
    ["letzen freitag", "letzten freitag"],
  ])("%s offers „%s“", (typed, fixed) => {
    const r = readDate(typed, beleg);
    expect(r.verdict).toBe("malformed");
    expect(r.choices?.[0]?.value).toBe(fixed);
  });

  it("a written date with a bare hour is read", () => {
    expect(readDate("15. März 2026, 10 Uhr", { today: OCT })).toMatchObject({ verdict: "valid", iso: "2026-03-15" });
  });
});

describe("leap days, ambiguous words and contradicting weekdays", () => {
  const OCT = "2026-10-06";
  it("29.02. outside a leap year's reach says the year the field chose has none, and offers the nearest leap day", () => {
    expect(readDate("29.02.", { today: OCT, max: OCT })).toMatchObject({
      verdict: "invalid",
      problem: { key: "dateGroup", text: "2026 hat keinen 29. Februar." },
      offer: "2024-02-29",
    });
    expect(readDate("29.02.", { today: OCT, direction: "future" })).toMatchObject({
      offer: "2028-02-29",
    });
  });

  it("an ambiguous last word offers its whole phrases, not a scold", () => {
    const r = readDate("letzten m", { today: OCT, max: OCT });
    expect(r.verdict).toBe("partial");
    expect(r.choices?.map((c) => c.value)).toEqual(["letzten Montag", "letzten Mittwoch"]);
  });

  it("a weekday with a time after the date is read", () => {
    expect(readDate("Mo., 05.10.2026, 09:14 Uhr", { today: OCT })).toMatchObject({
      verdict: "valid",
      iso: "2026-10-05",
      settled: "05.10.2026",
    });
  });

  it("a contradicting weekday offers both days as one-tap choices", () => {
    expect(readDate("Fr, 03.10.2026", { today: OCT }).choices).toEqual([
      { value: "03.10.2026", label: "Sa 03.10." },
      { value: "02.10.2026", label: "Fr 02.10." },
    ]);
  });
});

describe("Year first, typed", () => {
  it("is on its way, never a made-up day-month", () => {
    for (const t of ["2026-", "2026-1", "2026-10-", "2026-10-0"]) {
      expect(readDate(t, BELEG)).toMatchObject({ verdict: "partial", problem: { key: "dateIncomplete" } });
    }
  });

  it("`2026-09-3` is the 3rd, but open (a second digit may follow)", () => {
    expect(readDate("2026-09-3", BELEG)).toMatchObject({ verdict: "valid", iso: "2026-09-03", closure: "open" });
  });
});

describe("A weekday written first", () => {
  it.each([
    ["Di, 29.09.2026", "2026-09-29"],
    ["Di. 29. Sept. 2026", "2026-09-29"],
    ["Dienstag, 29. September 2026", "2026-09-29"],
    ["di 29.9.", "2026-09-29"],
  ])("%s reads as the date, and the weekday agrees", (typed, iso) => {
    expect(readDate(typed, BELEG)).toMatchObject({ verdict: "valid", iso, settled: "29.09.2026" });
  });

  it("a weekday that is not the date's asks, never blocks, and the text stays for the question", () => {
    const r = readDate("Fr, 03.10.2026", { today: "2026-10-06" });
    expect(r).toMatchObject({
      verdict: "unusual",
      iso: "2026-10-03",
      settled: null,
      problem: { key: "dateWeekday", text: "Der 03.10. ist ein Samstag – nicht Freitag?" },
    });
  });

  it("the server reads it the same way", () => {
    expect(datePayload("Sa, 03.10.2026", { today: "2026-10-06" })).toBe("2026-10-03");
  });
});

describe("The year the field chose is said when it is not this year", () => {
  it("7.10. typed on 06.10. in a Beleg is last year", () => {
    expect(readDate("7.10.", { today: "2026-10-06", max: "2026-10-06" }).echo?.text).toBe(
      "Dienstag, 7. Oktober 2025 – letztes Jahr",
    );
  });
});

describe("Copy", () => {
  it("a long text is not quoted", () => {
    expect(readDate("irgendwann nächste woche", BELEG).problem?.text).toBe(
      "Das verstehen wir nicht – probier 15.3.",
    );
    expect(readDate("bald", BELEG).problem?.text).toBe(
      "‚bald‘ verstehen wir nicht – probier 15.3.",
    );
  });

  it("counts from the device's day when no today is given: the core knows no business time zone", () => {
    expect(localTodayIso(new Date(2026, 0, 2, 0, 30))).toBe("2026-01-02");
    expect(localTodayIso(new Date(2026, 11, 31, 23, 59))).toBe("2026-12-31");
    expect(readDate("heute").iso).toBe(localTodayIso());
  });

  it("speaks as „wir“, never „ich“, when a paste loses its tail", () => {
    expect(dateMessagesDe.cutTail("Uhr")).toBe("„Uhr“ haben wir weggelassen.");
  });

  it("quotes up to the signed-off 12 characters, not one more", () => {
    expect(readDate("blubberblubb", BELEG).problem?.text).toBe(
      "‚blubberblubb‘ verstehen wir nicht – probier 15.3.",
    );
    expect(readDate("blubberblubbe", BELEG).problem?.text).toBe(
      "Das verstehen wir nicht – probier 15.3.",
    );
    // Twelve wide letters wrapped the line at 390 px: cut to what fits.
    expect(readDate("mmmmmmmmmmmm", BELEG).problem?.text).toBe(
      "‚mmmmmmm…‘ verstehen wir nicht – probier 15.3.",
    );
    expect(readDate("Kassenzettel", BELEG).problem?.text).toBe(
      "‚Kassenzettel‘ verstehen wir nicht – probier 15.3.",
    );
  });

  it("a line under 300 px quotes up to 8, cut with „…“; never more than the signed-off 12", () => {
    const NARROW: SmartDateOptions = { ...BELEG, quoteMax: 8 };
    const say = (t: string, o: SmartDateOptions = NARROW) => readDate(t, o).problem?.text;
    expect(say("blubberblubb")).toBe("‚blubberb…‘ verstehen wir nicht – probier 15.3.");
    expect(say("blub")).toBe("‚blub‘ verstehen wir nicht – probier 15.3.");
    expect(say("blubberb")).toBe("‚blubberb‘ verstehen wir nicht – probier 15.3.");
    // Wide glyphs leave room for fewer.
    expect(say("mmmmmmmmmmmm")).toBe("‚mmmm…‘ verstehen wir nicht – probier 15.3.");
    // Five W and the ellipsis wrapped a 288 px line; four fit.
    expect(say("WWWWWWWW")).toBe("‚WWWW…‘ verstehen wir nicht – probier 15.3.");
    // Over 12 characters is never quoted, at any width.
    expect(say("blubberblubbe")).toBe("Das verstehen wir nicht – probier 15.3.");
    // The wide line keeps 12, as signed off.
    expect(say("blubberblubb", BELEG)).toBe("‚blubberblubb‘ verstehen wir nicht – probier 15.3.");
    expect(readDate("blubberblubb", { ...NARROW, messages: dateMessagesEn }).problem?.text).toBe(
      "‘blubberb…’ isn't a date. Try 15.3.",
    );
  });

  it("understood words with their tail missing ask for it with an example", () => {
    const r = readDate("letzten", BELEG);
    expect(r.verdict).toBe("partial");
    expect(r.problem?.key).toBe("datePhraseTail");
    expect(r.problem?.text).toMatch(/^Da fehlt noch was – z\. B\. ‚letzten \p{Lu}\p{Ll}+‘\.$/u);
    expect(readDate("vor 3", BELEG).problem?.text).toMatch(/‚vor 3 \p{L}+‘/u);
    // Words that are no head of anything stay not understood.
    expect(readDate("blub", BELEG).problem?.key).toBe("dateNotUnderstood");
  });

  it("a custom plausible range is named instead of the one-year wording", () => {
    const r = readDate("01.01.2026", { today: TODAY, plausible: { from: "2026-06-01", to: "2026-12-31" } });
    expect(r.problem?.text).toBe("Das liegt vor dem 01.06.2026 – stimmt das Jahr?");
  });

  it("the named windows flag the day after their edge and nothing inside", () => {
    // TODAY is 2026-09-29: past reaches back to 1906-09-29, future ahead to 2036-09-29.
    const at = (text: string, plausible: SmartDateOptions["plausible"]) =>
      readDate(text, { today: TODAY, plausible }).verdict;
    expect(at("29.09.1906", "past")).toBe("valid");
    expect(at("28.09.1906", "past")).toBe("unusual");
    expect(at("29.09.2026", "past")).toBe("valid");
    expect(at("30.09.2026", "past")).toBe("unusual");
    expect(at("29.09.2026", "future")).toBe("valid");
    expect(at("28.09.2026", "future")).toBe("unusual");
    expect(at("29.09.2036", "future")).toBe("valid");
    expect(at("30.09.2036", "future")).toBe("unusual");
    expect(at("29.09.2025", "recent")).toBe("valid");
    expect(at("28.09.2025", "recent")).toBe("unusual");
    expect(at("29.09.2027", "recent")).toBe("valid");
    expect(at("30.09.2027", "recent")).toBe("unusual");
    expect(at("15.03.1989", "past")).toBe("valid");
    expect(at("15.03.1989", false)).toBe("valid");
  });

  it("recent is the default, wording included; the other windows name their edge", () => {
    expect(readDate("15.03.2024", { today: TODAY, plausible: "recent" })).toEqual(
      readDate("15.03.2024", { today: TODAY }),
    );
    expect(readDate("01.01.1900", { today: TODAY, plausible: "past" }).problem?.text).toBe(
      "Das liegt vor dem 29.09.1906 – stimmt das Jahr?",
    );
    expect(readDate("15.03.2040", { today: TODAY, plausible: "future" }).problem?.text).toBe(
      "Das liegt nach dem 29.09.2036 – stimmt das Jahr?",
    );
  });

  it("the window constants are the spans the named windows use", () => {
    expect(plausibleRange("past", TODAY)).toEqual({
      from: addYears(TODAY, -PLAUSIBLE_PAST_YEARS),
      to: TODAY,
    });
    expect(plausibleRange("future", TODAY)).toEqual({
      from: TODAY,
      to: addYears(TODAY, PLAUSIBLE_FUTURE_YEARS),
    });
    expect(plausibleRange(false, TODAY)).toBe(false);
  });

  it("a day on the wrong side of today asks about the day, never the year", () => {
    const past = readDate("30.09.2026", { today: TODAY, plausible: "past" });
    expect(past.problem?.text).toBe("Das liegt in der Zukunft – stimmt das?");
    expect(past.problem?.short).toBe("Stimmt das?");
    const future = readDate("28.09.2026", { today: TODAY, plausible: "future" });
    expect(future.problem?.text).toBe("Das liegt in der Vergangenheit – stimmt das?");
    expect(future.problem?.short).toBe("Stimmt das?");
    const en = { today: TODAY, messages: dateMessagesEn };
    expect(readDate("30.09.2026", { ...en, plausible: "past" }).problem?.text).toBe(
      "That's in the future. Is that right?",
    );
    expect(readDate("28.09.2026", { ...en, plausible: "future" }).problem?.text).toBe(
      "That's in the past. Is that right?",
    );
  });

  it("English bound sentences write the date in English", () => {
    const r = readDate("01.10.2026", { today: TODAY, min: "2026-10-15", messages: dateMessagesEn });
    expect(r.problem?.text).toBe("No earlier than 15 October 2026.");
  });
});

describe("readDate — unusual, never blocking", () => {
  it("more than a year back asks about the year", () => {
    expect(readDate("15.03.2024", BELEG)).toMatchObject({
      verdict: "unusual",
      iso: "2024-03-15",
      settled: "15.03.2024",
      problem: {
        key: "dateFarPast",
        text: "Das ist über ein Jahr her – stimmt das Jahr?",
      },
    });
  });

  it("more than a year ahead asks too", () => {
    expect(readDate("15.03.2028", FRIST)).toMatchObject({
      verdict: "unusual",
      problem: {
        key: "dateFarFuture",
        text: "Das ist noch über ein Jahr hin – stimmt das Jahr?",
      },
    });
  });

  it("exactly one year is still plausible (inclusive)", () => {
    expect(readDate("29.09.2025", BELEG).verdict).toBe("valid");
    expect(readDate("28.09.2025", BELEG).verdict).toBe("unusual");
  });

  it("a half-typed year read as 2020 is unusual, and the ghost still offers 2026", () => {
    expect(readDate("15.03.20", BELEG)).toMatchObject({
      verdict: "unusual",
      iso: "2020-03-15",
      ghost: { text: "26", kind: "year", iso: "2026-03-15" },
    });
  });

  it("takes a custom range or none", () => {
    expect(readDate("15.03.2024", { ...BELEG, plausible: false }).verdict).toBe(
      "valid",
    );
    expect(
      readDate("15.03.2026", {
        ...BELEG,
        plausible: { from: "2026-06-01", to: "2026-12-31" },
      }).verdict,
    ).toBe("unusual");
  });

  it("an unusual date still posts its ISO", () => {
    expect(datePayload("15.03.2024", BELEG)).toBe("2024-03-15");
  });
});

describe("progress", () => {
  function typed(keys: string): number[] {
    const out: number[] = [];
    let text = "";
    for (const k of keys) {
      text += k;
      out.push(readDate(text, BELEG).progress);
    }
    return out;
  }

  it("counts digits toward eight, always: the inferred year is not pre-counted", () => {
    expect(typed("1503")).toEqual([1 / 8, 2 / 8, 3 / 8, 4 / 8]);
  });

  it("never goes backwards while a full date is typed the ordinary way", () => {
    for (const text of ["12.10.2026", "12102026", "9102026", "1.1.2026", "15.03.2026"]) {
      const steps = typed(text);
      for (let i = 1; i < steps.length; i += 1) {
        expect(steps[i]!, `${text} at ${i}`).toBeGreaterThanOrEqual(steps[i - 1]!);
      }
      expect(steps.at(-1)).toBe(1);
    }
    // 15.03. · 15.03.2 · 15.03.20 · 15.03.202 · 15.03.2026
    expect(typed("15.03.2026").slice(5)).toEqual([4 / 8, 5 / 8, 6 / 8, 7 / 8, 1]);
  });

  it("names no day while a year is on its way, and offers the inferred one as a chip", () => {
    const r = readDate("01.01.202", BELEG);
    expect(r).toMatchObject({ verdict: "partial", echo: null, offer: "2026-01-01" });
  });

  it("a phrase is NaN until it is a day, then whole; a word that may still grow (fr → freitag) stays below 1", () => {
    expect(readDate("letzten", BELEG).progress).toBeNaN();
    expect(readDate("letzten f", BELEG).progress).toBeNaN();
    expect(readDate("letzten fr", BELEG).progress).toBe(0.9);
    expect(readDate("letzten fr ", BELEG).progress).toBe(1);
    expect(readDate("letzten freitag", BELEG).progress).toBe(1);
  });
});

describe("hold before bloom — `1.1.202` → `1.1.2026` blooms once, after the year", () => {
  it("feeds the foundation timing a closure that only closes with four digits", () => {
    // The field's formatter output key by key, 120 ms apart — faster than a pause.
    const texts = ["0", "01.", "01.0", "01.01.", "01.01.2", "01.01.20", "01.01.202", "01.01.2026"];
    let state = reduceTiming(initialTiming(), { type: "focus", now: 0 });
    const bloomsAt: string[] = [];
    texts.forEach((text, i) => {
      const r = readDate(text, BELEG);
      const before = state.bloom;
      state = reduceTiming(state, {
        type: "edit",
        now: 120 * (i + 1),
        source: "type",
        snap: { verdict: r.verdict, closure: r.closure, atRest: r.atRest, required: false },
      });
      if (state.bloom > before) bloomsAt.push(text);
    });
    expect(bloomsAt).toEqual(["01.01.2026"]);
  });
});

describe("the ghost is taken with → / End", () => {
  it("finishes a word and a year", () => {
    const r = readDate("ges", BELEG);
    expect(acceptDateGhost("ges", r)).toBe("gestern");
    expect(acceptDateGhost("15.03.", readDate("15.03.", BELEG))).toBe(
      "15.03.2026",
    );
    expect(acceptDateGhost("15.03.20", readDate("15.03.20", BELEG))).toBe(
      "15.03.2026",
    );
    expect(acceptDateGhost("15. März", readDate("15. März", BELEG))).toBe(
      "15. März 2026",
    );
    expect(acceptDateGhost("bald", readDate("bald", BELEG))).toBe("bald");
  });
});

describe("datePayload — what the form posts", () => {
  it("the ISO date when understood, else the typed text for the server to name", () => {
    expect(datePayload("gestern", BELEG)).toBe("2026-09-28");
    expect(datePayload("15.3.", BELEG)).toBe("2026-03-15");
    expect(datePayload(" bald ", BELEG)).toBe("bald");
    expect(datePayload("morgen", BELEG)).toBe("morgen");
    expect(datePayload("ges", BELEG)).toBe("ges");
    expect(datePayload("", BELEG)).toBe("");
  });
});

describe("stepDate — arrow keys", () => {
  const up = { key: "ArrowUp" };
  const down = { key: "ArrowDown" };

  it("steps ±1 day, ±7 with Shift, ±1 month with Page keys", () => {
    const opts = { today: TODAY };
    expect(stepDate("15.09.2026", 10, up, opts)?.display).toBe("16.09.2026");
    expect(stepDate("15.09.2026", 10, down, opts)?.display).toBe("14.09.2026");
    expect(
      stepDate("15.09.2026", 10, { key: "ArrowUp", shiftKey: true }, opts)
        ?.display,
    ).toBe("22.09.2026");
    expect(
      stepDate("15.09.2026", 10, { key: "ArrowDown", shiftKey: true }, opts)
        ?.display,
    ).toBe("08.09.2026");
    expect(stepDate("15.09.2026", 10, { key: "PageUp" }, opts)?.display).toBe(
      "15.10.2026",
    );
    expect(stepDate("31.01.2026", 10, { key: "PageUp" }, opts)?.display).toBe(
      "28.02.2026",
    );
    expect(stepDate("31.03.2026", 10, { key: "PageDown" }, opts)?.display).toBe(
      "28.02.2026",
    );
  });

  it("crosses month and year ends", () => {
    expect(stepDate("31.12.2026", 0, up, { today: TODAY })?.display).toBe(
      "01.01.2027",
    );
    expect(stepDate("01.03.2028", 0, down, { today: TODAY })?.display).toBe(
      "29.02.2028",
    );
  });

  it("steps from a word or a year-less date and writes the full day", () => {
    expect(stepDate("gestern", 7, down, BELEG)).toEqual({
      display: "27.09.2026",
      iso: "2026-09-27",
      caret: 10,
      clamped: false,
    });
    expect(stepDate("15.03.", 6, up, BELEG)?.display).toBe("16.03.2026");
  });

  it("starts at today from an empty field", () => {
    expect(stepDate("", 0, up, BELEG)).toMatchObject({
      display: "29.09.2026",
      iso: TODAY,
    });
    expect(
      stepDate("", 0, down, { today: TODAY, min: "2026-10-01" }),
    ).toMatchObject({ iso: "2026-10-01", clamped: true });
  });

  it("never steps past min/max, and says it stopped", () => {
    expect(stepDate("29.09.2026", 10, up, BELEG)).toMatchObject({
      iso: TODAY,
      clamped: true,
    });
    expect(stepDate("28.09.2026", 10, up, BELEG)).toMatchObject({
      iso: TODAY,
      clamped: false,
    });
  });

  it("walks an out-of-bounds day back into range", () => {
    expect(stepDate("morgen", 6, down, BELEG)).toMatchObject({
      iso: TODAY,
      clamped: false,
    });
    expect(stepDate("05.10.2026", 10, down, BELEG)).toMatchObject({
      iso: TODAY,
      clamped: true,
    });
  });

  it("leaves half-typed text and non-step keys alone", () => {
    expect(stepDate("15.0", 4, up, BELEG)).toBeNull();
    expect(stepDate("31.02.2026", 10, up, BELEG)).toBeNull();
    expect(stepDate("letzten", 7, up, BELEG)).toBeNull();
    expect(stepDate("15.09.2026", 10, { key: "ArrowLeft" }, BELEG)).toBeNull();
  });

  it("keeps the caret in its group", () => {
    // day group
    expect(stepDate("15.09.2026", 1, up, BELEG)?.caret).toBe(1);
    // month group, after its first digit
    expect(stepDate("15.09.2026", 4, up, BELEG)?.caret).toBe(4);
    // year group, end
    expect(stepDate("15.09.2026", 10, up, BELEG)?.caret).toBe(10);
    // from an unpadded text the caret lands at the same place in the padded group
    expect(stepDate("1.9.2026", 1, up, BELEG)?.caret).toBe(1);
    expect(stepDate("1.9.2026", 3, up, BELEG)?.caret).toBe(4);
    expect(stepDate("1.9.26", 6, up, BELEG)?.caret).toBe(8);
  });
});

describe("English pack", () => {
  const en: SmartDateOptions = { ...BELEG, messages: dateMessagesEn };
  it("reads English words and echoes in English", () => {
    expect(readDate("yesterday", en).echo?.text).toBe(
      "yesterday · Monday, 28 September 2026",
    );
    expect(readDate("15.09.2026", en).echo?.text).toBe(
      "Tuesday, 15 September 2026",
    );
  });

  it("speaks English problems", () => {
    expect(readDate("soon", en).problem?.text).toBe(
      "‘soon’ isn't a date. Try 15.3.",
    );
    expect(readDate("tomorrow", en).problem?.text).toBe("Today at the latest.");
    expect(readDate("31.02.2026", en).problem?.text).toBe(
      "There's no 31.02.2026.",
    );
    // A day and month typed so far end in their dot; the sentence has one.
    expect(dateMessagesEn.refused({ reason: "calendar", chars: "31.02." })).toBe(
      "There's no 31.02.",
    );
    expect(readDate("15.03.2024", en).problem?.text).toBe(
      "That's over a year ago. Is the year right?",
    );
  });

  it("does not read German words", () => {
    expect(readDate("gestern", en).verdict).toBe("malformed");
  });
});

describe("phrases off", () => {
  it("reads digits only; a word is malformed", () => {
    expect(readDate("gestern", { ...BELEG, phrases: false }).verdict).toBe(
      "malformed",
    );
    expect(readDate("15.03.", { ...BELEG, phrases: false }).verdict).toBe(
      "valid",
    );
  });
});

describe("The echo never wraps past the line's reserve", () => {
  it("takes the short echo where the long one does not fit one row", () => {
    const narrow = { today: "2026-10-06", fitsLine: (t: string) => t.length <= 16 };
    expect(readDate("27.09.2026", narrow).echo?.text).toBe("So, 27.09.2026");
    expect(readDate("27.09.2026", { today: "2026-10-06" }).echo?.text).toBe("Sonntag, 27. September 2026");
  });
});

describe("readDate — the caller's bound outranks the year window", () => {
  // The member dialog's Eintritt: the window starts at the founding year and
  // min is the founding day, so 31.12.2014 breaks both. The bound's sentence
  // says why; the window's would only list years.
  const EINTRITT: SmartDateOptions = {
    today: TODAY,
    min: "2015-01-01",
    minError: "Am 31.12.2014 gab es den Verein noch nicht.",
    years: [2015, 2027],
  };

  it("says the min sentence for a day before min in a year outside the window", () => {
    expect(readDate("31.12.2014", EINTRITT)).toMatchObject({
      verdict: "invalid",
      problem: { key: "dateMin", text: "Am 31.12.2014 gab es den Verein noch nicht." },
    });
  });

  it("keeps the window's sentence where no bound refuses the day", () => {
    expect(readDate("01.01.2030", EINTRITT)).toMatchObject({
      verdict: "invalid",
      problem: { key: "dateYear" },
    });
  });
});
