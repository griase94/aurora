/**
 * What a time field makes of its text, which times it offers and where an
 * arrow key goes. Pure functions: no DOM, no clock.
 */
import { describe, expect, it } from "vitest";
import { applyInsert } from "../smart-field/edit-model.js";
import { timeFieldMessagesDe } from "../../../locales/de/time-field.js";
import { timeFieldMessagesEn } from "./messages.js";
import { createTimeMask } from "./time-mask.js";
import { lengthText, openingIndex, stepTime, timeOptions } from "./time-options.js";
import { displayTime, readTime, type TimeRules } from "./time-reading.js";

const de: TimeRules = { locale: "de-DE", hourCycle: 24, words: timeFieldMessagesDe.words };
const us: TimeRules = { locale: "en-US", hourCycle: 12, words: timeFieldMessagesEn.words };

describe("readTime", () => {
  it.each([
    ["930", "09:30"],
    ["0930", "09:30"],
    ["9:30", "09:30"],
    ["9.30 Uhr", "09:30"],
    ["9", "09:00"],
    ["9:3", "09:30"],
    ["2130", "21:30"],
    ["Mittag", "12:00"],
    ["mitta", "12:00"],
    ["Mitternacht", "00:00"],
  ])("%s means %s in German", (text, time) => {
    expect(readTime(text, de)).toMatchObject({ time, problem: null });
  });

  it.each([
    ["9", "09:00", ":00 AM"],
    ["930", "09:30", " AM"],
    ["9p", "21:00", ""],
    ["9:30 pm", "21:30", ""],
    ["14:30", "14:30", ""],
    ["no", "12:00", "on"],
  ])("%s means %s on the 12-hour clock and is finished with '%s'", (text, time, ghost) => {
    expect(readTime(text, us)).toMatchObject({ time, ghost });
  });

  it("knows when the next digit could still change the time", () => {
    for (const text of ["1", "13", "103", "25", "9"]) expect(readTime(text, de).growing, text).toBe(true);
    for (const text of ["930", "1030", "9:30", "97"]) expect(readTime(text, de).growing, text).toBe(false);
  });

  it("keeps a time a rule refuses, and names the rule", () => {
    expect(readTime("0907", { ...de, step: 15 })).toMatchObject({ time: "09:07", problem: "step", offers: ["09:00", "09:15"] });
    expect(readTime("0700", { ...de, min: "08:00" })).toMatchObject({ time: "07:00", problem: "min" });
    expect(readTime("1900", { ...de, max: "18:00" })).toMatchObject({ time: "19:00", problem: "max" });
    expect(readTime("0800", { ...de, start: "09:00" })).toMatchObject({ time: "08:00", problem: "start" });
    expect(readTime("2500", de)).toMatchObject({ time: null, problem: "impossible" });
    expect(readTime("Kaffee", de)).toMatchObject({ time: null, problem: "unknown" });
  });

  it("offers no neighbour outside the bounds or past midnight", () => {
    expect(readTime("0807", { ...de, step: 15, min: "08:10" }).problem).toBe("min");
    expect(readTime("0812", { ...de, step: 15, min: "08:10" }).offers).toEqual(["08:15"]);
    expect(readTime("2355", { ...de, step: 15 }).offers).toEqual(["23:45"]);
  });

  it("draws no completion that would not be allowed", () => {
    expect(readTime("7", { ...de, min: "08:00" })).toMatchObject({ time: "07:00", ghost: "" });
  });

  it("reads a night's bounds through midnight", () => {
    const night = { ...de, min: "22:00", max: "06:00" };
    expect(readTime("2330", night).problem).toBeNull();
    expect(readTime("0500", night).problem).toBeNull();
    expect(readTime("1200", night).problem).toBe("min");
  });

  it("takes the half of the day the bounds leave, unless a start has chosen", () => {
    expect(readTime("2", { ...us, min: "13:00", max: "18:00" })).toMatchObject({ time: "14:00", ghost: ":00 PM", problem: null });
    expect(readTime("9", { ...us, min: "08:00", max: "22:00" }).time).toBe("09:00");
    expect(readTime("11", { ...us, min: "22:00", max: "06:00" }).time).toBe("23:00");
    expect(readTime("2 am", { ...us, min: "13:00" })).toMatchObject({ time: "02:00", problem: "min" });
    expect(readTime("3", { ...us, start: "14:00", max: "12:00" }).time).toBe("15:00");
  });

  it("counts from the start, into the next day where that is allowed", () => {
    expect(readTime("1030", { ...de, start: "09:00" })).toMatchObject({ minutes: 90, nextDay: false, problem: null });
    expect(readTime("0600", { ...de, start: "23:00", allowNextDay: true })).toMatchObject({ minutes: 420, nextDay: true, problem: null });
    // Without AM or PM the end is the sooner time after the start.
    expect(readTime("3", { ...us, start: "14:00" }).time).toBe("15:00");
  });

  it("a last time on the next day leaves the evening of the start open", () => {
    const end = { ...de, start: "22:00", allowNextDay: true, max: "06:00" };
    expect(readTime("2300", end)).toMatchObject({ problem: null, minutes: 60, nextDay: false });
    expect(readTime("0600", end)).toMatchObject({ problem: null, nextDay: true });
    expect(readTime("0630", end).problem).toBe("max");
    expect(readTime("2100", end).problem).toBe("max");
    expect(readTime("2300", { ...end, allowNextDay: false }).problem).toBe("max");
    expect(readTime("2300", { ...end, max: "22:00" }).problem).toBeNull();
  });
});

