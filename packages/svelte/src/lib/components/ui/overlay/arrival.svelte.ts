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

/** For a Content: calls `arrived` when the surface's motion in is over. Call during component initialisation. */
export function watchArrival(surface: () => HTMLElement | null | undefined, open: () => boolean, arrived: () => void): void {
  $effect(() => {
    const node = surface();
    if (!open() || !node) return;
    let waiting = true;
    let frame = requestAnimationFrame(() => {
      // The motion is there with the second frame.
      frame = requestAnimationFrame(() => {
        const motion = (node.getAnimations?.() ?? []).map((animation) => animation.finished);
        void Promise.allSettled(motion).then(() => {
          if (waiting) arrived();
        });
      });
    });
    return () => {
      waiting = false;
      cancelAnimationFrame(frame);
    };
  });
}
