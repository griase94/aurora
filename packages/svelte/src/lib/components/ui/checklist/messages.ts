/**
 * The checklist family: the words a precondition list says around the
 * caller's rows. English defaults; packs come through AuroraContext
 * (`useMessages(checklistMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";

export interface ChecklistMessages {
  /** Read before a satisfied row's label (screen readers only). */
  done: string;
  /** Read before a missing row's label (screen readers only). */
  missing: string;
  /** The fix link of a missing row when the row names no `fixLabel`. */
  fix: string;
}

export const checklistMessagesEn: ChecklistMessages = {
  done: "Done:",
  missing: "Missing:",
  fix: "Fill in",
};

/** The checklist family: its name and English defaults. */
export const checklistMessages = /* @__PURE__ */ defineFamily("checklist", checklistMessagesEn);
