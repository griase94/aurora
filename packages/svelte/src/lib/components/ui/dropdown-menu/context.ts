/**
 * What the parts of a DropdownMenu share: whether it is open and in which
 * form, the trigger, from which the menu takes its name and its writing
 * direction, and whether a Label heads a group. Internal.
 */
import { getContext, setContext } from "svelte";

export interface DropdownMenuContext {
  readonly open: boolean;
  /** Open or close, and say so (`onOpenChange`). */
  setOpen(open: boolean): void;
  /** The surface has arrived or left (`onOpenChangeComplete`). */
  complete(open: boolean): void;
  /** The rows stand in a sheet; the Content sets it. */
  sheet: boolean;
  /** The Trigger's element, when one is rendered. */
  trigger: HTMLElement | null;
  /** The writing direction the menu takes with it. */
  readonly dir: "ltr" | "rtl";
}

const MENU = Symbol.for("aurora.dropdown-menu");
const GROUP = Symbol.for("aurora.dropdown-menu.group");

/** Provide the menu's context. Call during component initialisation. */
export function setMenuContext(ctx: DropdownMenuContext): void {
  setContext(MENU, ctx);
  // A menu inside another menu's group starts without one.
  setContext(GROUP, false);
}

/** The nearest Root's context, or undefined. Call during component initialisation. */
export function getMenuContext(): DropdownMenuContext | undefined {
  return getContext<DropdownMenuContext | undefined>(MENU);
}

/** Marks a group: a Label inside it names it. Call during component initialisation. */
export function setMenuGroup(): void {
  setContext(GROUP, true);
}

/** Whether a Label stands in a group. Call during component initialisation. */
export function inMenuGroup(): boolean {
  return getContext<boolean | undefined>(GROUP) ?? false;
}
