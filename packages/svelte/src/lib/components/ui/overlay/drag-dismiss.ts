/**
 * Pull-down dismissal for a surface docked to the bottom edge (a docked
 * dialog; a bottom sheet once it adopts it). Attach it to the surface; a
 * drag arms only from the handle zone (`handle`, the grabber strip across
 * the header), never from the body, so a scroll gesture in a long form never
 * pulls the form away.
 *
 * - While the finger is down the surface follows it 1:1 (`translate`, with
 *   `transition: none`), downward only. A mouse press does not select text
 *   or move focus.
 * - A grab while the surface is still moving (mid-arrival, mid-settle) takes
 *   it from where the motion has it right now, so the finger interrupts the
 *   curve instead of snapping the surface to rest first.
 * - On release it dismisses (`reason: "drag"`) after 96 px of travel, or on a
 *   downward flick faster than 0.6 px/ms over at least 24 px; the velocity is
 *   the finger's over its last 100 ms, and 0 once it has held still for
 *   80 ms. The surface then leaves from where the finger let go. Below that
 *   it settles back to rest on the overlay duration without passing it (no
 *   overshoot); under reduced motion it returns at once.
 * - A cancelled pointer, or one whose capture is lost, settles back and never
 *   dismisses. A close during the drag (Esc, `open = false`) ends it and
 *   hands the surface to its exit.
 * - While `pending` a press on the handle refuses (the caller plays the
 *   refuse motion) and nothing moves; while not `enabled` it is inert.
 * - While it `resists` a pull never dismisses: the surface gives way by at
 *   most 24 px, less the further the finger goes, and settles back on release.
 *   Under reduced motion the pull is ignored.
 */
import type { Attachment } from "svelte/attachments";

/** Travel past which a released drag dismisses. */
export const DRAG_DISMISS_PX = 96;
/** A downward flick faster than this (px/ms) dismisses below the travel... */
export const DRAG_FLICK_PX_PER_MS = 0.6;
/** ...once it has travelled at least this far. */
export const DRAG_FLICK_MIN_PX = 24;
/** The velocity is measured over the moves of this last stretch (ms)... */
export const DRAG_VELOCITY_WINDOW_MS = 100;
/** ...and is 0 when the last move is older than this at release (ms). */
export const DRAG_VELOCITY_STALE_MS = 80;

/** Whether a drag released after `travel` px at `velocity` px/ms dismisses. */
export function dragCommits(travel: number, velocity: number): boolean {
  return (
    travel >= DRAG_DISMISS_PX || (travel >= DRAG_FLICK_MIN_PX && velocity > DRAG_FLICK_PX_PER_MS)
  );
}

/** How far a surface that is never dragged away gives way to a pull. */
export const DRAG_RESIST_PX = 24;

/**
 * How far a surface gives way to `travel` px of a pull it resists: about 1:2
 * at first, less and less after that, never quite `DRAG_RESIST_PX`.
 */
export function dragResistance(travel: number): number {
  const t = Math.max(0, travel);
  return (DRAG_RESIST_PX * t) / (t + 2 * DRAG_RESIST_PX);
}

/** The travel that gives a surface way by `offset` px (below `DRAG_RESIST_PX`): dragResistance the other way round. */
function resistedTravel(offset: number): number {
  return (2 * DRAG_RESIST_PX * offset) / (DRAG_RESIST_PX - offset);
}

/** One sampled move: when (ms) and where (clientY). */
export interface DragSample {
  t: number;
  y: number;
}

/**
 * The release velocity in px/ms of `samples` (oldest first) at time `now`:
 * the travel over the last `DRAG_VELOCITY_WINDOW_MS` of moves, 0 when fewer
 * than two moves fall in it or the last one is older than
 * `DRAG_VELOCITY_STALE_MS`. One jittery sample cannot make a slow drag a
 * flick, and a flick that then held still is no longer one.
 */
