/**
 * The bottomNav family: the words a BottomNav speaks beside the caller's
 * labels. English defaults; packs come through AuroraContext
 * (`useMessages(bottomNavMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";
import { plural } from "../../../locales/plural.js";

export interface BottomNavMessages {
  /** The navigation's accessible name when the caller passes no `aria-label`. */
  nav: string;
  /** The visible label of the More button. */
  more: string;
  /**
   * The accessible name of the More button. It starts with `label`, the
   * resolved visible label (WCAG 2.5.3), so an override of `more` carries
   * over. `current` is the label of the
   * current page when it lies behind More; `count` the summed badges of the
   * items behind More (0 when none waits). Each part is said only when present.
   */
  moreWith: (a: { label: string; current?: string; count: number }) => string;
  /**
   * Spoken after the label of a cell with a badge. `count` is the exact
   * number (the badge shows "99+" above 99); `meaning` is the item's
   * `badgeLabel`, which names the count itself ("3 overdue").
   */
  badge: (a: { count: number; meaning?: string }) => string;
}

export const bottomNavMessagesEn: BottomNavMessages = {
  nav: "Main",
  more: "More",
  moreWith: ({ label, current, count }) =>
    [
      label,
      current ? `current: ${current}` : "",
      count > 0
        ? plural("en", count, { one: "1 new", other: (n) => `${n} new` })
        : "",
    ]
      .filter(Boolean)
      .join(", "),
  badge: ({ count, meaning }) =>
    meaning ??
    plural("en", count, { one: "1 new item", other: (n) => `${n} new items` }),
};

/** The bottomNav family: its name and English defaults. */
export const bottomNavMessages = /* @__PURE__ */ defineFamily(
  "bottomNav",
  bottomNavMessagesEn,
);
