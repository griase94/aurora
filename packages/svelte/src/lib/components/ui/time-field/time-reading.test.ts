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

  it("counts from the start, into the next day where that is allowed", () => {
    expect(readTime("1030", { ...de, start: "09:00" })).toMatchObject({ minutes: 90, nextDay: false, problem: null });
    expect(readTime("0600", { ...de, start: "23:00", allowNextDay: true })).toMatchObject({ minutes: 420, nextDay: true, problem: null });
    // Without AM or PM the end is the sooner time after the start.
    expect(readTime("3", { ...us, start: "14:00" }).time).toBe("15:00");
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
    const night = timeOptions("hour", { start: "22:00", allowNextDay: true });
    expect(night.slice(0, 3)).toEqual([
      { time: "23:00", minutes: 60, nextDay: false },
      { time: "00:00", minutes: 120, nextDay: true },
      { time: "01:00", minutes: 180, nextDay: true },
    ]);
    expect(night.some((o) => o.time === "22:00")).toBe(false);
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
  it("goes to the next quarter, the hour with a big step, and through midnight", () => {
    expect(stepTime("09:07", 1, false, { now })).toEqual({ time: "09:15", wall: null });
    expect(stepTime("09:07", -1, false, { now })).toEqual({ time: "09:00", wall: null });
    expect(stepTime("09:15", -1, false, { now })).toEqual({ time: "09:00", wall: null });
    expect(stepTime("09:07", 1, true, { now })).toEqual({ time: "10:07", wall: null });
    expect(stepTime("23:45", 1, false, { now })).toEqual({ time: "00:00", wall: null });
    expect(stepTime("09:00", 1, true, { now, step: 25 }).time).toBe("10:00");
  });
  it("stops at a bound", () => {
    expect(stepTime("17:50", 1, false, { now, max: "18:00" })).toEqual({ time: "18:00", wall: null });
    expect(stepTime("18:00", 1, false, { now, max: "18:00" })).toEqual({ time: "18:00", wall: "max" });
    expect(stepTime("09:01", -1, false, { now, start: "09:00" })).toEqual({ time: "09:01", wall: "start" });
  });
  it("starts an empty field at openAt, after the start, or now", () => {
    expect(stepTime(null, 1, false, { now }).time).toBe("14:30");
    expect(stepTime(null, 1, false, { now, openAt: "08:00" }).time).toBe("08:00");
    expect(stepTime(null, -1, false, { now, start: "09:00" }).time).toBe("09:15");
  });
});

describe("lengthText", () => {
  it("has no comma between hours and minutes", () => {
    expect(lengthText(90, "en-US")).toMatch(/^1\Whr 30\Wmin$/);
    expect(lengthText(45, "de-DE")).toMatch(/^45\WMin\.$/);
  });
});
