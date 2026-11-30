/**
 * Hold a scroll target in place while the page around it settles.
 *
 * A link that scrolls to an anchor far down a lazily built page lands on a
 * position that moves: the tiles above the target mount and change height
 * after the jump (a wall at 390 px grows by thousands of pixels as its
 * specimens arrive). Two timed scrolls at 0.4 s and 1.6 s (the first attempt) landed 2,500 to 6,300 px off. This holds the target instead: it scrolls
 * once, then re-places it whenever its position in the document changes,
 * until the reader acts (wheel, touch, key, pointer) or the page has been
 * still for about a second. Frame by frame (requestAnimationFrame), no timers
 * decide where the scroll goes. Focus moves only once the target is in view
 * and the scroll has stopped, so a keyboard reader's focus is never left on
 * something off screen.
 *
 * Returns a function that stops the hold (call it from an effect's cleanup).
 */
export interface Hold {
  /** Scroll smoothly the first time (a click); later corrections are instant. */
  smooth?: boolean;
  /** Called once, when the target is in place and the scroll has stopped. */
  onLanded?: (el: HTMLElement) => void;
}

/** Frames without movement that count as "the scroll has stopped" (about 0.2 s). */
const STILL = 12;
/** Frames without movement after which the hold lets go (about 1 s). */
const IDLE = 60;
/** Frames to wait for a target that does not exist yet. */
const WAIT = 180;

export function holdAnchor(
  target: () => HTMLElement | null,
  { smooth = false, onLanded }: Hold = {},
): () => void {
  if (typeof window === "undefined") return () => {};
  let raf = 0;
  let stopped = false;
  let placedAt: number | null = null;
  let lastY = window.scrollY;
  let still = 0;
  let missing = 0;
  let landed = false;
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
        still = 0;
      }
      if (window.scrollY === lastY) still++;
      else {
        lastY = window.scrollY;
        still = 0;
      }
      if (still === STILL && !landed) {
        landed = true;
        onLanded?.(el);
      }
      if (still > IDLE) return stop();
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return stop;
}
