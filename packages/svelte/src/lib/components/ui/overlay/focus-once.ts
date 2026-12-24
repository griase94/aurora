/**
 * Focus goes into a surface once per opening, and out of it once.
 *
 * bits-ui (2.18) starts the focus handling of an anchored surface over
 * whenever a prop of the open surface changes, its own mark for the way in
 * included: a frame after opening it hands focus back to the trigger and gives
 * it to the first control again. A key pressed in that frame went to the wrong
 * control, and focus left the one the person had moved it to.
 *
 * One thing the restart did well stays: content that swaps with the surface's
 * look (a list that drills into one entry) takes the control the person used
 * away. Focus falls to the page, or in Safari, which focuses no pressed button,
 * stays on the surface. Then it goes to the first control again, unless the
 * caller has placed it by the next frame.
 * Internal.
 */
import { tabbables } from "../_shared/focus-exit.js";

export function createFocusOnce(open: () => boolean, surface: () => HTMLElement | null) {
  let given: HTMLElement | null = null;
  /** What the person used last in the surface. */
  let used: Element | null = null;
  const use = (e: Event) => {
    if (e.target !== given) used = e.target as Element;
  };
  const refuse = (e: Event) => {
    e.preventDefault();
    return true;
  };
  /** It is gone, and focus is nowhere else. */
  const lost = () => {
    const { activeElement: on, body } = document;
    return !!used && !used.isConnected && (!on || on === body || on === given);
  };
  return {
    /** For `onOpenAutoFocus`: true, and cancelled, when this opening has had its focus. */
    hadIt(e: Event): boolean {
      const node = surface();
      if (node && node === given) {
        if (lost())
          requestAnimationFrame(() => {
            if (open() && given === node && node.isConnected && lost())
              (tabbables(node)[0] ?? node).focus({ preventScroll: true });
          });
        return refuse(e);
      }
      given = node;
      used = null;
      for (const type of ["focusin", "pointerdown"]) node?.addEventListener(type, use, true);
      return false;
    },
    /** For `onCloseAutoFocus`: true, and cancelled, when the surface stays. */
    stays(e: Event): boolean {
      // Taken away while open it has left the page by now.
      if (open() && surface()?.isConnected) return refuse(e);
      given = null;
      return false;
    },
  };
}
