/**
 * Layout that waits for the finger.
 *
 * A field that is left says what is wrong at once, and a row may appear or go
 * under it. The leave falls between the press and the release of the button
 * the person is pressing („Save"): a page that moves then puts something else
 * under the pointer, and the click is lost. `afterPress` runs the change now,
 * or right after the click when a pointer is down.
 */
let pressed = false;
let wired = false;
const waiting = new Set<() => void>();

function flush() {
  if (pressed) return;
  const due = [...waiting];
  waiting.clear();
  for (const run of due) run();
}

/** Starts listening for presses; call it once the page is alive (an effect). */
export function trackPress(): void {
  if (wired || typeof document === "undefined") return;
  wired = true;
  const down = (e: PointerEvent) => {
    // A second button opens a menu, and its release may never come.
    if (!(e.button > 0)) pressed = true;
  };
  // The click follows the release in the same task; a timer runs after it.
  const up = () => {
    pressed = false;
    if (waiting.size) setTimeout(flush, 0);
  };
  const opts = { capture: true, passive: true };
  document.addEventListener("pointerdown", down, opts);
  document.addEventListener("pointerup", up, opts);
  document.addEventListener("pointercancel", up, opts);
  // A release somebody swallowed (a native list, a drag out of the page) ends
  // with the next key or the next move without a button.
  document.addEventListener("keydown", () => pressed && up(), opts);
  document.addEventListener("pointermove", (e) => pressed && e.buttons === 0 && up(), opts);
  // The page itself loses focus. Not in the capture phase: there the blur of
  // the field that is being left arrives too, and that is the press's own.
  window.addEventListener("blur", up, { passive: true });
}

/** Runs `change` now, or after the press in flight. Returns its cancel. */
export function afterPress(change: () => void): () => void {
  if (!pressed) {
    change();
    return () => {};
  }
  waiting.add(change);
  return () => waiting.delete(change);
}
