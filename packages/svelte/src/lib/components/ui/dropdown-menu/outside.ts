import { getAllContexts, setContext } from "svelte";

/**
 * A menu's rows are written outside the Sheet that shows them. A Sheet is a
 * dialog of its own, so a `Dialog.Trigger` or `Dialog.Close` around a row
 * would open or close the menu's sheet instead of the dialog it was written
 * in. This hands the rows what the Sheet's Root covers up.
 *
 * Told by what changes between outside and right below the Root, not by name:
 * bits-ui keeps the key of its own to itself. What the Sheet's Content
 * provides (where a nested surface goes) stays.
 *
 * Call during component initialisation, outside the Sheet.
 */
export function outsideContexts() {
  const outside = new Map(getAllContexts());
  const covered = new Set<unknown>();
  return {
    /** Right below the Sheet's Root, during initialisation. */
    note(): void {
      for (const [key, value] of getAllContexts())
        if (outside.has(key) && outside.get(key) !== value) covered.add(key);
    },
    /** Around the rows, during initialisation. */
    restore(): void {
      for (const key of covered) setContext(key, outside.get(key));
    },
  };
}
