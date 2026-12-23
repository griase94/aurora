/**
 * The pageShell family: the words a PageShell speaks beside the caller's
 * content. English defaults; packs come through AuroraContext
 * (`useMessages(pageShellMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";

export interface PageShellMessages {
  /** The local-nav disclosure's text when the caller passes no `navLabel`. */
  navToggle: string;
}

export const pageShellMessagesEn: PageShellMessages = {
  navToggle: "Sections",
};

/** The pageShell family: its name and English defaults. */
export const pageShellMessages = /* @__PURE__ */ defineFamily(
  "pageShell",
  pageShellMessagesEn,
);
