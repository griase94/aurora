/**
 * Leaving a non-modal popover with Tab (APG disclosure grammar).
 *
 * A popover's content is portalled to the end of <body>, so the browser's
 * own Tab from its last control walks on from there: to the top of the
 * page, or out of the document, with the popover still open (WCAG 2.4.3).
 * The host asks {@link tabLeaves} on every Tab inside the content; when it
 * says the Tab leaves, the host closes the popover and puts focus on its
 * trigger first. Forward, it lets the browser's Tab run on from the trigger
 * (to the next control in the row); backward it stops on the trigger
 * itself, which stands right before the content in reading order.
 */

const TABBABLE =
  'a[href], button, input:not([type="hidden"]), select, textarea, summary, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"], [tabindex]';

/** Whether two elements are radios of one native group. */
function sameRadioGroup(a: Element, b: Element): boolean {
  return (
    a instanceof HTMLInputElement &&
    b instanceof HTMLInputElement &&
    a.type === "radio" &&
    b.type === "radio" &&
    a.name !== "" &&
    a.name === b.name &&
    a.form === b.form
  );
}

/** Tab stops once per native radio group: on the checked one, else on the first. */
function radioStop(root: HTMLElement, el: HTMLElement): boolean {
  if (!sameRadioGroup(el, el)) return true;
  const group = [...root.querySelectorAll<HTMLInputElement>('input[type="radio"]')].filter(
    (r) => sameRadioGroup(r, el) && !r.matches(":disabled"),
  );
  return el === (group.find((r) => r.checked) ?? group[0]);
}

/** Whether `el` is rendered: `display` counts on every ancestor, `visibility` inherits. */
function rendered(el: HTMLElement): boolean {
  if (/^(hidden|collapse)$/.test(getComputedStyle(el).visibility)) return false;
  if (typeof el.checkVisibility === "function") return el.checkVisibility();
  for (let n: Element | null = el; n; n = n.parentElement)
    if (getComputedStyle(n).display === "none") return false;
  return true;
}

/** The elements a Tab can reach inside `root`, in DOM order. */
export function tabbables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter(
    (el) =>
      el.tabIndex >= 0 &&
      // Also true inside a disabled fieldset.
      !el.matches(":disabled") &&
      !el.closest("[inert], [hidden]") &&
      rendered(el) &&
      radioStop(root, el),
  );
}

/**
 * Does this Tab (Shift+Tab with `back`) leave `root` from `active`? It does
 * when no stop follows `active` in the document (none precedes it, with
 * `back`). `active` need not be a stop itself: a title focused by script and
 * the content box count by where they stand, and the other radios of a
 * focused one's group are no stops of their own. Nor are the controls of
 * `leaving`, a surface inside `root` that is on its way out.
 */
export function tabLeaves(
  root: HTMLElement,
  active: Element | null,
  back: boolean,
  leaving?: HTMLElement | null,
): boolean {
  const stops = tabbables(root).filter((stop) => !leaving?.contains(stop));
  if (!active) return stops.length === 0;
  const wanted = back ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
  return !stops.some(
    (stop) =>
      stop !== active &&
      !sameRadioGroup(stop, active) &&
      (active.compareDocumentPosition(stop) & wanted) !== 0,
  );
}

/**
 * A forward Tab that goes on from `trigger` as the surface `leaving` closes,
 * told to the overlay around it: the browser would move on without that overlay
 * hearing a key, out of a dialog or past a popover that stays open. One that
 * keeps Tab inside goes round to its first stop (its own trap rests until the
 * inner surface is gone); any other surface hears the Tab on the trigger and
 * may close in turn. True when the browser must stay.
 */
export function tabGoesOn(trigger: HTMLElement, leaving: HTMLElement | null): boolean {
  const around = trigger.closest<HTMLElement>('[data-overlay-surface], [aria-modal="true"]');
  if (!around || !tabLeaves(around, trigger, false, leaving)) return false;
  if (around.matches('[aria-modal="true"], [data-traps-focus]')) {
    tabbables(around)
      .find((stop) => !leaving?.contains(stop))
      ?.focus();
    return true;
  }
  return !trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));
}