export function releaseVelocity(samples: readonly DragSample[], now: number): number {
  const last = samples.at(-1);
  if (!last || now - last.t > DRAG_VELOCITY_STALE_MS) return 0;
  const first = samples.find((s) => last.t - s.t <= DRAG_VELOCITY_WINDOW_MS) ?? last;
  const dt = last.t - first.t;
  return dt > 0 ? (last.y - first.y) / dt : 0;
}

/** The px of one length term (`40px`, `-3px`, `50%` of `height`); NaN otherwise. */
function lengthPx(term: string, height: number): number {
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(px|%)?$/i.exec(term.trim());
  if (!m) return Number.NaN;
  const n = parseFloat(m[1]!);
  if (m[2] === "%") return (n / 100) * height;
  return m[2] || n === 0 ? n : Number.NaN;
}

/** The px of a length, a percentage of `height`, or a `calc()` sum of them. */
function resolveY(raw: string, height: number): number {
  const calc = /^calc\((.*)\)$/i.exec(raw.trim());
  if (!calc) return lengthPx(raw, height);
  // `calc(50% + 12px)`, `calc(-8px + 25%)`: terms joined by spaced + or -.
  let sum = 0;
  for (const [i, part] of calc[1]!.split(/\s+(?=[+-]\s)/).entries()) {
    const t = part.trim();
    const sign = i > 0 && t.startsWith("-") ? -1 : 1;
    const v = lengthPx(i > 0 ? t.slice(1) : t, height);
    if (!Number.isFinite(v)) return Number.NaN;
    sum += sign * v;
  }
  return sum;
}

/** The components of a computed `translate`, a calc() with its inner spaces whole. */
function components(value: string | null | undefined): string[] {
  if (!value || value === "none") return [];
  return value.trim().match(/calc\([^)]*\)|\S+/gi) ?? [];
}

/**
 * The block offset in px of a computed `translate` value (`none`, `0px 40px`,
 * `0 50%`, `0px calc(50% + 12px)` mid-transition); a percentage is of
 * `height`. Never negative.
 */
export function translateY(value: string | null | undefined, height: number): number {
  const y = resolveY(components(value)[1] ?? "0", height);
  return Number.isFinite(y) ? Math.max(0, y) : 0;
}

/**
 * How far in px a computed `translate` holds the surface from its place, to
 * the right and down; a percentage is of the box's own size.
 */
export function motionOffset(
  style: Pick<CSSStyleDeclaration, "translate">,
  box: Pick<HTMLElement, "offsetWidth" | "offsetHeight">,
): [x: number, y: number] {
  const [across = "0", down = "0"] = components(style.translate);
  const x = resolveY(across, box.offsetWidth);
  const y = resolveY(down, box.offsetHeight);
  return Number.isFinite(x + y) ? [x, y] : [0, 0];
}

/**
 * Where the motion has the surface right now, in px below rest: its
 * `translate` (the overlay motion's property) plus any block offset its
 * `transform` carries. Never negative.
 */
export function motionOffsetY(style: Pick<CSSStyleDeclaration, "translate" | "transform">, height: number): number {
  let y = translateY(style.translate, height);
  const t = style.transform;
  if (t && t !== "none" && typeof DOMMatrix !== "undefined") {
    try {
      y += new DOMMatrix(t).m42;
    } catch {
      // A value DOMMatrix cannot read moves nothing here.
    }
  }
  return Number.isFinite(y) ? Math.max(0, y) : 0;
}

/** The overlay duration in ms, read from `--dur-overlay` (380 when unset). */
function overlayMs(el: Element): number {
  const raw = getComputedStyle(el).getPropertyValue("--dur-overlay").trim();
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return 380;
  return raw.endsWith("ms") ? n : raw.endsWith("s") ? n * 1000 : n;
}

