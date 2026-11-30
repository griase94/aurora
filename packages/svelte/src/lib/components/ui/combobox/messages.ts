/**
 * The picker family: the defaults of Combobox and the removable filter chip.
 * English defaults; packs come through AuroraContext.
 */
import { defineFamily } from "../../../locales/types.js";

export interface PickerMessages {
  /** The trigger's text while nothing is chosen. */
  placeholder: string;
  /** The search field's placeholder. */
  search: string;
  /** The list's text when the search matches nothing. */
  empty: string;
  /** A removable chip's remove button: "Remove Status: Open", or "Remove Status" without a value. */
  remove: (a: { label: string; value?: string }) => string;
}

export const pickerMessagesEn: PickerMessages = {
  placeholder: "Select…",
  search: "Search…",
  empty: "No matches",
  remove: ({ label, value }) => (value ? `Remove ${label}: ${value}` : `Remove ${label}`),
};

/** The picker family: its name and English defaults. */
export const pickerMessages = /* @__PURE__ */ defineFamily("picker", pickerMessagesEn);