describe("the German sentences", () => {
  it("say Uhr on the 24-hour clock only", () => {
    const { notBefore, notAfter, afterStart } = timeFieldMessagesDe;
    for (const say of [notBefore, notAfter, afterStart]) {
      expect(say("09:30")).toContain("09:30 Uhr");
      expect(say("9:30 AM")).not.toContain("Uhr");
    }
  });
});

describe("displayTime", () => {
  it("writes the reader's time with plain spaces", () => {
    expect(displayTime("09:30", de)).toBe("09:30");
    expect(displayTime("21:30", us)).toBe("9:30 PM");
    expect(displayTime("", de)).toBe("");
  });
});

describe("the mask", () => {
  const mask = createTimeMask(us, timeFieldMessagesEn);
  const put = (raw: string, text: string, kind: "type" | "paste" = "type") =>
    applyInsert(mask, raw, raw.length, raw.length, text, kind);

  it("refuses what no time has and a digit too many, with the reason", () => {
    expect(put("9", "€")).toMatchObject({ raw: "9", refused: { text: timeFieldMessagesEn.onlyTimes } });
    expect(put("9:30", "1")).toMatchObject({ raw: "9:30", refused: { text: timeFieldMessagesEn.alreadyWhole } });
    expect(put("103", "0")).toMatchObject({ raw: "1030", refused: null });
  });

  it("changes the half with one letter", () => {
    expect(put("9:30 AM", "p").raw).toBe("9:30 PM");
    expect(put("9:30 PM", "a").raw).toBe("9:30 AM");
    expect(put("9:30 PM", "x")).toMatchObject({ raw: "9:30 PM", refused: { text: timeFieldMessagesEn.alreadyWhole } });
  });

  it("swallows the rest of the half's word, in the locale's own words too", () => {
    const typed = (rules: TimeRules, messages: typeof timeFieldMessagesEn, raw: string, text: string) => {
      const own = createTimeMask(rules, messages);
      return [...text].reduce((now, c) => applyInsert(own, now, now.length, now.length, c, "type").raw, raw);
    };
    for (const word of ["pm", "p.m.", "PM", "p. m."]) expect(typed(us, timeFieldMessagesEn, "9:30 AM", word), word).toBe("9:30 PM");
    for (const word of ["am", "a.m."]) expect(typed(us, timeFieldMessagesEn, "9:30 PM", word), word).toBe("9:30 AM");
    expect(typed(us, timeFieldMessagesEn, "9:30 AM", "pmam")).toBe("9:30 AM");
    expect(typed(us, timeFieldMessagesEn, "9:30", " p.m.")).toBe("9:30 p.m.");
    const german: TimeRules = { ...de, hourCycle: 12 };
    expect(typed(german, timeFieldMessagesDe, "9:30 PM", "vorm.")).toBe("9:30 AM");
    expect(typed(german, timeFieldMessagesDe, "9:30 AM", "abends")).toBe("9:30 PM");
    const korean: TimeRules = { ...us, locale: "ko-KR" };
    const morning = displayTime("09:30", korean);
    expect(typed(korean, timeFieldMessagesEn, morning, "오후")).toBe(displayTime("21:30", korean));
  });

  it("takes the time out of a pasted date and says what it left out", () => {
    const r = put("", "2026-03-15T09:30:00Z", "paste");
    expect(r.raw).toBe("09:30");
    expect(r.notes.map((n) => n.text)).toEqual(["Left out: 2026-03-15, :00"]);
    expect(put("9:30 AM", "2:15 PM", "paste").raw).toBe("2:15 PM");
  });

  it("writes the whole time when the field is left", () => {
    expect(mask.settle?.("9")).toBe("9:00 AM");
    expect(mask.settle?.("half past")).toBe("half past");
    expect(mask.fromCanonical?.("21:30")).toBe("9:30 PM");
  });
});

