/**
 * Timers of the app shell. The kit-wide ones (`BUSY_DELAY_MS`) live in
 * `ui/_shared/timing.ts`.
 */

/**
 * After an editable field in main loses focus, the bottom bar waits this long
 * before it returns, so moving from one field to the next (the on-screen
 * keyboard stays open) does not flash the bar in and out.
 */
export const KEYBOARD_SETTLE_MS = 100;

/**
 * With `scroll="main"`, how long back and forward wait for a page whose content
 * comes later to grow tall enough for the place it was left at.
 */
export const RESTORE_HOLD_MS = 2000;
