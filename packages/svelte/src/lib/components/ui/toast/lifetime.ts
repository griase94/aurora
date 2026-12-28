/**
 * How long a toast stays: named lifetimes, the app's setting for them, and
 * the one function that turns both into milliseconds.
 *
 * Resolution, first named wins: the call's `duration`; until closed for a
 * toast with an action; the app's lifetime for the tone; the library's.
 */
import { DEV } from "esm-env";
import { untrack } from "svelte";
import { TOAST_PACE } from "./timing.js";
import type { ToastTone } from "./toast.js";

/**
 * How long a toast stays: `short` (8 s), `long` (12 s), `off` (no timer: it
 * stays until closed), or milliseconds. An app sets what `short` and `long`
 * mean with `toastLifetimes` on its AuroraContext.
 */
export type ToastLifetime = "off" | "short" | "long" | number;

/** The app's toast lifetimes (`toastLifetimes` on AuroraRoot or `provideAurora`). */
export interface ToastLifetimes {
  /**
   * What `short` and `long` mean, by name: `calm` 8 and 12 seconds, `brisk` 5
   * and 10, for an app whose toasts only repeat what the page shows.
   * Default `calm`.
   */
  pace?: "calm" | "brisk";
  /** What `short` means, in milliseconds; wins over `pace`. */
  short?: number;
  /** What `long` means, in milliseconds; wins over `pace`. */
  long?: number;
  /**
   * The lifetime of a tone's toasts that name none and carry no action.
   * Default: neutral, info and success `short`, warn `long`, critical `off`.
   */
  tone?: Partial<Record<ToastTone, ToastLifetime>>;
}

/** The library's lifetime of each tone. */
export const TOAST_TONE_LIFETIME = {
  neutral: "short",
  info: "short",
  success: "short",
  warn: "long",
  critical: "off",
} as const satisfies Record<ToastTone, ToastLifetime>;

const NO_TIMER = Number.POSITIVE_INFINITY;
/** From here on `setTimeout` overflows and would fire at once. */
const TIMER_LIMIT = 2 ** 31 - 1;

/** Usable milliseconds (Infinity: no timer), or undefined and a dev warning. */
function readMs(value: unknown, name: string): number | undefined {
  if (typeof value === "number" && value > 0) return value >= TIMER_LIMIT ? NO_TIMER : value;
  if (DEV)
    console.warn(
      `Aurora: toast lifetime \`${name}\` is ${String(value)}, which is ignored. Use "off", "short", "long" or milliseconds above 0.`,
    );
  return undefined;
}

/**
 * One lifetime in milliseconds (`Infinity`: no timer); undefined when it is
 * not set or not usable. `name` is what the dev warning calls it.
 */
export function lifetimeMs(
  value: ToastLifetime | undefined,
  app: ToastLifetimes | undefined,
  name = "duration",
): number | undefined {
  if (value === undefined) return undefined;
  if (value === "off") return NO_TIMER;
  if (value !== "short" && value !== "long") return readMs(value, name);
  const own = app?.[value];
  return (
    (own === undefined ? undefined : readMs(own, `toastLifetimes.${value}`)) ??
    (TOAST_PACE[app?.pace ?? "calm"] ?? TOAST_PACE.calm)[value]
  );
}

/** A toast's lifetime in milliseconds; `Infinity` stays until closed. */
export function resolveToastLifetime(
  tone: ToastTone,
  options: { duration?: ToastLifetime; action?: unknown } = {},
  app?: ToastLifetimes,
): number {
  return (
    lifetimeMs(options.duration, app) ??
    (options.action ? NO_TIMER : undefined) ??
    lifetimeMs(app?.tone?.[tone], app, `toastLifetimes.tone.${tone}`) ??
    lifetimeMs(TOAST_TONE_LIFETIME[tone], app) ??
    NO_TIMER
  );
}

let lent: { read: () => ToastLifetimes | undefined } | null = null;

/**
 * Called by the mounted `<Toaster>` (in the browser only), so the facade,
 * which runs outside any component, reads the app's setting. Returns the
 * release for unmount.
 */
export function lendToastLifetimes(read: () => ToastLifetimes | undefined): () => void {
  const holder = { read };
  lent = holder;
  return () => {
    if (lent === holder) lent = null;
  };
}

/**
 * The app's lifetimes as the mounted Toaster sees them. Untracked: an effect
 * that raises a toast must not run again when the setting changes.
 */
export function currentToastLifetimes(): ToastLifetimes | undefined {
  return untrack(() => lent?.read());
}
