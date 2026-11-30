/**
 * Leaving a non-modal popover with Tab (APG disclosure grammar).
 *
 * A popover's content is portalled to the end of <body>, so the browser's
 * own Tab from its last control walks on from there: to the top of the
 * page, or out of the document, with the popover still open (WCAG 2.4.3). The host asks {@link tabLeaves} on every Tab inside the
 * content; when it says the Tab leaves, the host closes the popover and puts
 * focus on its trigger first. Forward, it lets the browser's Tab run on from
 * the trigger (to the next control in the row); backward it stops on the
 * trigger itself, which stands right before the content in reading order.
 */

const TABBABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]';

/** The elements a Tab can reach inside `root`, in DOM order. */
export function tabbables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter((el) => {
    if (el.tabIndex < 0 || el.closest("[inert], [hidden]")) return false;
    const cs = getComputedStyle(el);
    return cs.display !== "none" && cs.visibility !== "hidden";
  });
}

/**
 * Does this Tab (Shift+Tab with `back`) leave `root` from `active`? Forward
 * from the last tabbable, backward from the first or from the content box
 * itself (where focus lands on open), and either way when nothing inside
 * can take focus.
 */
export function tabLeaves(
  root: HTMLElement,
  active: Element | null,
  back: boolean,
): boolean {
  const t = tabbables(root);
  if (t.length === 0) return true;
  if (back) return active === root || active === t[0];
  return active === t[t.length - 1];
}
