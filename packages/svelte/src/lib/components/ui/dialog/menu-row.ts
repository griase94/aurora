/**
 * A `Dialog.Trigger` or `Dialog.Close` that is a row of a menu. Internal.
 */

const isRow = (el: EventTarget | null): el is HTMLElement =>
  el instanceof HTMLElement && el.matches('[role^="menuitem"]');

/**
 * Enter or Space on a row is its click, as the menu itself has it. bits-ui's
 * Trigger and Close act on the key and cancel it, so the row would never hear
 * of it and its menu would stay open over, or under, the dialog. True when the
 * key has had its answer here.
 */
export function pressRow(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || (e.key !== "Enter" && e.key !== " ") || !isRow(e.currentTarget)) return false;
  e.preventDefault();
  e.currentTarget.click();
  return true;
}

/** Where focus goes when the dialog that `trigger` opened closes: a row leaves with its menu, the menu's button stays. */
export function wayBack(trigger: HTMLElement | null, menuButton: HTMLElement | null | undefined): HTMLElement | null {
  return isRow(trigger) ? (menuButton ?? trigger) : trigger;
}
