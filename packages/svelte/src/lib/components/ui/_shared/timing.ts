/**
 * Behavioural timers the whole kit shares. A component that waits before it
 * shows, announces or opens something reads one of these; it never writes
 * its own number. A timer only one family needs lives in that family's own
 * `timing.ts`.
 *
 * These are not motion: how long something takes to move is a duration of
 * the motion ladder (`styles/motion.css`).
 */

/** A spinner or busy line appears only after this long, so a fast answer never flashes one. */
export const BUSY_DELAY_MS = 300;

/** After this long a wait counts as slow: the control may say so ("still working"). */
export const SLOW_AFTER_MS = 1000;

/** A live message waits this long after the last change, so typing is announced once. */
export const ANNOUNCE_DEBOUNCE_MS = 400;

/** A tooltip opens after the pointer rests this long on its trigger. */
export const TOOLTIP_OPEN_DELAY_MS = 600;

/** Within this long of one tooltip closing, the next opens at once. */
export const TOOLTIP_SKIP_DELAY_MS = 300;
