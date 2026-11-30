/**
 * The reference app's German pack for the core SelectionBar (product layer).
 * Provide it once near the app root with setSelectionBarMessages().
 */
import type { SelectionBarMessages } from "../../components/ui/selection-bar/messages.js";

export const selectionBarMessagesDe: SelectionBarMessages = {
  label: "Auswahl",
  countLabel: (n) => `${n} ausgewählt`,
  exitLabel: "Auswahl beenden",
};
