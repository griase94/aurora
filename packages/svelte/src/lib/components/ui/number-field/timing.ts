/** The timers of a held stepper. */

/** A held stepper starts to repeat after this long, so a slow press is still one step. */
export const HOLD_DELAY_MS = 400;

/** While it is held, the value steps this often. */
export const HOLD_REPEAT_MS = 60;

/** The click that ends a press arrives within this long; one that comes later is its own (a screen reader's). */
export const CLICK_AFTER_MS = 350;

/** A click this soon after a held submit is the second half of a double click: nobody has read the reason yet. */
export const DOUBLE_CLICK_MS = 500;
