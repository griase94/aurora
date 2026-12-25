/**
 * The banner family: what kind of notice it is, in a word. The word names the
 * landmark and leads what is announced, so nobody needs the colour or the
 * glyph for it. English defaults; packs come through AuroraContext
 * (`useMessages(bannerMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";

export interface BannerMessages {
  /** The kind of every tone that does not warn. */
  bannerNotice: string;
  /** The kind of a `warn` banner. */
  bannerWarning: string;
  /** The kind of a `critical` banner. */
  bannerCritical: string;
  /** The kind and the words, for a screen reader: "Warning: You are offline". */
  bannerSays: (p: { kind: string; words: string }) => string;
  /** The name of the close button. */
  bannerDismiss: string;
}

export const bannerMessagesEn: BannerMessages = {
  bannerNotice: "Notice",
  bannerWarning: "Warning",
  bannerCritical: "Important",
  bannerSays: ({ kind, words }) => `${kind}: ${words}`,
  bannerDismiss: "Close notice",
};

/** The banner family: its name and English defaults. */
export const bannerMessages = /* @__PURE__ */ defineFamily(
  "banner",
  bannerMessagesEn,
);
