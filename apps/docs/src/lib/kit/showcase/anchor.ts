/**
 * Hold a scroll target in place while the page around it settles.
 *
 * A link that scrolls to an anchor far down a lazily built page lands on a
 * position that moves: the tiles above the target mount and change height
 * after the jump (a wall at 390 px grows by thousands of pixels as its
 * specimens arrive). Two timed scrolls at 0.4 s and 1.6 s (the first attempt) landed 2,500 to 6,300 px off. This holds the target instead: it scrolls
 * once, re-places it whenever its position in the document changes, and seats
 * it once more when the scroll comes to rest beside it, less than a screen off.
 *
 * It lets go when the reader acts: wheel, touch, key or pointer, or a scroll
 * the hold did not cause (a scrollbar drag sends none of those events): one
 * that rests farther off than a screen, or any once the target has been
 * seated. It lets go when the page has been still for about a second and has
 * nothing left to settle (`settling`), and after HOLD_MAX frames in any case.
 * Without `settling`, a tile whose code was still loading mounted after that
 * second of quiet and pushed a family head down, off its place under the bar,
 * at 390.
 *
 * Frame by frame (requestAnimationFrame): no timer decides where the scroll
 * goes. Focus moves only once the target is in view and the scroll has
 * stopped, so a keyboard reader's focus is never left on something off screen.
 *
 * Returns a function that stops the hold (call it from an effect's cleanup).
 */
export interface Hold {
  /** Scroll smoothly the first time (a click); later corrections are instant. */
  smooth?: boolean;
  /**
   * Called when the target is in place and the scroll has stopped, and again
   * after a late change above it moved it and it was put back.
   */
  onLanded?: (el: HTMLElement) => void;
  /**
   * True while the page around the target may still change height (the
   * wall's work.ts `settling`): the hold does not let go while it is, so a
   * tile above that mounts late is put right too. Reader input still ends the
   * hold at once, and HOLD_MAX ends it in any case.
   */
  settling?: () => boolean;
}

/** Frames without movement that count as "the scroll has stopped" (about 0.2 s). */
export const STILL = 12;
/** Frames without movement after which the hold lets go (about 1 s). */
export const IDLE = 60;
/** Frames to wait for a target that does not exist yet. */
const WAIT = 180;
/** Frames after which the hold lets go however busy the page is (about 10 s). */
export const HOLD_MAX = 600;

export function holdAnchor(
  target: () => HTMLElement | null,
  { smooth = false, onLanded, settling }: Hold = {},
): () => void {
  if (typeof window === "undefined") return () => {};
  let raf = 0;
  let frames = 0;
  let stopped = false;
  let placedAt: number | null = null;
  let lastY = window.scrollY;
  /** The page has scrolled since the hold began: a smooth scroll can take a while to start. */
  let moved = false;
  let still = 0;
  let missing = 0;
  let landed = false;
  /** The scroll came to rest and the target was seated again, since it was last placed. */
  let seated = false;
  const events = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    for (const e of events) window.removeEventListener(e, stop);
  };
  for (const e of events) window.addEventListener(e, stop, { passive: true });
  const frame = () => {
    if (stopped) return;
    if (++frames > HOLD_MAX) return stop();
    const el = target();
    if (!el) {
      if (++missing > WAIT) return stop();
    } else {
      const doc = el.getBoundingClientRect().top + window.scrollY;
      if (placedAt === null) {
        el.scrollIntoView({
          block: "start",
          behavior: smooth ? "smooth" : "instant",
        });
        placedAt = doc;
      } else if (Math.abs(doc - placedAt) > 1) {
        // Something above the target changed height: put it back.
        el.scrollIntoView({ block: "start", behavior: "instant" });
        placedAt = el.getBoundingClientRect().top + window.scrollY;
        landed = false;
        seated = false;
        still = 0;
      } else if (seated && Math.abs(window.scrollY - lastY) > 1) {
        // The page scrolled and the target kept its place in the document:
        // nothing above it changed, so the reader scrolled (a scrollbar drag
        // sends no event the hold listens to). Scroll anchoring for a change
        // above the target moves the target too, which the branch above takes;
        // a shift without one, after the seat, counts as the reader's.
        return stop();
      }
      if (window.scrollY === lastY) still++;
      else {
        lastY = window.scrollY;
        still = 0;
        moved = true;
      }
      if (still === STILL && !seated) {
        // At rest is not yet in place: the browser's scroll anchoring can
        // move the scroll off a target that never moved, when something in
        // view changes place as the scroll arrives (Tile.svelte keeps a grid's
        // specimens out of that). Such a shift is a part of a screen. Farther
        // off, the reader has dragged the scrollbar, unless nothing has moved
        // yet: then the smooth scroll has not begun.
        const top = Math.abs(el.getBoundingClientRect().top);
        if (top > window.innerHeight && (moved || !smooth)) return stop();
        // Seat it once: a scroll after that is the reader's.
        seated = true;
        el.scrollIntoView({ block: "start", behavior: "instant" });
        if (Math.abs(window.scrollY - lastY) > 1) {
          lastY = window.scrollY;
          still = 0;
        }
      }
      if (still === STILL && !landed) {
        landed = true;
        onLanded?.(el);
      }
      if (still > IDLE && !settling?.()) return stop();
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return stop;
}
