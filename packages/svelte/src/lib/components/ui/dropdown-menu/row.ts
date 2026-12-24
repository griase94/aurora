/** What the menu's rows (Item, RadioItem, CheckboxItem) have in common. Internal. */
import type { Component } from "svelte";
import type { KbdKey, KbdPlatform } from "../kbd/index.js";
import { keyShortcuts } from "../tooltip/keyshortcuts.js";

export interface DropdownMenuRowProps {
  /**
   * An icon before the label, drawn at 16 px, in a sheet at 20 px. As soon as
   * one row of a menu has one, the labels of all its rows start in the same column.
   */
  icon?: Component;
  /**
   * A second line under the label: what the action does, or why it is off.
   * A screen reader reads it as the row's description, not as part of its name.
   */
  description?: string;
  /**
   * The keys that do the same without the menu, shown at the end of the row
   * and set as `aria-keyshortcuts`; hidden where a finger is the main pointer.
   * The menu only shows them: the app listens for the keys.
   */
  shortcut?: KbdKey[];
}

interface Names {
  "aria-label"?: string | null | undefined;
  "aria-labelledby"?: string | null | undefined;
  "aria-describedby"?: string | null | undefined;
  "aria-keyshortcuts"?: string | null | undefined;
}

/** The ids of a row's two lines, from the row's `$props.id()`. */
export const rowIds = (uid: string) => ({
  label: `${uid}-label`,
  description: `${uid}-description`,
});

/**
 * A row that is off and says why (`disabled` with a `description`) stays
 * within reach of the arrow keys and the typeahead, so the reason is heard.
 * bits-ui skips every row it disables itself: such a row is not disabled
 * there, carries these attributes and does nothing when chosen.
 */
export const LOCKED = { "aria-disabled": "true", "data-locked": "" } as const;
/** What a locked row hands to bits-ui: nothing is chosen and the menu stays open. */
export const REFUSE = {
  disabled: false,
  onSelect: (event: Event): void => event.preventDefault(),
};

/**
 * The row's name, description and keys. With a second line the name is the
 * label alone; what the caller names itself stays.
 */
export function rowAria(
  uid: string,
  { description, shortcut }: Pick<DropdownMenuRowProps, "description" | "shortcut">,
  own: Names,
  platform: KbdPlatform,
): Record<string, string | undefined> {
  const ids = rowIds(uid);
  const named = own["aria-label"] || own["aria-labelledby"];
  return {
    "aria-labelledby":
      own["aria-labelledby"] ?? (description && !named ? ids.label : undefined),
    "aria-describedby":
      [own["aria-describedby"], description && ids.description]
        .filter(Boolean)
        .join(" ") || undefined,
    "aria-keyshortcuts":
      own["aria-keyshortcuts"] ??
      (shortcut?.length ? keyShortcuts(shortcut, platform) : undefined),
  };
}
