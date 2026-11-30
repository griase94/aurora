import type { ComponentProps } from "svelte";
import type Root from "./sonner.svelte";
import ToastSpecimen from "./ToastSpecimen.svelte";

export { ToastSpecimen };
export type ToasterProps = ComponentProps<typeof Root>;
export type ToastSpecimenProps = ComponentProps<typeof ToastSpecimen>;
export {
  default as Toaster,
  toasterStacking,
  toastFaceStyle,
  TOAST_FACE,
  TOAST_TYPE_TONE,
  TOAST_GAP,
  TOASTER_LABELS,
  type ToasterStacking,
  type ToastFace,
} from "./sonner.svelte";
export {
  currentToastMessages,
  toastMessages,
  toastMessagesEn,
  type ToastMessages,
} from "./messages.js";
export {
  undoToast,
  UNDO_DURATION,
  UNDO_FAILED_MESSAGE,
  UNDO_METER_CLASS,
  type UndoCountdown,
  type UndoSnackOptions,
} from "./undo-snack.js";
export {
  applyAlertDurations,
  toastFacts,
  TOAST_DURATION,
  TOAST_ALERT_DURATION,
  ALERT_TOAST_TYPES,
} from "./toast-defaults.js";
