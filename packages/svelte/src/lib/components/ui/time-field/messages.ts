/**
 * The time field's words: what it reads beyond digits, what it says about a
 * time it does not take, and the names of its two buttons. Every time and
 * duration arrives written for the reader. English defaults; packs come
 * through AuroraContext.
 */
import type { TimeWords } from "../../../engines/date/time.js";
import { defineFamily } from "../../../locales/types.js";

export interface TimeFieldMessages {
  /** The words the field reads, beside digits and the locale's own AM and PM. */
  words: TimeWords;
  /** In the empty field: how a time is typed. */
  placeholder: string;
  /** For a screen reader: how little has to be typed. */
  typingHint: string;
  /** The button that opens the list of times, and the list where the field has no name. */
  chooseTime: string;
  /** The button that switches the half of the day on a phone; `now` is what it shows. */
  switchPeriod: (p: { now: string; next: string }) => string;
  /** The time is before the first one allowed. */
  notBefore: (time: string) => string;
  /** The time is after the last one allowed. */
  notAfter: (time: string) => string;
  /** An end that is not later than its start. */
  afterStart: (start: string) => string;
  /** The times allowed, `step` being a duration: "In steps of 15 min". */
  inSteps: (step: string) => string;
  /** In the list's place where the rules leave no time to offer. */
  noTimes: string;
  /** Before the times offered in place of one that does not exist. */
  meant: string;
  /** The offers in one sentence, for a screen reader. */
  offers: (p: { lead: string; times: string[] }) => string;
  /** 25:00, 9:75. */
  noSuchTime: string;
  /** A text that names no time. */
  notRead: string;
  /** A character no time holds. */
  onlyTimes: string;
  /** One more digit after a whole time. */
  alreadyWhole: string;
  /** What a paste held beside the time: a date, the seconds. */
  leftOut: (text: string) => string;
  /** An end on the day after the start. */
  nextDay: string;
}

export const timeFieldMessagesEn: TimeFieldMessages = {
  words: {
    noon: ["noon", "midday"],
    midnight: ["midnight"],
    am: ["a.m."],
    pm: ["p.m."],
    hourSuffix: ["o'clock", "h", "hrs"],
  },
  placeholder: "e.g. 930",
  typingHint: "Digits are enough: 930 is 9:30.",
  chooseTime: "Choose a time",
  switchPeriod: ({ now, next }) => `${now}, switch to ${next}`,
  notBefore: (time) => `Not before ${time}.`,
  notAfter: (time) => `Not after ${time}.`,
  afterStart: (start) => `Has to be after ${start}.`,
  inSteps: (step) => `In steps of ${step}`,
  noTimes: "No times to offer. Type one instead.",
  meant: "Did you mean",
  offers: ({ lead, times }) => `${lead}: ${times.join(" or ")}?`,
  noSuchTime: "There is no such time.",
  notRead: "Not a time yet. Try 930 or 9:30.",
  onlyTimes: "Only a time fits here.",
  alreadyWhole: "The time is complete.",
  leftOut: (text) => `Left out: ${text}`,
  nextDay: "next day",
};

/** The time field's family: its name and English defaults. */
export const timeFieldMessages = /* @__PURE__ */ defineFamily("timeField", timeFieldMessagesEn);
