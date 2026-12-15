/**
 * How long a toast stays, by what it says (WCAG 2.2.1 and
 * 3.3.1/3.3.3). A toast that names a failure and the recovery („Lad die
 * Seite neu und prüf den Eintrag") must stay long enough to read and act
 * on, and every toast can be closed by hand (the Toaster's close button).
 *
 *  - every toast: {@link TOAST_DURATION}, the undo window's 8 s, so a
 *    success and its „Rückgängig" read alike;
 *  - `toast.warning` and `toast.error`: {@link TOAST_ALERT_DURATION}, 12 s,
 *    or until closed. NOT the error state of `toast.promise`: svelte-sonner
 *    creates it internally, past these wrappers, so it keeps 8 s. A failure
 *    that names a recovery calls `toast.error` from a catch instead (no app
 *    caller uses `toast.promise`).
 *
 * sonner has one Toaster-wide duration and no per-type default, and the app
 * calls `toast.error(…)` from svelte-sonner directly at many sites. So the
 * per-type default is applied ONCE, here, by wrapping `toast.error` and
 * `toast.warning` on svelte-sonner's shared `toast` object: a call that
 * passes its own `duration` keeps it. Idempotent (HMR, several Toasters).
 */
import { toast as sonnerToast } from "svelte-sonner";

/**
 * A toast description that names its object by several facts („AUS-2026-0031
 * · 48,60 €"): the parts joined by a middle dot with a no-break space before
 * it, so a narrow toast breaks after the dot and never starts a line with
 * it. Empty parts are dropped.
 */
export function toastFacts(...parts: (string | null | undefined | false)[]): string {
  return parts.filter((p): p is string => Boolean(p)).join("\u00a0· ");
}

/** Default lifetime of every toast (ms): the undo window. */
export const TOAST_DURATION = 8000;

/** Lifetime of a warning or an error toast (ms), unless the caller sets one. */
export const TOAST_ALERT_DURATION = 12000;

/** The sonner toast types that wait {@link TOAST_ALERT_DURATION}. */
export const ALERT_TOAST_TYPES = ["error", "warning"] as const;

const APPLIED = Symbol.for("aurora.toast.alert-duration");

type ToastApi = typeof sonnerToast;
type AlertFn = ToastApi["error"];

/** Wrap `error` and `warning` so they default to the alert lifetime. */
export function applyAlertDurations(api: ToastApi = sonnerToast): ToastApi {
  const marked = api as ToastApi & { [APPLIED]?: true };
  if (marked[APPLIED]) return api;
  for (const type of ALERT_TOAST_TYPES) {
    const original: AlertFn = api[type];
    const wrapped: AlertFn = (message, data) =>
      original(message, { duration: TOAST_ALERT_DURATION, ...data });
    api[type] = wrapped;
  }
  marked[APPLIED] = true;
  return api;
}
