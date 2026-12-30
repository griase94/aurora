/**
 * The disclosure family: what a row says while it waits. English defaults;
 * packs come through AuroraContext
 * (`useMessages(disclosureMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";

export interface DisclosureMessages {
  /** What stands for the content while it is on its way. */
  loading: string;
  /** What the spinner in the chevron's place says, as part of the row's name. */
  pending: string;
}

export const disclosureMessagesEn: DisclosureMessages = {
  loading: "Loading the details…",
  pending: "One moment…",
};

/** The disclosure family: its name and English defaults. */
export const disclosureMessages = /* @__PURE__ */ defineFamily(
  "disclosure",
  disclosureMessagesEn,
);
