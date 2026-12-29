/**
 * A menu's row that opens or closes a dialog: a `Dialog.Trigger`, a
 * `Dialog.Close` or one of the Sheet's around it, or the app's own `onSelect`.
 * Internal.
 */

const ROW = '[role^="menuitem"]';
/** Whether `el` is a row of a menu. */
export const isMenuRow = (el: unknown): el is HTMLElement => el instanceof HTMLElement && el.matches(ROW);

/**
 * Enter or Space on a row is its click. bits-ui's Trigger and Close act on
 * the key and cancel it, so the row would never hear of it and its menu would
 * stay open beside the dialog. True when the key has had its answer here.
 */
export function pressRow(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || (e.key !== "Enter" && e.key !== " ") || !isMenuRow(e.currentTarget)) return false;
  e.preventDefault();
  e.currentTarget.click();
  return true;
}

/** A click on a row that is off does nothing, whoever stands around the row. True when it was one. */
export function refuseRow(e: MouseEvent): boolean {
  if (!isMenuRow(e.currentTarget) || e.currentTarget.getAttribute("aria-disabled") !== "true") return false;
  e.preventDefault();
  return true;
}

/** Whether the row is going away with its menu: still in the page, no place to give focus to. */
export function rowLeaving(el: Element): boolean {
  // From above the row: its own state is that of the dialog it opens, or its tick.
  return isMenuRow(el) && !!el.parentElement?.closest('[data-state="closed"]');
}

const buttons = new WeakMap<Element, () => HTMLElement | null>();

/** The menu's own word on which button opened it. */
export function nameMenuButton(menu: Element, button: () => HTMLElement | null): void {
  buttons.set(menu, button);
}

/**
 * The button of the menu that `opener` is a row of. A row mostly leaves with
 * its menu, so a dialog it opened needs another way back; ask while it opens.
 */
export function menuButtonOf(opener: Element | null): HTMLElement | null {
  const menu = isMenuRow(opener) ? opener.closest('[role="menu"]') : null;
  return (menu && buttons.get(menu)?.()) ?? null;
}
