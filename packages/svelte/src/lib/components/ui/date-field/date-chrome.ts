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
import type { DateDisplayOrder } from "../../../engines/date/order.js";
import type { DateQuickName } from "./quick-picks.js";

/** The reader's letters for the three groups of an empty date field. */
export interface DatePlaceholderLetters {
  day: string;
  month: string;
  year: string;
}

export interface DateChromeMessages extends DateEngineMessages {
  /**
   * The calendar grid's locale (weekday and month names). The grid reads the
   * context's `locale` now, so a de-AT app gets "Jänner" and an en-US app
   * its own weekday start; packs keep only words.
   *
   * @deprecated Use the context's `locale` (`provideAurora({ locale })`).
   */
  locale: string;
  /** The calendar's name when the field has no label. */
  pickerLabel: string;
  /** Screen-reader hint of the plain digit field: dots are optional. */
  digitsHint: string;
  /**
   * A fixed format for the empty field. Leave it unset: the field builds it
   * from `placeholderLetters` in the order of the context's locale
   * (`DD/MM/YYYY` in en-GB, `MM/DD/YYYY` in en-US). Set, it wins.
   */
  placeholder?: string;
  /** The reader's letters for day, month and year (`DD`, `MM`, `YYYY`). */
  placeholderLetters: DatePlaceholderLetters;
  /** The quick-pick chips. */
  quickLabel(key: DateQuickName): string;
  /** Names the row of quick picks for a screen reader. */
  quickGroup: string;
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
  // Unset, but listed: a context view exposes only the keys of this pack, so
  // an app pack's own `placeholder` reaches the field.
  placeholder: undefined,
  placeholderLetters: { day: "DD", month: "MM", year: "YYYY" },
  quickLabel: (key) => ({ today: "Today", yesterday: "Yesterday", tomorrow: "Tomorrow" })[key],
  quickGroup: "Quick picks",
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

/** @deprecated Use `dateChromeMessagesEn`. */
export const dateChromeEn = dateChromeMessagesEn;

/** The date chrome family: its name and English defaults. */
export const dateChromeMessages = /* @__PURE__ */ defineFamily("dateChrome", dateChromeMessagesEn);

/**
 * The empty field's format: the pack's own `placeholder` when it sets one,
 * else its letters in the locale's order (`MM/DD/YYYY` for en-US).
 */
export function datePlaceholder(
  messages: Pick<DateChromeMessages, "placeholder" | "placeholderLetters">,
  order: DateDisplayOrder,
): string {
  if (messages.placeholder) return messages.placeholder;
  const { day, month, year } = messages.placeholderLetters;
  // A year-first locale types day first with dots for now (the digit grammar).
  if (order.order === "mdy") return [month, day, year].join(order.separator);
  if (order.order === "ymd") return [day, month, year].join(".");
  return [day, month, year].join(order.separator);
}
