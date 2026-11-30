/**
 * A read-only smart field takes no focus from a pointer, and a click into it
 * runs none of the smart checks (an owner decision, 02.11.2026).
 *
 * What stays, and why:
 *
 *  - **Keyboard focus.** Tab still reaches a read-only field: a screen
 *    reader announces it as read-only with its label, and a keyboard user
 *    selects and copies the value (⌘A, ⌘C) — an IBAN or an address is the
 *    value people copy. Nothing runs on that focus (SmartField skips its
 *    engine), so it is the native read-only field.
 *  - **Copy by pointer.** A double-click selects the whole value for
 *    copying; that is the one press that focuses, because it asks to.
 *
 * A press on the field, on its label or on the shell around it lands
 * nowhere: no caret, no focus ring, no line. The press is told from a Tab by
 * the last input event before the focus (a pointer press, or a key).
 */

let lastPointer = Number.NEGATIVE_INFINITY;
let lastKey = Number.NEGATIVE_INFINITY;
let watching = false;

function watch(): void {
  if (watching || typeof document === "undefined") return;
  watching = true;
  const at = () =>
    typeof performance !== "undefined" ? performance.now() : Date.now();
  document.addEventListener("pointerdown", () => (lastPointer = at()), true);
  document.addEventListener("mousedown", () => (lastPointer = at()), true);
  document.addEventListener("keydown", () => (lastKey = at()), true);
}

/** The focus arriving now follows a pointer press, not a key (Tab, a shortcut). */
export function focusFromPointer(): boolean {
  return lastPointer > lastKey;
}

/**
 * Svelte action on a smart field's input: while `on` (read-only and not
 * disabled), a pointer press neither focuses it nor places a caret, a
 * focus that a press brought (a label click) is given back at once, and a
 * double-click selects the value to copy.
 */
export function readonlyPointer(node: HTMLInputElement, on: boolean) {
  watch();
  let active = on;
  let copying = false;
  const press = (e: MouseEvent) => {
    if (active) e.preventDefault();
  };
  const focus = () => {
    if (active && !copying && focusFromPointer()) node.blur();
  };
  const copy = () => {
    if (!active) return;
    copying = true;
    node.focus({ preventScroll: true });
    node.select();
    copying = false;
  };
  node.addEventListener("mousedown", press);
  node.addEventListener("focus", focus);
  node.addEventListener("dblclick", copy);
  return {
    update(next: boolean) {
      active = next;
    },
    destroy() {
      node.removeEventListener("mousedown", press);
      node.removeEventListener("focus", focus);
      node.removeEventListener("dblclick", copy);
    },
  };
}