describe("timeOptions", () => {
  const times = (...args: Parameters<typeof timeOptions>) => timeOptions(...args).map((o) => o.time);

  it("lists the day in half hours, inside the bounds", () => {
    expect(times(undefined, {})).toHaveLength(48);
    expect(times("hour", { min: "08:30", max: "11:00" })).toEqual(["09:00", "10:00", "11:00"]);
    expect(times("none", {})).toEqual([]);
    expect(times(["12:30", "08:00", "x", "08:00"], {})).toEqual(["08:00", "12:30"]);
  });

  it("follows the steps where no distance is named", () => {
    expect(times(undefined, { step: 20, max: "02:00" })).toEqual(["00:00", "00:40", "01:20", "02:00"]);
  });

  it("begins after a start, in round lengths, and goes on to the next day where allowed", () => {
    const day = timeOptions(undefined, { start: "09:10" });
    expect(day[0]).toEqual({ time: "09:40", minutes: 30, nextDay: false });
    expect(day.at(-1)?.time).toBe("23:40");
    const bounded = timeOptions("hour", { start: "22:00", allowNextDay: true, max: "02:00" });
    expect(bounded.map((o) => o.time)).toEqual(["23:00", "00:00", "01:00", "02:00"]);
    const night = timeOptions("hour", { start: "22:00", allowNextDay: true });
    expect(night.slice(0, 3)).toEqual([
      { time: "23:00", minutes: 60, nextDay: false },
      { time: "00:00", minutes: 120, nextDay: true },
      { time: "01:00", minutes: 180, nextDay: true },
    ]);
    expect(night.some((o) => o.time === "22:00")).toBe(false);
  });

  it("lists a night from its first time", () => {
    const night = { min: "22:00", max: "02:00" };
    const all = timeOptions("hour", night);
    expect(all.map((o) => o.time)).toEqual(["22:00", "23:00", "00:00", "01:00", "02:00"]);
    expect(all[openingIndex(all, { value: "", now: "14:20", ...night })]?.time).toBe("22:00");
    expect(all[openingIndex(all, { value: "00:30", now: "14:20", ...night })]?.time).toBe("00:00");
  });

  it("has nothing left where a day ends", () => {
    expect(times(undefined, { start: "23:30" })).toEqual([]);
  });

  it("opens at the value, else openAt, else after the start, else now", () => {
    const o = timeOptions("hour", {});
    const at = (x: Partial<Parameters<typeof openingIndex>[1]>) => o[openingIndex(o, { value: "", now: "14:20", ...x })]?.time;
    expect(at({ value: "09:10" })).toBe("09:00");
    expect(at({ openAt: "08:00" })).toBe("08:00");
    expect(at({})).toBe("14:00");
    const end = timeOptions("hour", { start: "09:00" });
    expect(openingIndex(end, { value: "", now: "14:20", start: "09:00" })).toBe(0);
    expect(openingIndex([], { value: "", now: "14:20" })).toBe(-1);
  });
});

