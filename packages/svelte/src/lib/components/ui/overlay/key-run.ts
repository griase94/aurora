/**
 * The key press that closes a surface ends there: what gets the focus back
 * does not hear the rest of it.
 *
 * Enter twice in a field saves with the first press; the dialog closes, focus
 * returns to the button that opened it, and the second Enter opened a new,
 * empty dialog. A held Enter does the same. So does a single one where the
 * field closes the dialog on `keydown`: focus is home before the browser gets
 * to that key's `keypress`, which is what presses a button.
 *
 * What counts is the press, as for the press that opens a surface: the same
 * key goes on while it is held, or when it comes down again at once. Another
 * key, another control, a pointer and the same key after a pause always work.
 * The pause counts from the moment the focus is back: a save may take two
 * seconds, and an Enter just after it still means the dialog. A press that is
 * refused does not start it again, so an impatient row of presses gets
 * through. What a person types into a text field is never taken: only an
 * Enter that would send its form.
 * Internal.
 */

/** A press of the closing key this soon after the focus came back belongs to it (ms). */
const RUN_MS = 500;
/** A key older than this did not close the surface: a timer did, or Back (ms). */
const SAVE_MS = 10_000;

/** The key of the latest press that counted; none once a pointer has pressed. */
let last = "";
let lastAt = -Infinity;
/** The key that is down. */
let held = "";
/** What got the focus back and when, until a press of its own is heard, and the key that closed. */
let home: Element | null = null;
let closing = "";
let since = -Infinity;
/** The key whose `keypress` and way up count no more: Firefox clicks on Space's. */
let spent = "";
let wired = false;

const presses = (key: string) => key === "Enter" || key === " ";

/** Inputs that a key presses instead of writing into them. */
const PRESSED = ["button", "checkbox", "color", "file", "image", "radio", "range", "reset", "submit"];

/** Whether `key` writes into `el` instead of pressing it. */
function writes(el: Element, key: string): boolean {
  if (el instanceof HTMLTextAreaElement || (el as HTMLElement).isContentEditable) return true;
  return key === " " && el instanceof HTMLInputElement && !PRESSED.includes(el.type);
}

/** Listen for keys. Call while a surface is set up: its closing press comes later. */
export function trackKeys(): void {
  if (wired || typeof document === "undefined") return;
  wired = true;
  document.addEventListener(
    "keydown",
    (e) => {
      const { key, repeat } = e;
      const at = e.isTrusted ? e.timeStamp : performance.now();
      const goesOn =
        e.target === home &&
        key === closing &&
        (repeat || (at - since < RUN_MS && !writes(home as Element, key)));
      held = key;
      if (!goesOn) {
        home = null;
        spent = "";
        last = key;
        lastAt = at;
        return;
      }
      spent = key;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );
  const pressed = () => {
    last = "";
    home = null;
  };
  document.addEventListener("pointerdown", pressed, { capture: true, passive: true });
  // Only the browser's own press is held back here: a listener may count keys.
  const rest = (e: KeyboardEvent) => {
    if (e.key === spent && e.target === home) e.preventDefault();
  };
  document.addEventListener("keypress", rest, true);
  document.addEventListener(
    "keyup",
    (e) => {
      rest(e);
      held = spent = "";
    },
    true,
  );
}

/** `target` has the focus back from a surface that closed. */
export function focusCameHome(target: Element): void {
  const now = performance.now();
  if (!presses(last) || now - lastAt > SAVE_MS) return;
  home = target;
  closing = last;
  since = now;
  if (held === last) spent = held;
}
