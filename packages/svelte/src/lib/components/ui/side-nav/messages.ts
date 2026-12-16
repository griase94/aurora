/**
 * The sideNav family: the words a SideNav speaks beside the caller's labels.
 * English defaults; packs come through AuroraContext
 * (`useMessages(sideNavMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";
import { plural } from "../../../locales/plural.js";

export interface SideNavMessages {
  /** The navigation's accessible name when the caller passes no `aria-label`. */
  nav: string;
  /** The name of the button that shows or hides a linked parent's children. */
  toggleGroup: (a: { label: string }) => string;
  /** Spoken after the label of a link that opens in a new tab. */
  external: string;
  /**
   * Spoken after the label of an item with a badge. `count` is the exact
   * number (the badge shows "99+" above 99); `meaning` is the item's
   * `badgeLabel`, which names the count itself ("3 overdue").
   */
  badge: (a: { count: number; meaning?: string }) => string;
}

export const sideNavMessagesEn: SideNavMessages = {
  nav: "Main",
  toggleGroup: ({ label }) => `Show ${label} pages`,
  external: "(opens in a new tab)",
  badge: ({ count, meaning }) =>
    meaning ??
    plural("en", count, { one: "1 new item", other: (n) => `${n} new items` }),
};

/** The sideNav family: its name and English defaults. */
export const sideNavMessages = /* @__PURE__ */ defineFamily(
  "sideNav",
  sideNavMessagesEn,
);
