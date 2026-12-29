/**
 * A menu's row that opens or closes a dialog: a `Dialog.Trigger`, a
 * `Dialog.Close` or one of the Sheet's around it, or the app's own `onSelect`.
 * Internal.
 */

const ROW = '[role^="menuitem"]';
const isRow = (el: unknown): el is HTMLElement => el instanceof HTMLElement && el.matches(ROW);

/**
 * Enter or Space on a row is its click, as the menu itself has it. bits-ui's
 * Trigger and Close act on the key and cancel it, so the row would never hear
 * of it and its menu would stay open beside the dialog. True when the key has
 * had its answer here.
 */
export function pressRow(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || (e.key !== "Enter" && e.key !== " ") || !isRow(e.currentTarget)) return false;
  e.preventDefault();
  e.currentTarget.click();
  return true;
}

/** A click on a row that is off does nothing, whoever stands around the row. True when it was one. */
export function refuseRow(e: MouseEvent): boolean {
  if (!isRow(e.currentTarget) || e.currentTarget.getAttribute("aria-disabled") !== "true") return false;
  e.preventDefault();
  return true;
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
  const menu = isRow(opener) ? opener.closest('[role="menu"]') : null;
  return (menu && buttons.get(menu)?.()) ?? null;
}
