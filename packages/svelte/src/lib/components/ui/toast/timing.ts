/**
 * The two named toast lifetimes, in milliseconds. An app overrides them with
 * `toastLifetimes` on its AuroraContext.
 */

/** `short`: a short line and its description, read at an easy pace. */
export const TOAST_SHORT_MS = 8000;

/** `long`: a message with a caveat, or a slower reader. */
export const TOAST_LONG_MS = 12000;

/** What `short` and `long` mean at each named pace; `calm` is the library's. */
export const TOAST_PACE = {
  calm: { short: TOAST_SHORT_MS, long: TOAST_LONG_MS },
  brisk: { short: 5000, long: 10000 },
} as const;
