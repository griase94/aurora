/**
 * The toast facade: what an app calls to raise a toast. svelte-sonner draws
 * the toasts; no type of it reaches the public API, so Aurora can fix or swap
 * it without an app change.
 *
 * The facade runs in event handlers and after `await`, outside any component,
 * so it never reads context: it queues data only (tone, the caller's strings,
 * an optional action). The mounted `<Toaster>` resolves every word of its own
 * at render time.
 *
 * Every toast is announced once, by svelte-sonner's own live region (the
 * toast list): critical and `important` toasts assertively, the rest
 * politely. Over an open modal the Toaster speaks for the list, from inside
 * the modal (modal-speech.ts). The facade announces nothing of its own.
 *
 * Lifetimes (WCAG 2.2.1): neutral, info and success stay `short`, warn
 * `long`; critical and any toast with an action stay until closed (a toast
 * that carries a decision or an error does not time out). An app sets its own
 * with `toastLifetimes` (lifetime.ts); they are read when a toast is drawn.
 * Every timer pauses on hover, on keyboard focus in the stack and while the
 * page is hidden.
 */
import type { Component } from "svelte";
import { toast as sonner } from "svelte-sonner";
import type { Tone } from "../../../styles/tone.js";
import { withProps } from "./bind.js";
import { leave } from "./leave.js";
import { currentToastLifetimes, resolveToastLifetime, type ToastLifetime } from "./lifetime.js";
import ToastActionButton from "./ToastAction.svelte";

/** The tones a toast speaks. */
export type ToastTone = Extract<Tone, "neutral" | "info" | "success" | "warn" | "critical">;

/** Why a toast left: its close button, its timer, a swipe, its action, or code. */
export type ToastDismissReason = "close-button" | "timeout" | "swipe" | "action" | "programmatic";

export interface ToastAction {
  /** The caller's own words (verb plus object). */
  label: string;
  /** Runs on press; the toast then closes. */
  onAction: () => void | Promise<void>;
}

export interface ToastOptions {
  /** Same id updates the toast in place instead of stacking a new one. */
  id?: string;
  /** The second line: what the first line is about. */
  description?: string;
  /**
   * How long it stays: `short` (8 s), `long` (12 s), `off` (until closed) or ms. Default: `off`
   * with an `action`, else the app's `toastLifetimes` for the tone, else neutral, info and
   * success `short`, warn `long`, critical `off`.
   */
  duration?: ToastLifetime;
  /** One action. A toast with one stays until closed or acted on. */
  action?: ToastAction;
  /** Replaces the tone's icon. */
  icon?: Component;
  /** Announce assertively; `critical` toasts always are. */
  important?: boolean;
  /** Runs once when the toast leaves, with why. */
  onDismiss?: (details: { reason: ToastDismissReason }) => void;
}

export interface ToastApi {
  (message: string, options?: ToastOptions): string;
  info(message: string, options?: ToastOptions): string;
  success(message: string, options?: ToastOptions): string;
  warn(message: string, options?: ToastOptions): string;
  critical(message: string, options?: ToastOptions): string;
  /** A pending toast: a spinner, no timer, no close; settle it with `update`. */
  loading(message: string, options?: Omit<ToastOptions, "duration">): string;
  promise<T>(
    promise: Promise<T> | (() => Promise<T>),
    states: {
      loading: string;
      success: string | ((value: T) => string);
      critical: string | ((error: unknown) => string);
    },
  ): string;
  /** Change a shown toast in place (its timer starts again). */
  update(id: string, options: ToastOptions & { message?: string; tone?: ToastTone }): void;
  /** Close one toast, or every toast without an id. */
  dismiss(id?: string): void;
}

/**
 * A toast description that names its object by several facts ("INV-0042 ·
 * 48.60"): the parts joined by a middle dot with a no-break space before it,
 * so a narrow toast breaks after the dot. Empty parts are dropped.
 */
export function toastFacts(...parts: (string | null | undefined | false)[]): string {
  return parts.filter((p): p is string => Boolean(p)).join("\u00a0· ");
}

/** The svelte-sonner type each tone is drawn as (its faces key on it). */
export const SONNER_TYPE = {
  neutral: "default",
  info: "info",
  success: "success",
  warn: "warning",
  critical: "error",
} as const satisfies Record<ToastTone, string>;

interface Live {
  message: string;
  tone: ToastTone;
  options: ToastOptions;
  pending: boolean;
}

/** The toasts shown now, by id, so `update` can merge and `onDismiss` fires once. */
const live = new Map<string, Live>();
/** A reason set before a toast leaves (its action, `dismiss`). */
const leaving = new Map<string, ToastDismissReason>();
let seq = 0;
let closePress = false;

/*
 * svelte-sonner clears its list when a Toaster mounts, so a toast raised
 * before then (an action's result while the layout still loads) would be
 * lost. Until a Toaster is mounted, the facade holds its calls and replays
 * them, in order, once one is.
 */
