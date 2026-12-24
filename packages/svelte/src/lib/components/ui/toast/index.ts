/**
 * Toasts: one `<Toaster>` in the root layout draws them; `toast()` and
 * `undoToast()` raise them from anywhere, components or not.
 */
import type { ComponentProps } from "svelte";
import type Root from "./Toaster.svelte";

export type ToasterProps = ComponentProps<typeof Root>;
export { default as Toaster, type ToasterPosition, type ToasterStacking } from "./Toaster.svelte";
export {
  toast,
  toastFacts,
  type ToastAction,
  type ToastApi,
  type ToastDismissReason,
  type ToastOptions,
  type ToastTone,
} from "./toast.js";
export type { ToastFace } from "./face.js";
export type { ToasterAnchor } from "./place.js";
export type { ToastLifetime, ToastLifetimes } from "./lifetime.js";
export { undoToast, type UndoOutcome, type UndoToastOptions } from "./undo-toast.js";
export type { ToastMessages } from "./messages.js";