describe("stepTime", () => {
  const now = "14:20";
  const to = (from: string | null, dir: 1 | -1, big: boolean, o: Partial<Parameters<typeof stepTime>[3]> = {}) =>
    stepTime(from, dir, big, { now, ...o });

  it("goes to the next quarter, the hour with a big step, and through midnight", () => {
    expect(to("09:07", 1, false)).toEqual({ time: "09:15", wall: null });
    expect(to("09:07", -1, false)?.time).toBe("09:00");
    expect(to("09:15", -1, false)?.time).toBe("09:00");
    expect(to("09:07", 1, true)?.time).toBe("10:07");
    expect(to("23:45", 1, false)?.time).toBe("00:00");
    expect(to("23:30", 1, true)?.time).toBe("00:30");
    expect(to("09:00", 1, true, { step: 25 })?.time).toBe("10:00");
    expect(to("09:00", 1, true, { step: 90 })?.time).toBe("10:30");
  });

  it("stops at the last mark inside the bounds and names the rule", () => {
    expect(to("17:50", 1, false, { max: "18:00" })).toEqual({ time: "18:00", wall: null });
    expect(to("18:00", 1, false, { max: "18:10" })).toEqual({ time: "18:00", wall: { rule: "max", time: "18:10" } });
    expect(to("17:30", 1, true, { max: "18:00" })?.time).toBe("18:00");
    expect(to("09:15", -1, false, { start: "09:00" })).toEqual({ time: "09:15", wall: { rule: "start", time: "09:00" } });
    expect(to("08:15", -1, false, { min: "08:10" })).toEqual({ time: "08:15", wall: { rule: "min", time: "08:10" } });
  });

  it("brings a refused time back among the allowed ones", () => {
    expect(to("07:00", 1, false, { min: "08:00" })?.time).toBe("08:00");
    expect(to("07:00", -1, false, { min: "08:00" })?.time).toBe("08:00");
    expect(to("08:00", 1, false, { start: "09:00" })?.time).toBe("09:15");
  });

  it("stays inside a night, and inside the bounds of an end on the next day", () => {
    const night = { min: "22:00", max: "06:00" };
    expect(to("23:45", 1, false, night)?.time).toBe("00:00");
    expect(to("06:00", 1, false, night)).toEqual({ time: "06:00", wall: { rule: "max", time: "06:00" } });
    expect(to("22:00", -1, false, night)).toEqual({ time: "22:00", wall: { rule: "min", time: "22:00" } });
    expect(to(null, 1, false, night)?.time).toBe("22:00");
    const end = { start: "22:00", allowNextDay: true, max: "06:00" };
    expect(to("22:45", 1, false, end)?.time).toBe("23:00");
    expect(to("23:45", 1, false, end)?.time).toBe("00:00");
    expect(to("22:15", -1, false, end)).toEqual({ time: "22:15", wall: { rule: "start", time: "22:00" } });
    expect(to("06:00", 1, false, end)).toEqual({ time: "06:00", wall: { rule: "max", time: "06:00" } });
  });

  it("starts an empty field on a mark: openAt, after the start, or now", () => {
    expect(to(null, 1, false)?.time).toBe("14:30");
    expect(to(null, 1, false, { openAt: "08:07" })?.time).toBe("08:15");
    expect(to(null, -1, false, { start: "09:00" })?.time).toBe("09:15");
    expect(to(null, 1, false, { min: "08:00", max: "12:00" })?.time).toBe("08:00");
    expect(to(null, 1, false, { start: "23:50" })).toBeNull();
  });
});

describe("lengthText", () => {
  it("has no comma between hours and minutes", () => {
    expect(lengthText(90, "en-US")).toMatch(/^1\Whr 30\Wmin$/);
    expect(lengthText(45, "de-DE")).toMatch(/^45\WMin\.$/);
  });
});
