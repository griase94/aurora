/** The parts of the frame that stay in place while the page scrolls. */
const PARTS = '[data-slot="app-shell-banner"], [data-slot="app-shell-topbar"], [data-slot="app-shell-nav-panel"], [data-slot="app-shell-bottom-bar"]';
const RESTS = "data-focus-rests";

const inFrame = (target: EventTarget | null): target is HTMLElement => target instanceof HTMLElement && target.closest(PARTS) !== null;
const isTyped = (el: HTMLElement) =>
  el.isContentEditable || el.matches("textarea, input:not([type=button], [type=checkbox], [type=radio], [type=range], [type=submit], [type=reset], [type=color], [type=file])");

/**
 * Tells the moment a control of the frame takes the focus from the time it holds it. In that moment html keeps no room
 * free (app-shell.css), so the browser does not scroll the page to reveal what stands still. Afterwards the room is
 * back: a link or a search hit that jumps to a heading puts it clear of the top bar.
 *
 * A text field has no such end, because typing reveals its cursor too; Enter or a press gives the room back. A press on
 * a link keeps it through its jump, also where a closing drawer hands the focus back to its button before that.
 */
export function watchFocus(root: HTMLElement): () => void {
  let frame = 0;
  /** A link was pressed; its jump may still be to come. */
  let leads = false;
  let led = 0;
  const start = () => {
    cancelAnimationFrame(frame);
    root.removeAttribute(RESTS);
  };
  const rest = () => {
    cancelAnimationFrame(frame);
    root.setAttribute(RESTS, "");
  };
  // Before the next control has the focus, so its own moment starts without the mark.
  const onFocusOut = (e: FocusEvent) => inFrame(e.target) && !leads && start();
  const onFocusIn = (e: FocusEvent) => {
    if (leads) return;
    start();
    if (!inFrame(e.target)) return;
    if (!isTyped(e.target)) frame = requestAnimationFrame(() => (frame = requestAnimationFrame(rest)));
  };
  const onClick = (e: Event) => {
    const control = e.target instanceof Element ? e.target.closest("a, button, input") : null;
    if (!inFrame(control)) return;
    rest();
    if (!control.matches("a[href]")) return;
    leads = true;
    cancelAnimationFrame(led);
    led = requestAnimationFrame(() => (led = requestAnimationFrame(() => (leads = false))));
  };
  const onKeydown = (e: KeyboardEvent) => {
    if (!inFrame(e.target)) return;
    if (e.key === "Enter") rest();
    else if (isTyped(e.target)) start();
  };
  root.addEventListener("focusout", onFocusOut);
  root.addEventListener("focusin", onFocusIn);
  root.addEventListener("click", onClick, true);
  root.addEventListener("keydown", onKeydown, true);
  return () => {
    start();
    cancelAnimationFrame(led);
    root.removeEventListener("focusout", onFocusOut);
    root.removeEventListener("focusin", onFocusIn);
    root.removeEventListener("click", onClick, true);
    root.removeEventListener("keydown", onKeydown, true);
  };
}
