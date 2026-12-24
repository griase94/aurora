/**
 * The rest of the press that opened a modal surface.
 *
 * A double tap on „Delete" opens the question with its first tap, and the
 * second lands on whatever the surface put under the finger: the act of a
 * docked dialog stands where the bar was, so the question is answered unread;
 * the scrim closes what has just opened. A held Enter or Space does the same,
 * once per repeat, to the control that took the focus.
 *
 * What counts is the press, never the clock alone: a press goes on from the
 * one before it when the browser says so (`detail` counts a mouse's clicks),
 * or when a finger or a pen comes down again at the same place at once
 * (Safari on iOS reports 1 for every tap). A press elsewhere, a click without
 * a pointer (a key, a screen reader, `element.click()`) and the first press
 * after a pause always work, however young the surface is; after its first
 * second every press does.
 *
 * With a mouse the count comes with `mousedown`: a control that acts on
 * `pointerdown` (a Select's list, a NumberField's step) still hears the
 * second press of a double click.
 */

/** Two touches closer than this are one double tap (ms). */
const DOUBLE_TAP_MS = 500;
/** How far (px) the second touch of a double tap may land from the first. */
const DOUBLE_TAP_REACH = 48;
/** The guard ends this long (ms) after the surface opened, whatever is pressed. */
const GUARDED_MS = 1000;

/** The latest press, and when the run of presses it belongs to began. */
let press = { at: -Infinity, x: NaN, y: NaN, since: -Infinity };
/** When the run before the latest press began. */
let before = -Infinity;
let wired = false;

function track(): void {
  if (wired || typeof document === "undefined") return;
  wired = true;
  // A surface that is mounted by the press that opens it (`{#if open}`) comes
  // too late to have seen that press: one that is still in effect counts.
  if (navigator.userActivation?.isActive) {
    const now = performance.now();
    press = { at: now, x: NaN, y: NaN, since: now };
  }
  const opts = { capture: true, passive: true };
  document.addEventListener(
    "pointerdown",
    (e) => {
      const at = performance.now();
      const goesOn =
        (e.pointerType === "touch" || e.pointerType === "pen") &&
        at - press.at < DOUBLE_TAP_MS &&
        // Not a number for a press nobody saw: it may have been here.
        !(Math.hypot(e.clientX - press.x, e.clientY - press.y) > DOUBLE_TAP_REACH);
      before = press.since;
      press = { at, x: e.clientX, y: e.clientY, since: goesOn ? before : at };
    },
    opts,
  );
  const counted = (e: MouseEvent) => {
    if (e.detail > 1) press.since = before;
  };
  document.addEventListener("mousedown", counted, opts);
  // A control that cancels its `pointerdown` gets no `mousedown`.
  document.addEventListener("click", counted, opts);
}

export interface OpeningPress {
  /** Guard the open surface `node`; returns the release. */
  hold(node: HTMLElement): () => void;
  /** The latest press is a further one of the run that opened the surface. */
  goesOn(): boolean;
}

/** One per modal Content. Call during component initialisation. */
export function createOpeningPress(): OpeningPress {
  track();
  let opened = -Infinity;
  const goesOn = () =>
    press.since < press.at && press.since <= opened && performance.now() - opened < GUARDED_MS;

  return {
    goesOn,
    hold(node) {
      opened = performance.now();
      let released = false;
      const swallow = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
      };
      const pointer = (e: MouseEvent) => {
        // A click without a pointer has no count.
        if (goesOn() && !(e.type === "click" && e.detail === 0)) swallow(e);
      };
      const key = (e: KeyboardEvent) => {
        if (!e.repeat) released = true;
        else if (!released && (e.key === "Enter" || e.key === " ")) swallow(e);
      };
      const heard = ["pointerdown", "mousedown", "pointerup", "click"] as const;
      for (const type of heard) node.addEventListener(type, pointer, true);
      node.addEventListener("keydown", key, true);
      return () => {
        for (const type of heard) node.removeEventListener(type, pointer, true);
        node.removeEventListener("keydown", key, true);
      };
    },
  };
}
