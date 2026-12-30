/**
 * SelectionBarMessages: the three strings the core SelectionBar shows or
 * announces (toolkit rows-selection).
 *
 * Same pattern as FieldMessages (ui/field-messages): the core ships ENGLISH
 * defaults with no domain words, a product provides its own pack once near
 * its root, and a single bar can still override one string through its own
 * prop. Resolution, last wins: core default -> nearest provider -> prop.
 *
 *   provideAurora({ messages: de }); // `de` from `@aurora/svelte/locales/de`
 *
 * The reference app's pack lives in the product layer
 * (packages/svelte/src/lib/locales/de/selection-bar.ts), not here.
 */
import { defineFamily } from "../../../locales/types.js";
import { provideAurora, useMessages } from "../_shared/aurora-context.js";

export interface SelectionBarMessages {
  /** Accessible name of the bar (its role=group). */
  label: string;
  /**
   * The live count, announced politely on change. A function, because plural and word order differ.
   * The number comes first: a long phrase is cut at its end when room is short.
   */
  countLabel: (n: number) => string;
  /** Accessible name of the exit ✕. */
  exitLabel: string;
}

/** Core defaults: English, no domain words. */
export const selectionBarMessagesEn: SelectionBarMessages = {
  label: "Selection",
  countLabel: (n) => `${n} selected`,
  exitLabel: "Exit selection",
};

/** The selection-bar family: its name and English defaults (see `useMessages`). */
export const selectionBarMessages = defineFamily("selectionBar", selectionBarMessagesEn);

/**
 * Provide some keys of this family to every SelectionBar below the calling
 * component, over the packs above. Call during initialisation.
 *
 * @deprecated Use `provideAurora({ messages: { selectionBar: messages } })`.
 */
export function setSelectionBarMessages(
  messages: Partial<SelectionBarMessages>,
): SelectionBarMessages {
  provideAurora({ messages: { selectionBar: messages } });
  return getSelectionBarMessages();
}

/** The pack in effect here, live. Call during component initialisation. */
export function getSelectionBarMessages(): SelectionBarMessages {
  return useMessages(selectionBarMessages);
}
