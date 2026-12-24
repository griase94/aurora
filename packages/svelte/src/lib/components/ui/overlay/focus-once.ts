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
 * look (a list that drills into one entry) takes the pressed control away, and
 * focus falls to the page. Then it goes to the first control again, unless the
 * caller has placed it by the next frame.
 * Internal.
 */
import { tabbables } from "../_shared/focus-exit.js";

export function createFocusOnce(open: () => boolean, surface: () => HTMLElement | null) {
  let given: HTMLElement | null = null;
  /** Focus has been in the surface since it opened. */
  let held = false;
  const hold = () => {
    held = true;
  };
  const refuse = (e: Event) => {
    e.preventDefault();
    return true;
  };
  const fell = () => {
    const { activeElement, body } = document;
    return !activeElement || activeElement === body;
  };
  return {
    /** For `onOpenAutoFocus`: true, and cancelled, when this opening has had its focus. */
    hadIt(e: Event): boolean {
      const node = surface();
      if (node && node === given) {
        if (held && fell())
          requestAnimationFrame(() => {
            if (open() && given === node && node.isConnected && fell()) (tabbables(node)[0] ?? node).focus();
          });
        return refuse(e);
      }
      given = node;
      held = false;
      node?.addEventListener("focusin", hold, { once: true });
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
