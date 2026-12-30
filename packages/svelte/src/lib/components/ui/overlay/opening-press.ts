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
 * A finger also counts for nothing while the surface is on its way in: it aims
 * at where a button was a moment ago, so a tap on „Keep" comes down on
 * „Discard", and to count for what it came down on would be no better. Only
 * the grabber takes hold of a moving surface. Over the last few pixels the
 * place is right and a press counts, for the control it came down on and for
 * no other: the surface may still move that control's edge from under the
 * finger, and another one there. A browser then sends the click to the other
 * control or (Safari on iOS) none, so the lift of the finger decides. A tap
 * where the surface neither is nor comes to rest aims at none of its parts: on
 * the page behind it closes the surface, on its way in as at rest. Not before
 * the first frame that shows the surface: until then the tap means the page.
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

import { motionOffset } from "./drag-dismiss.js";
import { trackKeys } from "./key-run.js";

/** Two touches closer than this, start to start, are one double tap (ms). */
const DOUBLE_TAP_MS = 700;
/** How far (px) the second touch of a double tap may land from the first. */
const DOUBLE_TAP_REACH = 48;
/** The opening press is over this long (ms) after the surface opened. */
const GUARDED_MS = 1000;
/** Nearer to its place than this (px) a surface counts as arrived. */
const ARRIVED_PX = 8;
/** A finger that lifts nearer than this (px) to where it came down has tapped. */
const TAP_REACH = 16;
/** A finger that stays down longer than this (ms) does not tap. */
const TAP_MS = 500;
/** What a tap presses. */
const PRESSABLE = 'a[href], button, input, label, select, summary, textarea, [role^="menuitem"]';
const pressable = (on: Element | null) => on?.closest<HTMLElement>(PRESSABLE) ?? null;

/** The latest press, and when the run of presses it belongs to began. */
let press = { at: -Infinity, x: NaN, y: NaN, since: -Infinity, finger: false };
/** When the run before the latest press began. */
let before = -Infinity;
/** The press whose click a control has had already. */
let spent: typeof press | undefined;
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
      const at = timeOf(e);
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
  // Here and not on the surface, which that click may have closed.
  document.addEventListener("click", (e) => press === spent && e.detail > 0 && swallow(e), true);
}

const swallow = (e: Event) => {
  e.preventDefault();
  e.stopPropagation();
};
/**
 * Click `control` as a pointer does (`detail` 1): a menu's trigger that has
 * acted on the press itself takes a click without a count for a key's.
 */
function tap(control: HTMLElement, { clientX, clientY }: MouseEvent): void {
  if (control.matches("input, select, textarea")) control.focus();
  control.dispatchEvent(
    new MouseEvent("click", { bubbles: true, cancelable: true, composed: true, detail: 1, clientX, clientY }),
  );
}
/** When it happened, also when a busy page hears of it late. An event that a script made carries no such time. */
const timeOf = (e: Event) => (e.isTrusted ? e.timeStamp : performance.now());

type Way = readonly [x: number, y: number];
/** How far (px) from its place a running `translate` transition has the surface. */
function wayLeft(node: HTMLElement): Way {
  // The transition first: an app's own `translate` on a surface is its rest.
  const moving = node.getAnimations?.().some((a) => (a as CSSTransition).transitionProperty === "translate");
  return moving ? motionOffset(getComputedStyle(node), node) : [0, 0];
}
const travels = (node: HTMLElement): boolean => Math.hypot(...wayLeft(node)) > ARRIVED_PX;
/** Whether a press is clear of the surface where it is, where it comes to rest and on the way between. */
function clearOf(node: HTMLElement, [x, y]: Way, { clientX, clientY }: MouseEvent): boolean {
  const { left, right, top, bottom } = node.getBoundingClientRect();
  return (
    clientX < left - Math.max(x, 0) ||
    clientX > right - Math.min(x, 0) ||
    clientY < top - Math.max(y, 0) ||
    clientY > bottom - Math.min(y, 0)
  );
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
  trackKeys();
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
      // And when a frame showed it first.
      let seen = opened;
      let frame = 0;
      const watch = () => {
        seen = Math.min(seen, performance.now());
        if (travels(node)) frame = requestAnimationFrame(watch);
        else stood = performance.now();
      };
      if (travels(node)) {
        seen = stood = Infinity;
        frame = requestAnimationFrame(watch);
      }
      let released = false;
      const pointer = (e: MouseEvent) => {
        // A click without a pointer has no count.
        if (goesOn() && !(e.type === "click" && e.detail === 0)) swallow(e);
      };
      const key = (e: KeyboardEvent) => {
        if (!e.repeat) released = true;
        else if (!released && (e.key === "Enter" || e.key === " ")) swallow(e);
      };
      /** A tap over the last few pixels: the control it came down on, if any. */
      let aimed: { control: HTMLElement | null } | null = null;
      const stayed = (e: MouseEvent) => Math.hypot(e.clientX - press.x, e.clientY - press.y) <= TAP_REACH;
      // On the document, after `track`: the finger may come down beside the
      // surface and lift on what has slid under it.
      const down = (e: PointerEvent) => {
        const on = e.target as Element | null;
        aimed = null;
        if (!press.finger || on?.closest?.('[data-slot$="-grabber"]')) return;
        const way = wayLeft(node);
        const left = Math.hypot(...way);
        const travelled = press.at < stood || left > ARRIVED_PX;
        // Judged as it begins: it may end after the opening press is over.
        if (goesOn() || press.at < seen || (travelled && !clearOf(node, way, e))) early = press;
        else if (left > 0) aimed = { control: pressable(on) };
      };
      // Something else stands under the finger as it lifts: the control has its
      // click from here, and the browser's own, which may follow, counts no more.
      const up = (e: PointerEvent) => {
        const control = aimed?.control;
        if (!control || !node.contains(control) || !stayed(e) || timeOf(e) - press.at > TAP_MS) return;
        if (control.contains(document.elementFromPoint(e.clientX, e.clientY))) return;
        aimed = null;
        tap(control, e);
        spent = press;
      };
      // Or as the browser looks for the target of its click, a moment later.
      const lands = (e: MouseEvent) => {
        if (!aimed || e.detail === 0) return;
        const { control } = aimed;
        aimed = null;
        const on = e.target as Element;
        const mine = node.contains(control);
        if (!stayed(e) || pressable(on) === control || !(mine || node.contains(on))) return;
        swallow(e);
        if (mine) tap(control!, e);
      };
      document.addEventListener("pointerdown", down, true);
      document.addEventListener("pointerup", up, true);
      document.addEventListener("click", lands, true);
      const heard = ["pointerdown", "mousedown", "pointerup", "click"] as const;
      for (const type of heard) node.addEventListener(type, pointer, true);
      node.addEventListener("keydown", key, true);
      return () => {
        cancelAnimationFrame(frame);
        document.removeEventListener("pointerdown", down, true);
        document.removeEventListener("pointerup", up, true);
        document.removeEventListener("click", lands, true);
        for (const type of heard) node.removeEventListener(type, pointer, true);
        node.removeEventListener("keydown", key, true);
      };
    },
  };
}
