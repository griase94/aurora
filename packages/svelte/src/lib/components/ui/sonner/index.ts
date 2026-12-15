/**
 * @deprecated since 0.16, remove in 0.17: import from "@aurora/svelte/toast".
 * This entry re-exports the toast facade for one minor; svelte-sonner is no
 * longer part of the public API. `npx aurora-codemods --rule toast-facade
 * --write <paths>` moves the imports and renames `toast.error`,
 * `toast.warning` and `toast.message`.
 */
import type { ComponentProps } from "svelte";
import { DEV } from "esm-env";
import { toast as sonnerToast } from "svelte-sonner";
import { toneVar, type Tone } from "../_shared/tone.js";
import type Root from "../toast/Toaster.svelte";
import ToastSpecimenNext from "../toast/ToastSpecimen.svelte";
import {
  TOAST_FACE as TOAST_FACE_NEXT,
  TOAST_GAP as TOAST_GAP_NEXT,
  TOAST_TYPE_TONE as TOAST_TYPE_TONE_NEXT,
} from "../toast/Toaster.svelte";
import { toastMessages as toastMessagesNext, toastMessagesEn as toastMessagesEnNext } from "../toast/messages.js";
import { currentToastMessages as currentWords } from "../toast/words.svelte.js";
import { UNDO_DURATION as UNDO_DURATION_NEXT, UNDO_METER_CLASS as UNDO_METER_CLASS_NEXT } from "../toast/undo-toast.js";
import {
  Toaster as ToasterNext,
  toast as toastNext,
  toastFacts as toastFactsNext,
  undoToast as undoToastNext,
  type ToastAction as ToastActionNext,
  type ToastApi as ToastApiNext,
  type ToastDismissReason as ToastDismissReasonNext,
  type ToastMessages as ToastMessagesNext,
  type ToastOptions as ToastOptionsNext,
  type ToastTone as ToastToneNext,
  type UndoOutcome as UndoOutcomeNext,
  type UndoToastOptions as UndoToastOptionsNext,
} from "../toast/index.js";

/** @deprecated since 0.16, remove in 0.17: import from "@aurora/svelte/toast". */
export const Toaster = ToasterNext;
/** @deprecated since 0.16, remove in 0.17: import from "@aurora/svelte/toast". */
export type ToasterProps = ComponentProps<typeof Root>;
/** @deprecated since 0.16, remove in 0.17: import from "@aurora/svelte/toast". */
export const toast = toastNext;
/** @deprecated since 0.16, remove in 0.17: import from "@aurora/svelte/toast". */
export const toastFacts = toastFactsNext;
/** @deprecated since 0.16, remove in 0.17: import from "@aurora/svelte/toast". */
export const undoToast = undoToastNext;
/** @deprecated since 0.16, remove in 0.17: import from "@aurora/svelte/toast". */
export type ToastAction = ToastActionNext;
/** @deprecated since 0.16, remove in 0.17: import from "@aurora/svelte/toast". */
export type ToastApi = ToastApiNext;
/** @deprecated since 0.16, remove in 0.17: import from "@aurora/svelte/toast". */
export type ToastDismissReason = ToastDismissReasonNext;
/** @deprecated since 0.16, remove in 0.17: import from "@aurora/svelte/toast". */
export type ToastMessages = ToastMessagesNext;
/** @deprecated since 0.16, remove in 0.17: import from "@aurora/svelte/toast". */
export type ToastOptions = ToastOptionsNext;
/** @deprecated since 0.16, remove in 0.17: import from "@aurora/svelte/toast". */
export type ToastTone = ToastToneNext;
/** @deprecated since 0.16, remove in 0.17: import from "@aurora/svelte/toast". */
export type UndoOutcome = UndoOutcomeNext;
/** @deprecated since 0.16, remove in 0.17: import from "@aurora/svelte/toast". */
export type UndoToastOptions = UndoToastOptionsNext;
/** @deprecated since 0.16, remove in 0.17: use `UndoToastOptions` from "@aurora/svelte/toast". */
export type UndoSnackOptions = UndoToastOptionsNext;

const warned = new Set<string>();
function warnOnce(name: string, instead: string): void {
  if (!DEV || warned.has(name)) return;
  warned.add(name);
  console.warn(`Aurora: \`${name}\` from "@aurora/svelte/sonner" is deprecated (remove in 0.17): ${instead}`);
}

/** @deprecated since 0.16, remove in 0.17: a docs specimen, no longer part of the public API. */
export const ToastSpecimen = ToastSpecimenNext;
/** @deprecated since 0.16, remove in 0.17: a docs specimen, no longer part of the public API. */
export type ToastSpecimenProps = ComponentProps<typeof ToastSpecimenNext>;

/** @deprecated since 0.16, remove in 0.17: use `messages` on the Toaster, or `toastMessagesEn`. */
export const TOASTER_LABELS = {
  containerAriaLabel: toastMessagesEnNext.region,
  closeButtonAriaLabel: toastMessagesEnNext.close,
} as const;

/** @deprecated since 0.16, remove in 0.17: the Toaster's `stacking` prop. */
export type ToasterStacking = "deck" | "responsive";

