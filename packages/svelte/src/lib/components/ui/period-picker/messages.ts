/**
 * The period picker family. English defaults; packs come through AuroraContext.
 */
import type { PeriodUnit } from "../../../engines/date/period.js";
import { defineFamily } from "../../../locales/types.js";

export interface PeriodPickerMessages {
  /** Names the step back, and the button that turns to the year before. */
  previous: (a: { unit: PeriodUnit }) => string;
  /** Names the step forward, and the button that turns to the year after. */
  next: (a: { unit: PeriodUnit }) => string;
  /** The title of the list. */
  choose: (a: { unit: PeriodUnit }) => string;
  /** The way back to the period today is in. */
  current: (a: { unit: PeriodUnit }) => string;
  /** A quarter with its year. */
  quarter: (a: { quarter: string; year: string }) => string;
  /** A quarter in the list, under its year. */
  quarterShort: (a: { quarter: string }) => string;
  /** Why the step back is off at the start. */
  noEarlier: string;
  /** Why the step forward is off at the end. */
  noLater: string;
  /** The period today is in, as the list reads it out: "March 2026, this month". */
  withToday: (a: { period: string; unit: PeriodUnit }) => string;
  /** A period and how it stands, as it is read out: "March 2026, closed". */
  withStatus: (a: { period: string; status: string }) => string;
}

export const periodPickerMessagesEn: PeriodPickerMessages = {
  previous: ({ unit }) => `Previous ${unit}`,
  next: ({ unit }) => `Next ${unit}`,
  choose: ({ unit }) => `Choose a ${unit}`,
  current: ({ unit }) => `This ${unit}`,
  quarter: ({ quarter, year }) => `Q${quarter} ${year}`,
  quarterShort: ({ quarter }) => `Q${quarter}`,
  noEarlier: "No earlier period",
  noLater: "No later period",
  withToday: ({ period, unit }) => `${period}, this ${unit}`,
  withStatus: ({ period, status }) => `${period}, ${status}`,
};

/** The period picker family: its name and English defaults. */
export const periodPickerMessages = /* @__PURE__ */ defineFamily(
  "periodPicker",
  periodPickerMessagesEn,
);
