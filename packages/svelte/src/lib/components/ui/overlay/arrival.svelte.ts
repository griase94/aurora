/**
 * `onOpenChangeComplete`, true and false. bits-ui (2.18) reports the end of an
 * opening only for a surface that was in the page before it opened, and none
 * of the kit's is: apps heard that an overlay had left, never that it stood.
 */

/** For a Root: passes each departure on, and one arrival per opening. Call during component initialisation. */
export function createCompletion(open: () => boolean, say: (open: boolean) => void): (open: boolean) => void {
  let arrived = false;
  $effect.pre(() => {
    if (!open()) arrived = false;
  });
  return (next) => {
    if (next && (arrived || !open())) return;
    arrived = next;
    say(next);
  };
}

/**
 * The motion of the surface itself that comes to an end by itself: a pulse that
 * never stops, a paused one and one that follows the scroll are not its way in.
 */
const motions = (node: HTMLElement) =>
  (node.getAnimations?.() ?? []).filter(
    ({ playState, playbackRate, timeline, effect }) =>
      playState === "running" &&
      playbackRate !== 0 &&
      timeline === document.timeline &&
      effect?.getComputedTiming().endTime !== Infinity,
  );

/** For a Content: calls `arrived` when the surface's motion in is over. Call during component initialisation. */
export function watchArrival(surface: () => HTMLElement | null | undefined, open: () => boolean, arrived: () => void): void {
  $effect(() => {
    const node = surface();
    if (!open() || !node) return;
    let waiting = true;
    let frame = requestAnimationFrame(() => {
      // The motion is there with the second frame.
      frame = requestAnimationFrame(async () => {
        // Asked again: a motion that is redirected ends, and another one goes on.
        for (let moving = motions(node); waiting && moving.length > 0; moving = motions(node))
          await Promise.allSettled(moving.map(({ finished }) => finished));
        if (waiting) arrived();
      });
    });
    return () => {
      waiting = false;
      cancelAnimationFrame(frame);
    };
  });
}