let toasters = 0;
const held: (() => void)[] = [];

/** Draw now, or once a Toaster is mounted. */
export function deliver(draw: () => void): void {
  if (typeof window === "undefined") return;
  if (toasters > 0) draw();
  else held.push(draw);
}

/** Called by a mounted Toaster: replays the held toasts; returns the detach. */
export function attachToaster(): () => void {
  toasters += 1;
  for (const draw of held.splice(0)) draw();
  return () => {
    toasters -= 1;
  };
}

/** A fresh toast id. */
export function nextToastId(): string {
  seq += 1;
  return `au-toast-${seq}`;
}

/**
 * Called by the Toaster while a close button is pressed: svelte-sonner
 * reports a close and a swipe alike, so the press tells them apart.
 */
export function markClosePress(): void {
  closePress = true;
  queueMicrotask(() => (closePress = false));
}

/** Note why a toast is about to leave (its action, code). */
export function noteLeaving(id: string, reason: ToastDismissReason): void {
  leaving.set(id, reason);
}

function settle(id: string, reason: ToastDismissReason) {
  const entry = live.get(id);
  leaving.delete(id);
  if (!entry) return;
  live.delete(id);
  entry.options.onDismiss?.({ reason });
}

/** Draw a toast through svelte-sonner (also used for an update: same id). */
function show(message: string, tone: ToastTone, options: ToastOptions, pending = false): string {
  const id = options.id ?? nextToastId();
  // On the server there is no stack to draw in: keep no state (it would leak
  // across requests).
  if (typeof window === "undefined") return id;
  live.set(id, { message, tone, options, pending });
  // A critical toast is always spoken assertively.
  const important = tone === "critical" || options.important === true;
  const action = options.action;
  const shown = {
    id,
    description: options.description,
    important,
    icon: options.icon,
    action: action
      ? withProps(ToastActionButton, {
          label: action.label,
          onpress: () => {
            noteLeaving(id, "action");
            void Promise.resolve()
              .then(action.onAction)
              .catch(() => {});
            deliver(() => leave(id));
          },
        })
      : undefined,
    onDismiss: () => settle(id, leaving.get(id) ?? (closePress ? "close-button" : "swipe")),
    onAutoClose: () => settle(id, "timeout"),
  };
  deliver(() => {
    // Resolved here, not above: a held toast takes the lifetimes of the Toaster that draws it.
    const duration = pending
      ? Number.POSITIVE_INFINITY
      : resolveToastLifetime(tone, options, currentToastLifetimes());
    const data = { ...shown, duration };
    if (pending) sonner.loading(message, data);
    else if (tone === "neutral") sonner(message, data);
    else sonner[SONNER_TYPE[tone]](message, data);
  });
  return id;
}

function resolve<A>(value: string | ((arg: A) => string), arg: A): string {
  return typeof value === "function" ? value(arg) : value;
}

function update(id: string, options: ToastOptions & { message?: string; tone?: ToastTone }) {
  const entry = live.get(id);
  if (!entry) return;
  const { message, tone, ...rest } = options;
  // A loading toast stays pending (spinner, no timer) until an update sets a tone.
  show(message ?? entry.message, tone ?? entry.tone, { ...entry.options, ...rest, id }, entry.pending && !tone);
}

function dismiss(id?: string) {
  if (id === undefined) {
    for (const key of live.keys()) noteLeaving(key, "programmatic");
    deliver(() => leave());
    return;
  }
  if (live.has(id) && !leaving.has(id)) noteLeaving(id, "programmatic");
  deliver(() => leave(id));
}

const api = ((message: string, options: ToastOptions = {}) => show(message, "neutral", options)) as ToastApi;
api.info = (message, options = {}) => show(message, "info", options);
api.success = (message, options = {}) => show(message, "success", options);
api.warn = (message, options = {}) => show(message, "warn", options);
api.critical = (message, options = {}) => show(message, "critical", options);
api.loading = (message, options = {}) => show(message, "neutral", options, true);
api.promise = (promise, states) => {
  const id = api.loading(states.loading);
  let run: Promise<unknown>;
  try {
    run = Promise.resolve(typeof promise === "function" ? promise() : promise);
  } catch (error) {
    run = Promise.reject(error);
  }
  run.then(
    (value) => update(id, { tone: "success", message: resolve(states.success as (v: unknown) => string, value) }),
    (error: unknown) => update(id, { tone: "critical", message: resolve(states.critical, error) }),
  );
  return id;
};
api.update = update;
api.dismiss = dismiss;

/**
 * Raise a toast: `toast(message, options)`, or by tone `toast.info`,
 * `.success`, `.warn`, `.critical`; `.loading`, `.promise`, `.update`,
 * `.dismiss`. Returns the toast's id. One `<Toaster>` in the root layout
 * draws them; a toast raised before it mounts appears when it does.
 */
export const toast: ToastApi = api;
