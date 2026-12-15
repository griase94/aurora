/**
 * Pull-down dismissal for a surface docked to the bottom edge (a docked
 * dialog; a bottom sheet once it adopts it). Attach it to the surface; a
 * drag arms only from the handle zone (`handle`, the grabber strip across
 * the header), never from the body, so a scroll gesture in a long form never
 * pulls the form away.
 *
 * - While the finger is down the surface follows it 1:1 (`translate`, with
 *   `transition: none`), downward only.
 * - A grab while the surface is still moving (mid-arrival, mid-settle) takes
 *   it from where the motion has it right now, so the finger interrupts the
 *   curve instead of snapping the surface to rest first.
 * - On release it dismisses (`reason: "drag"`) after 96 px of travel, or on a
 *   downward flick faster than 0.6 px/ms over at least 24 px; the surface then
 *   leaves from where the finger let go. Below that it settles back to rest
 *   on the overlay duration without passing it (no overshoot).
 * - While `pending` a press on the handle refuses (the caller plays the
 *   refuse motion) and nothing moves; while not `enabled` it is inert.
 */
import type { Attachment } from "svelte/attachments";

/** Travel past which a released drag dismisses. */
export const DRAG_DISMISS_PX = 96;
/** A downward flick faster than this (px/ms) dismisses below the travel... */
export const DRAG_FLICK_PX_PER_MS = 0.6;
/** ...once it has travelled at least this far. */
export const DRAG_FLICK_MIN_PX = 24;

/** Whether a drag released after `travel` px at `velocity` px/ms dismisses. */
export function dragCommits(travel: number, velocity: number): boolean {
  return (
    travel >= DRAG_DISMISS_PX || (travel >= DRAG_FLICK_MIN_PX && velocity > DRAG_FLICK_PX_PER_MS)
  );
}

/**
 * The block offset in px of a computed `translate` value (`none`, `0px 40px`,
 * `0 50%`); a percentage is of `height`. Never negative.
 */
export function translateY(value: string | null | undefined, height: number): number {
  if (!value || value === "none") return 0;
  const raw = value.trim().split(/\s+/)[1] ?? "0";
  const n = parseFloat(raw);
  const y = raw.endsWith("%") ? (n / 100) * height : n;
  return Number.isFinite(y) ? Math.max(0, y) : 0;
}

export interface DragDismissOptions {
  /** Where a drag may start: a selector the press target must sit in. */
  handle: string;
  /** Whether the drag is armed at all (docked, dismissible, not framed). */
  enabled: () => boolean;
  /** In flight: a press refuses instead of dragging. */
  pending: () => boolean;
  /** Play the refusal (the surface's refuse motion and announcement). */
  refuse: () => void;
  /** Ask to dismiss for `drag`; false when refused (the surface settles back). */
  dismiss: () => boolean;
}

/** Interactive controls inside the handle zone keep their own presses. */
const OWN_PRESS = "button, a[href], input, select, textarea, [contenteditable='true']";

/** The drag-to-dismiss attachment; see the module comment. */
export function dragDismiss(options: DragDismissOptions): Attachment<HTMLElement> {
  return (surface) => {
    let dragging = false;
    let pointer = -1;
    let startY = 0;
    let grabFrom = 0;
    let dragY = 0;
    let lastY = 0;
    let lastT = 0;
    let velocity = 0;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;

    const clear = () => {
      surface.style.removeProperty("translate");
      surface.style.removeProperty("transition");
      surface.removeAttribute("data-dragging");
    };

    function down(e: PointerEvent): void {
      if (e.button !== 0 || !(e.target instanceof Element)) return;
      const zone = e.target.closest(options.handle);
      if (!zone || !surface.contains(zone) || e.target.closest(OWN_PRESS)) return;
      if (!options.enabled()) return;
      if (options.pending()) {
        options.refuse();
        return;
      }
      clearTimeout(settleTimer);
      // Where the motion has the surface right now (0 at rest).
      grabFrom = translateY(getComputedStyle(surface).translate, surface.offsetHeight);
      dragging = true;
      pointer = e.pointerId;
      dragY = grabFrom;
      startY = e.clientY - grabFrom;
      lastY = e.clientY;
      // 0: no move sampled yet; the first move only records.
      lastT = 0;
      velocity = 0;
      surface.setAttribute("data-dragging", "");
      surface.style.setProperty("transition", "none");
      surface.style.setProperty("translate", `0 ${dragY}px`);
      try {
        (zone as HTMLElement).setPointerCapture?.(e.pointerId);
      } catch {
        // A synthetic pointer that is not active: the moves still bubble here.
      }
    }

    function move(e: PointerEvent): void {
      if (!dragging || e.pointerId !== pointer) return;
      const dt = e.timeStamp - lastT;
      // Two moves with real time between them make a velocity; a single
      // move never counts as a flick.
      if (dt > 0 && lastT > 0) velocity = (e.clientY - lastY) / dt;
      lastY = e.clientY;
      lastT = e.timeStamp;
      dragY = Math.max(0, e.clientY - startY);
      surface.style.setProperty("translate", `0 ${dragY}px`);
    }

    function up(e: PointerEvent): void {
      if (!dragging || e.pointerId !== pointer) return;
      dragging = false;
      pointer = -1;
      // The finger's travel decides, not the offset: a surface taken
      // mid-arrival sits far from rest, and a tap must not dismiss it.
      const travel = dragY - grabFrom;
      if (e.type !== "pointercancel" && dragCommits(travel, velocity) && options.dismiss()) {
        // Hand the position back to the stylesheet: its closed state is
        // off-screen, so the surface leaves from where the finger let go.
        clear();
        return;
      }
      // Settle back to rest from here, without passing it.
      surface.removeAttribute("data-dragging");
      surface.style.setProperty("transition", "translate var(--dur-overlay) var(--ease-out-expo)");
      surface.style.removeProperty("translate");
      settleTimer = setTimeout(() => {
        if (!dragging) surface.style.removeProperty("transition");
      }, 400);
    }

    surface.addEventListener("pointerdown", down);
    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerup", up);
    surface.addEventListener("pointercancel", up);
    return () => {
      clearTimeout(settleTimer);
      surface.removeEventListener("pointerdown", down);
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerup", up);
      surface.removeEventListener("pointercancel", up);
      clear();
    };
  };
}
