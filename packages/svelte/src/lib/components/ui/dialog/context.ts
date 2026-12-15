/**
 * What Dialog.Root shares with its parts: the open state, the alert flag,
 * the trigger, and the Content's dismissal funnel, so a Close part reports
 * its reason through the same first-reason-wins gate as Esc and the scrim.
 * Internal.
 */
import { getContext, hasContext, setContext } from "svelte";
import type { OverlayDismissReason } from "../overlay/types.js";

export interface DialogContext {
  /** Whether the dialog is open. */
  readonly open: boolean;
  /** Alert-dialog semantics. */
  readonly alert: boolean;
  /** Open or close it, as a dismissal by Back or a restored history entry does. */
  setOpen(open: boolean): void;
  /** The Trigger's element, when one is rendered. */
  trigger: HTMLElement | null;
  /** The Body's element, when one is rendered (the scroll region). */
  body: HTMLElement | null;
  /** The Header's element, when one is rendered. */
  header: HTMLElement | null;
  /**
   * Ask to dismiss for `reason` (the Content sets it). False when the
   * dialog refused (pending, not dismissible); the caller then keeps it open.
   */
  attempt: (reason: OverlayDismissReason) => boolean;
}

const KEY = Symbol.for("aurora.dialog");

/** Provide the dialog's context. Call during component initialisation. */
export function setDialogContext(ctx: DialogContext): DialogContext {
  return setContext(KEY, ctx);
}

/** The nearest Dialog.Root's context, or undefined. Call during component initialisation. */
export function getDialogContext(): DialogContext | undefined {
  return hasContext(KEY) ? getContext<DialogContext>(KEY) : undefined;
}

const IN_PLACE = Symbol.for("aurora.dialog.portal-in-place");

/**
 * The deprecated Dialog.Portal's `disabled`: the Content below renders in
 * place. Call during component initialisation.
 */
export function setDialogPortalInPlace(inPlace: () => boolean): void {
  setContext(IN_PLACE, inPlace);
}

/** Whether a Dialog.Portal above asked for rendering in place. Call during component initialisation. */
export function getDialogPortalInPlace(): () => boolean {
  return hasContext(IN_PLACE) ? getContext<() => boolean>(IN_PLACE) : () => false;
}

const warned = new Set<string>();

/** Warn once per message (dev only; the caller checks `DEV`). */
export function warnOnce(message: string): void {
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(message);
}
