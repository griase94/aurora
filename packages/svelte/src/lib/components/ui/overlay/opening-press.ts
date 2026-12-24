/**
 * Presses a modal surface must not take: the rest of the press that opened it,
 * and a tap on it while it still travels.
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
 * (Safari on iOS reports 1 for every tap). A finger that came down before the
 * surface was there never meant it either, so on a slow phone the time is the
 * press's own, not the moment the page got round to it.
 *
 * A finger also counts for nothing while the surface is on its way in: what it
 * came down on is not what stands there when it lifts, so a tap on „Keep"
 * would press „Discard". Only the grabber takes hold of a moving surface.
 *
 * A press elsewhere on a surface at rest, a click without a pointer (a key, a
 * screen reader, `element.click()`) and the first press after a pause always
 * work, however young the surface is; after its first second the run of the
 * opening press is over.
 *
 * With a mouse the count comes with `mousedown`: a control that acts on
 * `pointerdown` (a Select's list, a NumberField's step) still hears the
 * second press of a double click.
 */

import { motionDistance } from "./drag-dismiss.js";

/** Two touches closer than this, start to start, are one double tap (ms). */
const DOUBLE_TAP_MS = 700;
/** How far (px) the second touch of a double tap may land from the first. */
const DOUBLE_TAP_REACH = 48;
/** The opening press is over this long (ms) after the surface opened. */
const GUARDED_MS = 1000;
/** Nearer to its place than this (px) a surface counts as arrived. */
const ARRIVED_PX = 8;

/** The latest press, and when the run of presses it belongs to began. */
let press = { at: -Infinity, x: NaN, y: NaN, since: -Infinity, finger: false };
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
    press = { at: now, x: NaN, y: NaN, since: now, finger: false };
  }
  const opts = { capture: true, passive: true };
  document.addEventListener(
    "pointerdown",
    (e) => {
      // When the finger came down, also when a busy page hears of it late. An
      // event that a script made carries no such time.
      const at = e.isTrusted ? e.timeStamp : performance.now();
      const finger = e.pointerType === "touch" || e.pointerType === "pen";
      const goesOn =
        finger &&
        at - press.at < DOUBLE_TAP_MS &&
        // Not a number for a press nobody saw: it may have been here.
        !(Math.hypot(e.clientX - press.x, e.clientY - press.y) > DOUBLE_TAP_REACH);
      before = press.since;
      press = { at, x: e.clientX, y: e.clientY, since: goesOn ? before : at, finger };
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

/** The surface is on its way: a `translate` transition with a stretch to go. */
function travels(node: HTMLElement): boolean {
  // The transition first: an app's own `translate` on a surface is its rest.
  const moving = node.getAnimations?.().some((a) => (a as CSSTransition).transitionProperty === "translate");
  return !!moving && motionDistance(getComputedStyle(node), node) > ARRIVED_PX;
}

export interface OpeningPress {
  /** Guard the open surface `node`; returns the release. */
  hold(node: HTMLElement): () => void;
  /** The latest press was not meant for the surface: see the module comment. */
  goesOn(): boolean;
}

/** One per modal Content. Call during component initialisation. */
export function createOpeningPress(): OpeningPress {
  track();
  let opened = -Infinity;
  /** The press that came down before the surface stood. */
  let early: typeof press | undefined;
  /** The opening press is still on: held, or gone on from. */
  const opening = () =>
    press.since < press.at
      ? press.since <= opened
      : // A mouse's single click tells nothing: test tools send one that way.
        press.finger && press.at < opened;
  const goesOn = () => press === early || (opening() && performance.now() - opened < GUARDED_MS);

  return {
    goesOn,
    hold(node) {
      opened = performance.now();
      // When the surface stood: seen frame by frame, so that a tap from before
      // counts as one even where a busy page hears of it after the arrival.
      let stood = -Infinity;
      let frame = 0;
      const watch = () => {
        if (travels(node)) frame = requestAnimationFrame(watch);
        else stood = performance.now();
      };
      if (travels(node)) {
        stood = Infinity;
        frame = requestAnimationFrame(watch);
      }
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
      // On the document, after `track`: the finger may come down beside the
      // surface and lift on what has slid under it.
      const down = (e: PointerEvent) => {
        const grabbed = (e.target as Element | null)?.closest?.('[data-slot$="-grabber"]');
        if (press.finger && !grabbed && (press.at < Math.max(opened, stood) || travels(node))) early = press;
      };
      document.addEventListener("pointerdown", down, true);
      const heard = ["pointerdown", "mousedown", "pointerup", "click"] as const;
      for (const type of heard) node.addEventListener(type, pointer, true);
      node.addEventListener("keydown", key, true);
      return () => {
        cancelAnimationFrame(frame);
        document.removeEventListener("pointerdown", down, true);
        for (const type of heard) node.removeEventListener(type, pointer, true);
        node.removeEventListener("keydown", key, true);
      };
    },
  };
}
