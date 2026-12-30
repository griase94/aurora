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
  /** The Content has arrived (`onOpenChangeComplete`). */
  complete(open: boolean): void;
  /** The Trigger's element, when one is rendered. */
  trigger: HTMLElement | null;
  /** The Trigger that was pressed, until the Content has taken it over. */
  opener: HTMLElement | null;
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

const CONTENT = Symbol.for("aurora.dialog.content");

/** Mark what a Content renders (a Dialog's or a Sheet's): its title stands above it. */
export function setInDialogContent(): void {
  setContext(CONTENT, true);
}

/** Inside a Content. A page part that shares the Root with it (the Trigger's side) is not. */
export function inDialogContent(): boolean {
  return hasContext(CONTENT);
}

const warned = new Set<string>();

/** Warn once per message (dev only; the caller checks `DEV`). */
export function warnOnce(message: string): void {
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(message);
}
