/**
 * Focus goes into a surface once per opening, and out of it once.
 *
 * bits-ui (2.18) starts the focus handling of an anchored surface over
 * whenever a prop of the open surface changes, its own mark for the way in
 * included: a frame after opening it hands focus back to the trigger and gives
 * it to the first control again. A key pressed in that frame went to the wrong
 * control, and focus left the one the person had moved it to.
 * Internal.
 */
export function createFocusOnce(open: () => boolean, surface: () => HTMLElement | null) {
  let given: HTMLElement | null = null;
  const refuse = (e: Event) => {
    e.preventDefault();
    return true;
  };
  return {
    /** For `onOpenAutoFocus`: true, and cancelled, when this opening has had its focus. */
    hadIt(e: Event): boolean {
      const node = surface();
      if (node && node === given) return refuse(e);
      given = node;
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
