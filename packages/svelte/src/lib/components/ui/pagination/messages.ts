/**
 * The pagination family. English defaults; packs come through AuroraContext.
 */
import { defineFamily } from "../../../locales/types.js";

export interface PaginationMessages {
  /** The navigation landmark's name. */
  label: string;
  previous: string;
  next: string;
  /**
   * The position: "1–25 of 118", in three runs [before, the range, after],
   * so a language can put the whole first ("118件中 1～25"). `range` and
   * `total` come formatted in the context's locale; the component sets the
   * range in its own direction-isolated, emphasised run.
   */
  range: (a: { range: string; total: string }) => readonly [string, string, string];
}

export const paginationMessagesEn: PaginationMessages = {
  label: "Pagination",
  previous: "Previous",
  next: "Next",
  range: ({ range, total }) => ["", range, ` of ${total}`],
};

/** The pagination family: its name and English defaults. */
export const paginationMessages = /* @__PURE__ */ defineFamily("pagination", paginationMessagesEn);
