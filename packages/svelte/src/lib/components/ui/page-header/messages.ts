/**
 * The pageHeader family: the words a PageHeader speaks beside the caller's
 * title. English defaults; packs come through AuroraContext
 * (`useMessages(pageHeaderMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";
import { commonMessagesEn } from "../_shared/common-messages.js";

export interface PageHeaderMessages {
  /** The back link's text when `back.label` is empty. The common family's `back`. */
  back: string;
  /** The back link's accessible name; its visible text stays the label. */
  backTo: (a: { label: string }) => string;
}

export const pageHeaderMessagesEn: PageHeaderMessages = {
  back: commonMessagesEn.back,
  backTo: ({ label }) => `Back to ${label}`,
};

/** The pageHeader family: its name and English defaults. */
export const pageHeaderMessages = /* @__PURE__ */ defineFamily(
  "pageHeader",
  pageHeaderMessagesEn,
);