/**
 * The sonner props one stacking mode implied at one width.
 * @deprecated since 0.16, remove in 0.17: the Toaster's `stacking` prop decides this itself.
 */
export function toasterStacking(
  stacking: ToasterStacking,
  wide: boolean,
): { expand?: boolean; visibleToasts?: number; gap?: number } {
  warnOnce("toasterStacking", "set `stacking` on the Toaster.");
  if (stacking === "deck") return {};
  return { expand: wide, visibleToasts: 3, gap: TOAST_GAP_NEXT };
}

/** @deprecated since 0.16, remove in 0.17: the Toaster's `face` prop (`tint` or `quiet`). */
export type ToastFace = "loud" | "tint" | "quiet";
/** @deprecated since 0.16, remove in 0.17: the Toaster draws the shipped face itself. */
export const TOAST_FACE: ToastFace = TOAST_FACE_NEXT;
/** @deprecated since 0.16, remove in 0.17: toasts take a tone (`toast.warn`, `toast.critical`). */
export const TOAST_TYPE_TONE = TOAST_TYPE_TONE_NEXT;
/** @deprecated since 0.16, remove in 0.17: the Toaster's list gap. */
export const TOAST_GAP = TOAST_GAP_NEXT;

/**
 * The custom properties sonner's rich-colour rules read, for one face.
 * @deprecated since 0.16, remove in 0.17: the Toaster's `face` prop.
 */
export function toastFaceStyle(face: ToastFace): string {
  warnOnce("toastFaceStyle", "set `face` on the Toaster.");
  const parts: string[] = [];
  for (const [type, tone] of Object.entries(TOAST_TYPE_TONE_NEXT) as [string, Tone][]) {
    const tinted = face === "tint" || (face === "loud" && (tone === "warn" || tone === "critical"));
    parts.push(
      `--${type}-bg: ${tinted ? toneVar(tone, "tint") : "var(--color-popover)"}`,
      `--${type}-border: ${tinted ? toneVar(tone, "edge") : "var(--color-border)"}`,
      `--${type}-text: ${tinted ? toneVar(tone, "onTint") : "var(--color-popover-foreground)"}`,
      `--${type}-mark: ${tinted ? toneVar(tone, "onTint") : toneVar(tone, "dot")}`,
      `--${type}-desc: ${tinted ? toneVar(tone, "onTint") : "var(--ink-500)"}`,
    );
  }
  return parts.join("; ");
}

/** @deprecated since 0.16, remove in 0.17: the Toaster's `messages` prop. */
export const currentToastMessages = currentWords;
/** @deprecated since 0.16, remove in 0.17: the toast family of the locale packs. */
export const toastMessages = toastMessagesNext;
/** @deprecated since 0.16, remove in 0.17: the toast family of the locale packs. */
export const toastMessagesEn = toastMessagesEnNext;

/** @deprecated since 0.16, remove in 0.17: `duration` on `undoToast` (default 8000). */
export const UNDO_DURATION = UNDO_DURATION_NEXT;
/** @deprecated since 0.16, remove in 0.17: use `toastMessagesEn.undoFailed`. */
export const UNDO_FAILED_MESSAGE = toastMessagesEnNext.undoFailed;
/** @deprecated since 0.16, remove in 0.17: the Toaster draws the meter itself. */
export const UNDO_METER_CLASS = UNDO_METER_CLASS_NEXT;
/** @deprecated since 0.16, remove in 0.17: `countdown` on `UndoToastOptions`. */
export type UndoCountdown = "none" | "meter";

/** @deprecated since 0.16, remove in 0.17: a toast's lifetime follows its tone. */
export const TOAST_DURATION = 8000;
/** @deprecated since 0.16, remove in 0.17: `toast.warn` stays 12 s, `toast.critical` until closed. */
export const TOAST_ALERT_DURATION = 12000;
/** @deprecated since 0.16, remove in 0.17: a toast's lifetime follows its tone. */
export const ALERT_TOAST_TYPES = ["error", "warning"] as const;

type AlertFn = (message: never, data?: { duration?: number }) => unknown;
const APPLIED = Symbol.for("aurora.toast.alert-duration");

/**
 * Wrapped svelte-sonner's `error` and `warning` so they default to
 * {@link TOAST_ALERT_DURATION}. The facade sets every lifetime itself, so
 * the wrap changes nothing for toasts raised through it.
 * @deprecated since 0.16, remove in 0.17: raise toasts with `toast` from "@aurora/svelte/toast".
 */
export function applyAlertDurations<T extends { error: AlertFn; warning: AlertFn }>(
  api: T = sonnerToast as unknown as T,
): T {
  warnOnce("applyAlertDurations", 'raise toasts with `toast` from "@aurora/svelte/toast"; lifetimes follow the tone.');
  const marked = api as T & { [APPLIED]?: true };
  if (marked[APPLIED]) return api;
  for (const type of ALERT_TOAST_TYPES) {
    const original = api[type] as (message: unknown, data?: object) => unknown;
    (api as Record<string, unknown>)[type] = (message: unknown, data?: object) =>
      original(message, { duration: TOAST_ALERT_DURATION, ...data });
  }
  marked[APPLIED] = true;
  return api;
}
