// What counts as a page hotkey, shared by the page (App.svelte runs them) and
// a frame (which only forwards them: a frame never runs one itself, so it can
// neither flip the theme behind the page's back nor lose its own keys).

/** The single keys the page handles. */
const SINGLE = new Set(["/", "?", "n", "N", "i", "I", "x", "X", "a", "A"]);

/** A text field has the key: it is typing, not a shortcut. */
export function typing(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    el.isContentEditable
  );
}

/** Inside an open widget (a date picker's popover, a menu, a listbox) a letter belongs to it. */
export function inWidget(e: KeyboardEvent): boolean {
  const el = e.target as Element | null;
  return !!el?.closest?.(
    '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="combobox"], [role="grid"]',
  );
}

/** ⌘K or Ctrl K: the palette, whatever has focus. */
export function isPaletteKey(e: {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  meta?: boolean;
  ctrl?: boolean;
}): boolean {
  return (
    (!!(e.metaKey ?? e.meta) || !!(e.ctrlKey ?? e.ctrl)) &&
    e.key.toLowerCase() === "k"
  );
}

/**
 * Whether a key pressed in a frame is one the page runs. ⌘K always; a single
 * key only when no field or widget in the frame has it, and the single-key
 * shortcuts are on (WCAG 2.1.4: the viewer can turn them off).
 */
export function framePageKey(e: KeyboardEvent, singleKeys: boolean): boolean {
  if (isPaletteKey(e)) return true;
  if (!singleKeys || e.metaKey || e.ctrlKey || e.altKey) return false;
  return SINGLE.has(e.key) && !typing(e) && !inWidget(e);
}
