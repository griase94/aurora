/**
 * Where focus goes when a surface closes: back to the trigger, or, when the
 * trigger is gone (a row action deleted its own row), to the page's
 * fallback. Never to `body`, where a screen reader would start over at the
 * top of the page.
 *
 * Order on close: release the background hiding first (the restore function
 * `hideOutside` returned), then return focus, so focus never lands in a
 * subtree that is still `aria-hidden`.
 */

import { inPinnedSight } from "../_shared/sticky-line.js";
import { focusCameHome } from "./key-run.js";

/** The page itself: what has focus when nothing on it does. */
const isPage = (el: Element) =>
  el === el.ownerDocument.body || el === el.ownerDocument.documentElement;

/**
 * Whether `el` can take focus now: connected, not disabled, not hidden, and
 * not the page itself. A surface that opened while nothing had focus (a page
 * that mounts with it open, a press on a button in Safari) records `body` as
 * its opener; that is no place to return to. Internal.
 */
export function focusable(el: Element | null | undefined): el is HTMLElement {
  if (!(el instanceof HTMLElement) || !el.isConnected || isPage(el)) return false;
  if ((el as HTMLButtonElement).disabled) return false;
  if (el.closest('[aria-hidden="true"], [inert], [hidden]')) return false;
  return true;
}

/**
 * The page's fallback target: the first `[data-focus-fallback]`, else
 * `main`; `null` when the page has neither (never `body`).
 */
export function focusFallback(root?: Document): HTMLElement | null {
  const doc = root ?? (typeof document === "undefined" ? undefined : document);
  if (!doc) return null;
  for (const el of doc.querySelectorAll("[data-focus-fallback]")) if (focusable(el)) return el;
  const main = doc.querySelector("main");
  return focusable(main) ? main : null;
}

/**
 * Return focus to `trigger`, or to the fallback (`[data-focus-fallback]`,
 * then `main`) when the trigger is gone, disabled or hidden. An element
 * that is not focusable on its own (`main`) gets `tabindex="-1"` first.
 * Where nothing had focus before, the page does not scroll for it either, nor
 * for a target in sight in pinned chrome, such as a scrolled list's title line.
 * Returns the element that took focus, or `null` (focus left alone; never
 * moved to `body`).
 */
export function returnFocus(
  trigger: HTMLElement | null | undefined,
  options: { root?: Document; preventScroll?: boolean } = {},
): HTMLElement | null {
  const target = focusable(trigger) ? trigger : focusFallback(options.root);
  if (!target) return null;
  if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  target.focus({
    preventScroll: options.preventScroll ?? ((!!trigger && isPage(trigger)) || inPinnedSight(target)),
  });
  if (target.ownerDocument.activeElement !== target) return null;
  focusCameHome(target);
  return target;
}
