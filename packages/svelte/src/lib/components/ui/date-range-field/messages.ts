/**
 * The date range family: the names of the two fields and of the periods it
 * offers, what a wrong order is told, and what the calendar says about a day
 * of the period. Dates arrive written in the locale. English defaults; packs
 * come through AuroraContext.
 */
import { defineFamily } from "../../../locales/types.js";
import type { DateRangePresetName } from "./date-range-presets.js";

export interface DateRangeFieldMessages {
  /** The name of the pair for a screen reader. */
  label: string;
  /** The label of the first day. */
  from: string;
  /** The label of the last day. */
  to: string;
  /** Names the first day in its calendar. */
  start: string;
  /** Names the last day in its calendar. */
  end: string;
  /** What a day between the two is, read after its date. */
  inside: string;
  /** The last day lies before the first one. */
  beforeStart: (start: string) => string;
  /** Names the row of ready periods. */
  presetGroup: string;
  /** The ready periods. */
  presets: Readonly<Record<DateRangePresetName, string>>;
  /** Between the two days when a period is read out: "1 to 31 October 2026". */
  through: string;
}

export const dateRangeFieldMessagesEn: DateRangeFieldMessages = {
  label: "Period",
  from: "From",
  to: "To",
  start: "Start of the period",
  end: "End of the period",
  inside: "In the period",
  beforeStart: (start) => `This is before the start, ${start}.`,
  presetGroup: "Common periods",
  presets: {
    "this-month": "This month",
    "last-month": "Last month",
    "this-quarter": "This quarter",
    "last-quarter": "Last quarter",
    "this-year": "This year",
    "last-year": "Last year",
    "last-30-days": "Last 30 days",
    "next-30-days": "Next 30 days",
  },
  through: "to",
};

/** The date range family: its name and English defaults. */
export const dateRangeFieldMessages = /* @__PURE__ */ defineFamily(
  "dateRangeField",
  dateRangeFieldMessagesEn,
);
