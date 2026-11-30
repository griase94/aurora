/**
 * The strings of the date field's chrome: the calendar, its sheet, the quick
 * chips, the plain digit field's hint, and the date engine's sentences
 * (`DateEngineMessages`: what a refused date says, on the client and on a
 * server that passes the same pack). Both engines speak them; the mask
 * engine (DateFieldCore, DatePicker, DateCalendar) reads them from here, so a
 * form on the mask engine never loads the smart engine's phrase grammar.
 * `smart-date.ts` spreads this pack into its own; the German one lives in
 * `locales/de/date.ts`.
 */

import { defineFamily } from "../../../locales/types.js";
import {
  DATE_ENGINE_MESSAGES_EN,
  type DateEngineMessages,
} from "../../../engines/date/input.js";

export interface DateChromeMessages extends DateEngineMessages {
  /**
   * The calendar grid's locale (weekday and month names). The grid reads the
   * context's `locale` now, so a de-AT app gets "Jänner" and an en-US app
   * its own weekday start; packs keep only words.
   *
   * @deprecated since 0.1, remove in 0.2: use the context's `locale` (`provideAurora({ locale })`).
   */
  locale: string;
  /** The calendar's name when the field has no label. */
  pickerLabel: string;
  /** Screen-reader hint of the plain digit field: dots are optional. */
  digitsHint: string;
  /** The format shown in the empty field, in the reader's letters (`DD.MM.YYYY`). */
  placeholder: string;
  /** The quick-pick chips. */
  quickLabel(key: "today" | "yesterday"): string;
  /** The calendar glyph's name. */
  openCalendar: string;
  /** The calendar's own controls. */
  prevMonth: string;
  nextMonth: string;
  monthSelect: string;
  yearSelect: string;
  /** The calendar foot's button that empties the field. */
  clearDate: string;
  /** Names the calendar dialog and titles the sheet: „Belegdatum wählen". */
  chooseDay(label: string): string;
  /** The sheet's subtitle naming the bounds, or undefined without bounds. */
  selectable(
    min: string | undefined,
    max: string | undefined,
    today: string,
  ): string | undefined;
}

/** `15 September 2026`: English sentences never show a German `15.09.2026`. */
export const dayEn = (() => {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
    return fmt.format(new Date(Date.UTC(y, m - 1, d)));
  };
})();

export const dateChromeMessagesEn: DateChromeMessages = {
  ...DATE_ENGINE_MESSAGES_EN,
  locale: "en-GB",
  pickerLabel: "Date",
  digitsHint: "Day, month, year – digits are enough, the field adds the dots.",
  placeholder: "DD.MM.YYYY",
  quickLabel: (key) => (key === "today" ? "Today" : "Yesterday"),
  openCalendar: "Open calendar",
  prevMonth: "Previous month",
  nextMonth: "Next month",
  monthSelect: "Month",
  yearSelect: "Year",
  clearDate: "Clear",
  chooseDay: (label) => `Choose ${label}`,
  selectable: (min, max, today) => {
    const parts: string[] = [];
    if (min) parts.push(`from ${dayEn(min)}`);
    if (max) parts.push(max === today ? "until today" : `until ${dayEn(max)}`);
    return parts.length ? `Selectable ${parts.join(", ")}.` : undefined;
  },
};

/** @deprecated since 0.1, remove in 0.2: use `dateChromeMessagesEn`. */
export const dateChromeEn = dateChromeMessagesEn;

/** The date chrome family: its name and English defaults. */
export const dateChromeMessages = /* @__PURE__ */ defineFamily("dateChrome", dateChromeMessagesEn);
