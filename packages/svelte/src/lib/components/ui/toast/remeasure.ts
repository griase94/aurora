/**
 * svelte-sonner measures a toast when it is drawn and when its words change,
 * never when its width does. On a phone that is turned, or in a window made
 * narrower, the text wraps anew and the stack keeps the old gaps: too wide, or
 * the toasts lie on each other. It has no call for that, but it also measures
 * when the stack opens or closes. So on a new width the stack opens and closes
 * again (or closes and opens, where something holds it open) before anything
 * is painted.
 *
 * Follows the stack in `toaster`; returns the stop function.
 */
import { flushSync } from "svelte";

export function followWidth(toaster: HTMLElement): (() => void) | undefined {
  const list = toaster.querySelector<HTMLElement>("[data-sonner-toaster]");
  if (!list || typeof ResizeObserver === "undefined") return;
  let width = list.offsetWidth;
  const sizes = new ResizeObserver(() => {
    if (list.offsetWidth === width) return;
    width = list.offsetWidth;
    const held =
      list.matches(":hover, [data-focus-hold]") ||
      (!list.matches("[data-expand-default]") &&
        !!list.querySelector('[data-sonner-toast][data-expanded="true"]'));
    for (const type of held ? ["mouseleave", "mouseenter"] : ["mouseenter", "mouseleave"])
      flushSync(() => list.dispatchEvent(new MouseEvent(type)));
  });
  sizes.observe(list);
  return () => sizes.disconnect();
}