/** Whether motion is reduced here: the OS setting or `data-motion-reduce` above. */
function motionReduced(el: Element): boolean {
  if (el.parentElement?.closest("[data-motion-reduce]")) return true;
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Whether the surface has left its open state (bits-ui's `data-state`, or `data-closed`). */
function closed(el: Element): boolean {
  return el.hasAttribute("data-closed") || el.getAttribute("data-state") === "closed";
}

export interface DragDismissOptions {
  /** Where a drag may start: a selector the press target must sit in. */
  handle: string;
  /** Whether the drag is armed at all (docked, dismissible, not framed). */
  enabled: () => boolean;
  /** Whether the surface only gives way to a pull and never dismisses. Default never. */
  resists?: () => boolean;
  /** In flight: a press refuses instead of dragging. */
  pending: () => boolean;
  /** Play the refusal (the surface's refuse motion and announcement). */
  refuse: () => void;
  /** Ask to dismiss for `drag`; false when refused (the surface settles back). */
  dismiss: () => boolean;
}

/** Interactive controls inside the handle zone keep their own presses. */
const OWN_PRESS = "button, a[href], input, select, textarea, [contenteditable='true']";
/** Past the overlay duration, the settle's fallback waits this much longer (ms). */
const SETTLE_MARGIN_MS = 100;

/** The drag-to-dismiss attachment; see the module comment. */
export function dragDismiss(options: DragDismissOptions): Attachment<HTMLElement> {
  return (surface) => {
    let dragging = false;
    let resisting = false;
    let pointer = -1;
    let zone: HTMLElement | null = null;
    let startY = 0;
    let grabFrom = 0;
    let dragY = 0;
    let samples: DragSample[] = [];
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    // Under reduced motion a committed drag keeps its inline offset until
    // the surface unmounts (or opens again); see `leave`.
    let held = false;

    const clear = () => {
      held = false;
      surface.style.removeProperty("translate");
      surface.style.removeProperty("transition");
      surface.removeAttribute("data-dragging");
    };

    const stopSettle = () => {
      clearTimeout(settleTimer);
      settleTimer = undefined;
      surface.removeEventListener("transitionend", settled);
    };

    function settled(e: TransitionEvent): void {
      if (e.target !== surface || e.propertyName !== "translate") return;
      stopSettle();
      if (!dragging) surface.style.removeProperty("transition");
    }

    /** End the drag and let go of the pointer it captured. */
    function release(): void {
      const id = pointer;
      const z = zone;
      dragging = false;
      pointer = -1;
      zone = null;
      try {
        if (z?.hasPointerCapture?.(id)) z.releasePointerCapture(id);
      } catch {
        // Nothing captured.
      }
    }

    /**
     * Hand the surface to its exit from where the finger has it: the closed
     * state's own offset takes over. Under reduced motion the exit is a fade
     * in place, so the inline offset stays (cleared on unmount) and only the
     * fade's transition comes back.
     */
    function leave(): void {
      if (motionReduced(surface)) {
        held = true;
        surface.style.removeProperty("transition");
        surface.removeAttribute("data-dragging");
        return;
      }
      clear();
    }

    /** Back to rest from here, without passing it; at once under reduced motion. */
    function settle(): void {
      surface.removeAttribute("data-dragging");
      if (motionReduced(surface)) {
        clear();
        return;
      }
      // Join the surface's own transitions (opacity, scale, filter) rather
      // than replace them; a later `translate` entry wins over an earlier one.
      surface.style.removeProperty("transition");
      const own = getComputedStyle(surface).transition;
      const mine = "translate var(--dur-overlay) var(--ease-out-expo)";
      const keep = own && own !== "none" && !/^all 0s ease 0s$/.test(own);
      surface.style.setProperty("transition", keep ? `${own}, ${mine}` : mine);
      surface.style.removeProperty("translate");
      surface.addEventListener("transitionend", settled);
      settleTimer = setTimeout(() => {
        stopSettle();
        if (!dragging) surface.style.removeProperty("transition");
      }, overlayMs(surface) + SETTLE_MARGIN_MS);
    }

    function down(e: PointerEvent): void {
      if (e.button !== 0 || !(e.target instanceof Element)) return;
      const z = e.target.closest<HTMLElement>(options.handle);
      if (!z || !surface.contains(z) || e.target.closest(OWN_PRESS)) return;
      if (!options.enabled() || closed(surface)) return;
      // A mouse press would start a text selection and move focus.
      if (e.pointerType === "mouse") e.preventDefault();
      if (options.pending()) {
        options.refuse();
        return;
      }
      resisting = options.resists?.() ?? false;
      if (resisting && motionReduced(surface)) return;
      stopSettle();
      // Where the motion has the surface right now (0 at rest).
      grabFrom = motionOffsetY(getComputedStyle(surface), surface.offsetHeight);
      dragging = true;
      held = false;
      pointer = e.pointerId;
      zone = z;
      dragY = grabFrom;
      startY = e.clientY - grabFrom;
      if (resisting && grabFrom < DRAG_RESIST_PX) {
        // Taken on its way back: the pull goes on from there, so one pull after
        // another never adds up.
        startY = e.clientY - resistedTravel(grabFrom);
        grabFrom = 0;
      }
      // No move sampled yet: the press alone never makes a flick.
      samples = [];
      surface.setAttribute("data-dragging", "");
      surface.style.setProperty("transition", "none");
      surface.style.setProperty("translate", `0 ${dragY}px`);
      try {
        z.setPointerCapture?.(e.pointerId);
      } catch {
        // A synthetic pointer that is not active: the moves still bubble here.
      }
    }

    function move(e: PointerEvent): void {
      if (!dragging || e.pointerId !== pointer) return;
      samples.push({ t: e.timeStamp, y: e.clientY });
      // Keep only the window the release velocity reads.
      while (samples.length > 1 && e.timeStamp - samples[0]!.t > DRAG_VELOCITY_WINDOW_MS) samples.shift();
      dragY = Math.max(0, e.clientY - startY);
      if (resisting && dragY > grabFrom) dragY = grabFrom + dragResistance(dragY - grabFrom);
      surface.style.setProperty("translate", `0 ${dragY}px`);
    }

    function up(e: PointerEvent): void {
      if (!dragging || e.pointerId !== pointer) return;
      release();
      // The finger's travel decides, not the offset: a surface taken
      // mid-arrival sits far from rest, and a tap must not dismiss it.
      const travel = dragY - grabFrom;
      const velocity = releaseVelocity(samples, e.timeStamp);
      if (!resisting && e.type === "pointerup" && dragCommits(travel, velocity) && options.dismiss()) {
        // Hand the position back to the stylesheet: its closed state is
        // off-screen, so the surface leaves from where the finger let go.
        leave();
        return;
      }
      settle();
    }

    // A close from elsewhere mid-drag (Esc, `open = false`) ends the drag so
    // the exit plays; a re-open drops an offset a reduced-motion exit held.
    const states =
      typeof MutationObserver === "undefined"
        ? null
        : new MutationObserver(() => {
            if (closed(surface)) {
              if (!dragging) {
                // A settle still running would keep its joined transition over
                // the closed state's exit transitions.
                if (settleTimer !== undefined) {
                  stopSettle();
                  surface.style.removeProperty("transition");
                }
                return;
              }
              release();
              stopSettle();
              leave();
            } else if (held) clear();
          });
    states?.observe(surface, { attributes: true, attributeFilter: ["data-state", "data-closed"] });

    surface.addEventListener("pointerdown", down);
    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerup", up);
    surface.addEventListener("pointercancel", up);
    surface.addEventListener("lostpointercapture", up);
    return () => {
      states?.disconnect();
      stopSettle();
      surface.removeEventListener("pointerdown", down);
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerup", up);
      surface.removeEventListener("pointercancel", up);
      surface.removeEventListener("lostpointercapture", up);
      clear();
    };
  };
}
