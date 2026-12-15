/**
 * The clock a locale writes times in, apart from the rest of the time module
 * so the context (which needs only this) does not bundle the time grammar.
 * The one source for the context's default and for the date engine: both read
 * what `Intl.DateTimeFormat` shows by default, which is what every time text
 * in an app is produced with, so a time field and a formatted instant agree.
 */

/** 12: the day in two halves with day-period words; 24: 00 to 23. */
export type HourCycle = 12 | 24;

/**
 * The hour cycle `locale` writes times in: en-US 12, de-DE 24, ko-KR 12,
 * ja-JP 24. Read from what `Intl.DateTimeFormat` resolves for a numeric hour
 * (so an explicit `-u-hc-` extension counts); h11 and h12 are both 12. An
 * invalid locale, or a runtime that resolves no cycle, is 24.
 */
export function hourCycleOf(locale: string): HourCycle {
  try {
    const named = new Intl.DateTimeFormat(locale, {
      hour: "numeric",
    }).resolvedOptions().hourCycle;
    return named === "h11" || named === "h12" ? 12 : 24;
  } catch {
    return 24;
  }
}
