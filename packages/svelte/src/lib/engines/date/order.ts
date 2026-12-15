/**
 * The order and separator a locale writes a numeric date in: `15.03.2026`
 * (de-DE), `15/03/2026` (en-GB), `03/15/2026` (en-US), `2026-03-15` (sv-SE).
 *
 * Read from `Intl.DateTimeFormat#formatToParts`, so it is the runtime's own
 * answer for the locale, never a table of ours. Pure and server-safe.
 *
 * Only a locale WITH a region chooses the order: `en-US` is month first,
 * `en-GB` and `de-DE` day first. A bare language (`en`, `de`, the core's
 * default `en`) keeps day first with dots, the order every field had before:
 * Intl would read a bare `en` as US English and flip every app that never
 * named a region.
 */

/** Which group comes first in a numeric date. */
export type DateOrder = "dmy" | "mdy" | "ymd";

export interface DateDisplayOrder {
  order: DateOrder;
  /** The character between the groups (`.`, `/`, `-`). */
  separator: string;
}

/** Day first with dots: the order the engine has always used, and its default. */
export const DMY_DOT: DateDisplayOrder = Object.freeze({
  order: "dmy",
  separator: ".",
});

const cache = new Map<string, DateDisplayOrder>();

/** A day whose day, month and year differ in every digit count (15, 03, 2026). */
const PROBE = new Date(Date.UTC(2026, 2, 15));

/**
 * The order and separator of `locale`'s numeric date. Day first with dots
 * for a locale without a region (`en`, `de`) and for an invalid tag; give
 * the provider a region (`en-US`) to choose the order.
 */
export function dateOrderOf(locale: string | undefined): DateDisplayOrder {
  const key = locale ?? "";
  const hit = cache.get(key);
  if (hit) return hit;
  let result: DateDisplayOrder = DMY_DOT;
  try {
    if (!locale || !new Intl.Locale(locale).region) {
      cache.set(key, DMY_DOT);
      return DMY_DOT;
    }
    const parts = new Intl.DateTimeFormat(locale, {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "UTC",
    }).formatToParts(PROBE);
    const fields = parts
      .filter(
        (p) => p.type === "day" || p.type === "month" || p.type === "year",
      )
      .map((p) => p.type[0])
      .join("");
    // Arabic locales wrap the separator in bidi marks (U+200E, U+200F,
    // U+061C): they are not the separator a person types.
    const literal = parts
      .find((p) => p.type === "literal")
      ?.value.replace(/[\u200e\u200f\u061c]/g, "")
      .trim();
    const order: DateOrder | null =
      fields === "dmy" || fields === "mdy" || fields === "ymd" ? fields : null;
    if (order && literal) {
      result = Object.freeze({
        order,
        // A locale that writes `15. 03. 2026` keeps its dot. Nothing visible
        // left (only bidi marks): day first with dots, as unknown.
        separator: literal[0]!,
      });
    }
  } catch {
    // An invalid locale tag: the engine's own order.
  }
  cache.set(key, result);
  return result;
}
