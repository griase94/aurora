/**
 * @deprecated since 0.14, remove in 0.15: import from "@aurora/svelte/toast".
 * This entry re-exports the toast facade for one minor; svelte-sonner is no
 * longer part of the public API. `npx aurora-codemods --rule toast-facade
 * --write <paths>` moves the imports and renames `toast.error`,
 * `toast.warning` and `toast.message`.
 */
import type { ComponentProps } from "svelte";
import type Root from "../toast/Toaster.svelte";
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

/** @deprecated since 0.14, remove in 0.15: import from "@aurora/svelte/toast". */
export const Toaster = ToasterNext;
/** @deprecated since 0.14, remove in 0.15: import from "@aurora/svelte/toast". */
export type ToasterProps = ComponentProps<typeof Root>;
/** @deprecated since 0.14, remove in 0.15: import from "@aurora/svelte/toast". */
export const toast = toastNext;
/** @deprecated since 0.14, remove in 0.15: import from "@aurora/svelte/toast". */
export const toastFacts = toastFactsNext;
/** @deprecated since 0.14, remove in 0.15: import from "@aurora/svelte/toast". */
export const undoToast = undoToastNext;
/** @deprecated since 0.14, remove in 0.15: import from "@aurora/svelte/toast". */
export type ToastAction = ToastActionNext;
/** @deprecated since 0.14, remove in 0.15: import from "@aurora/svelte/toast". */
export type ToastApi = ToastApiNext;
/** @deprecated since 0.14, remove in 0.15: import from "@aurora/svelte/toast". */
export type ToastDismissReason = ToastDismissReasonNext;
/** @deprecated since 0.14, remove in 0.15: import from "@aurora/svelte/toast". */
export type ToastMessages = ToastMessagesNext;
/** @deprecated since 0.14, remove in 0.15: import from "@aurora/svelte/toast". */
export type ToastOptions = ToastOptionsNext;
/** @deprecated since 0.14, remove in 0.15: import from "@aurora/svelte/toast". */
export type ToastTone = ToastToneNext;
/** @deprecated since 0.14, remove in 0.15: import from "@aurora/svelte/toast". */
export type UndoOutcome = UndoOutcomeNext;
/** @deprecated since 0.14, remove in 0.15: import from "@aurora/svelte/toast". */
export type UndoToastOptions = UndoToastOptionsNext;
/** @deprecated since 0.14, remove in 0.15: use `UndoToastOptions` from "@aurora/svelte/toast". */
export type UndoSnackOptions = UndoToastOptionsNext;
