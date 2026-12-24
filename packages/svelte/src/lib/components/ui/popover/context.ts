/**
 * What the Popover's parts share. `PopoverContext` is the Root's: the one
 * `open` both engines read and write, the trigger, and what the trigger says
 * about the mounted surface. `PopoverSurface` is the Content's: which parts
 * it holds and the dismissal funnel a Close part reports through.
 * `PopoverSheetParts` is set by the docked surface only, so a part below it
 * renders the Sheet's own part. Internal.
 */
import { getContext, hasContext, setContext } from "svelte";
import type SheetBody from "../sheet/sheet-body.svelte";
import type SheetClose from "../sheet/sheet-close.svelte";
import type SheetDescription from "../sheet/sheet-description.svelte";
import type SheetFooter from "../sheet/sheet-footer.svelte";
import type SheetHeader from "../sheet/sheet-header.svelte";
import type SheetTitle from "../sheet/sheet-title.svelte";
import type { OverlayDismissReason } from "../overlay/types.js";

/**
 * The surface that carries the open state now: bits-ui's anchored content,
 * the kit's bottom Sheet, or neither yet (`pending`, the Sheet's code is on
 * its way).
 */
export type PopoverEngine = "anchored" | "sheet" | "pending";

export interface PopoverContext {
  /** Whether the popover is open. */
  readonly open: boolean;
  /** Open or close it; a controlled `open` may refuse. */
  setOpen(open: boolean): void;
  /** The Sheet finished its enter or exit. */
  complete(open: boolean): void;
  /** The Trigger's element, when one is rendered. */
  trigger: HTMLElement | null;
  /** The engine the Content resolved. */
  engine: PopoverEngine;
  /** The open Sheet's id, for the trigger's `aria-controls`. */
  sheetId: string | undefined;
  /** The surface's code is there and mounted; until then an opening waits. */
  arrived: boolean;
}

/** The parts a Content counts. */
export type PopoverPart = "header" | "title" | "description" | "body" | "footer";

export interface PopoverSurface {
  /** The Title's id when the caller gives none. */
  readonly titleId: string;
  /** The Description's id when the caller gives none. */
  readonly descriptionId: string;
  /** Count a part while it is mounted; `id` names a Title or Description. */
  register(part: PopoverPart, id?: string): () => void;
  /** The Body reports where it stands: content above it, content below it. */
  scrolled(above: boolean, below: boolean): void;
  /** Report a dismissal that is about to happen; the first reason wins. */
  report(reason: OverlayDismissReason): void;
}

export interface PopoverSheetParts {
  Header: typeof SheetHeader;
  Title: typeof SheetTitle;
  Description: typeof SheetDescription;
  Body: typeof SheetBody;
  Footer: typeof SheetFooter;
  Close: typeof SheetClose;
}

const ROOT = Symbol.for("aurora.popover");
const SURFACE = Symbol.for("aurora.popover.surface");
const SHEET = Symbol.for("aurora.popover.sheet-parts");
const IN_PLACE = Symbol.for("aurora.popover.portal-in-place");

const read = <T>(key: symbol): T | undefined => (hasContext(key) ? getContext<T>(key) : undefined);

/** Provide the Root's context. Call during component initialisation. */
export function setPopoverContext(ctx: PopoverContext): PopoverContext {
  return setContext(ROOT, ctx);
}
/** The nearest Popover.Root's context. Call during component initialisation. */
export function getPopoverContext(): PopoverContext {
  const ctx = read<PopoverContext>(ROOT);
  if (!ctx) throw new Error("Aurora: a Popover part must sit inside Popover.Root.");
  return ctx;
}

/** Provide the Content's context; an anchored surface until a Sheet says otherwise. */
export function setPopoverSurface(surface: PopoverSurface): PopoverSurface {
  setContext(SHEET, undefined);
  return setContext(SURFACE, surface);
}
/** The nearest Popover.Content's context, or undefined. */
export function getPopoverSurface(): PopoverSurface | undefined {
  return read<PopoverSurface>(SURFACE);
}

/** The docked surface: parts below render the Sheet's. */
export function setPopoverSheetParts(parts: PopoverSheetParts): void {
  setContext(SHEET, parts);
}
/** The Sheet's parts when the surface above is docked, else undefined. */
export function getPopoverSheetParts(): PopoverSheetParts | undefined {
  return read<PopoverSheetParts | undefined>(SHEET);
}

/** The deprecated Popover.Portal's `disabled`: the Content below renders in place. */
export function setPopoverPortalInPlace(inPlace: () => boolean): void {
  setContext(IN_PLACE, inPlace);
}
/** Whether a Popover.Portal above asked for rendering in place. */
export function getPopoverPortalInPlace(): () => boolean {
  return read<() => boolean>(IN_PLACE) ?? (() => false);
}
