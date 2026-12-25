/**
 * The rest of a key press that closed a surface does not press the control
 * that gets the focus back.
 *
 * Enter twice in a field saves with the first press; the dialog closes, focus
 * returns to the button that opened it, and the second Enter opened a new,
 * empty dialog. A held Enter does the same.
 *
 * What counts is the press, as for the press that opens a surface: the same
 * key goes on while it is held, or when it comes down again at once. Another
 * key, a pointer and the same key after a pause always work.
 * Internal.
 */

/** Two presses of one key closer than this, start to start, are one (ms). */
const RUN_MS = 500;

let last = { key: "", at: -Infinity };
/** What got the focus back, until another press is heard. */
let home: Element | null = null;
/** The key whose way up counts no more either: Firefox clicks on Space's. */
let down = "";
let wired = false;

const swallow = (e: Event) => {
  e.preventDefault();
  e.stopPropagation();
};

/** Listen for keys. Call while a surface is set up: its closing press comes later. */
export function trackKeys(): void {
  if (wired || typeof document === "undefined") return;
  wired = true;
  document.addEventListener(
    "keydown",
    (e) => {
      const { key } = e;
      const at = e.isTrusted ? e.timeStamp : performance.now();
      const goesOn = key === last.key && (e.repeat || at - last.at < RUN_MS);
      last = { key, at };
      if (!goesOn || (key !== "Enter" && key !== " ")) home = null;
      if (!home || e.target !== home) return;
      down = key;
      swallow(e);
    },
    true,
  );
  document.addEventListener(
    "keyup",
    (e) => {
      if (e.key !== down) return;
      down = "";
      swallow(e);
    },
    true,
  );
}

/** `target` has the focus back from a surface that closed. */
export function focusCameHome(target: Element): void {
  home = target;
}
