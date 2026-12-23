/**
 * The confirm family: what InlineConfirm and ConfirmDialog say while they
 * wait for a second yes. English defaults; packs come through AuroraContext.
 */
import { defineFamily } from "../../../locales/types.js";

export interface ConfirmMessages {
  /**
   * InlineConfirm's armed label, from the action's own label ("Delete" ->
   * "Delete?"). The pack builds the question, so its grammar stays out of
   * the component.
   */
  armed: (label: string) => string;
  /** ConfirmDialog: the label of the field the phrase is typed into. */
  typeToConfirm: string;
  /**
   * ConfirmDialog: the hint under that field, split around the phrase the
   * component shows in its own type: [before, after].
   */
  typeExactly: (phrase: string) => readonly [string, string];
  /** ConfirmDialog: the act failed and nobody said why, so its outcome is unknown. */
  failed: string;
}

export const confirmMessagesEn: ConfirmMessages = {
  armed: (label) => `${label}?`,
  typeToConfirm: "Type to confirm",
  typeExactly: () => ["Type “", "” exactly as shown."],
  failed: "We can’t tell whether that worked. Reload the page and check before you try again.",
};

/** The confirm family: its name and English defaults. */
export const confirmMessages = /* @__PURE__ */ defineFamily("confirm", confirmMessagesEn);
