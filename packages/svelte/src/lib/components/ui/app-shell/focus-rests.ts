/** The parts of the frame that stay in place while the page scrolls. */
const PARTS = '[data-slot="app-shell-banner"], [data-slot="app-shell-topbar"], [data-slot="app-shell-nav-panel"], [data-slot="app-shell-bottom-bar"]';
const RESTS = "data-focus-rests";

const inFrame = (target: EventTarget | null): target is HTMLElement => target instanceof HTMLElement && target.closest(PARTS) !== null;
const isTyped = (el: HTMLElement) => el.isContentEditable || el.matches("input, textarea");

/**
 * Tells the moment a control of the frame takes the focus from the time it holds it. In that moment html keeps no room
 * free (app-shell.css), so the browser does not scroll the page to reveal what stands still. Afterwards the room is
 * back: a link or a search hit that jumps to a heading puts it clear of the top bar.
 *
 * A text field has no such end, because typing reveals its cursor too; Enter or a press gives the room back.
 */
export function watchFocus(root: HTMLElement): () => void {
  let frame = 0;
  const start = () => {
    cancelAnimationFrame(frame);
    root.removeAttribute(RESTS);
  };
  const rest = () => {
    cancelAnimationFrame(frame);
    root.setAttribute(RESTS, "");
  };
  // Before the next control has the focus, so its own moment starts without the mark.
  const onFocusOut = (e: FocusEvent) => inFrame(e.target) && start();
  const onFocusIn = (e: FocusEvent) => {
    if (!inFrame(e.target)) return;
    start();
    if (!isTyped(e.target)) frame = requestAnimationFrame(() => (frame = requestAnimationFrame(rest)));
  };
  const onClick = (e: Event) => inFrame(e.target instanceof Element ? e.target.closest("a, button, input") : null) && rest();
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
    root.removeEventListener("focusout", onFocusOut);
    root.removeEventListener("focusin", onFocusIn);
    root.removeEventListener("click", onClick, true);
    root.removeEventListener("keydown", onKeydown, true);
  };
}
