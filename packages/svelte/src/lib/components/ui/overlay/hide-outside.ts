/**
 * Background hiding for modal surfaces, without `inert`. A blanket `inert`
 * would also switch off the toaster (where an Undo lives) and the live
 * regions (how `announce()` speaks), so the background is hidden from the
 * screen reader with a counted `aria-hidden` instead; the keyboard is held by
 * the surface's focus trap and the pointer by the scroll lock.
 */

/**
 * What stays in the accessibility tree while a modal is open, besides the
 * modal itself: portal containers (`[data-overlay-portal]`, where surfaces
 * mount), the toaster and the announcer's live regions.
 */
export const HIDE_OUTSIDE_KEEP =
  '[data-overlay-portal], [data-slot="toaster"], [data-aurora-live-region]';

const SKIP = new Set(["SCRIPT", "STYLE", "TEMPLATE", "LINK", "META", "NOSCRIPT"]);

/** How many open hides hold each element; only elements this module hid are counted. */
const counts = new WeakMap<Element, number>();

/**
 * Hide everything outside `keep` from assistive technology: every sibling of
 * a kept node and of each of its ancestors up to `body` (at every level, so
 * a portal mounted inside an app root works) that neither is kept nor
 * contains a kept node gets `aria-hidden="true"`. Kept: `keep`,
 * and everything matching `HIDE_OUTSIDE_KEEP`.
 *
 * Counted: nested modals each hide and restore their own share, and an
 * element stays hidden until the last hide that holds it is released. An
 * element the app hid itself (`aria-hidden="true"` before any hide here) is
 * never touched, so it is never unhidden.
 *
 * Returns the restore function, which releases this call's hides in reverse
 * order and is safe to call twice. Run it BEFORE returning focus
 * (`returnFocus`), so focus never lands in a subtree that is still hidden.
 */
export function hideOutside(keep: Element | readonly Element[], root?: Document): () => void {
  const doc = root ?? (typeof document === "undefined" ? undefined : document);
  if (!doc?.body) return () => {};
  const targets = (Array.isArray(keep) ? keep : [keep]).filter(
    (n): n is Element => !!n && n.isConnected,
  );
  const kept = [...targets, ...doc.querySelectorAll(HIDE_OUTSIDE_KEEP)];
  const keepSet = new Set<Element>(kept);
  // Every ancestor of a kept node is walked through, never hidden.
  const path = new Set<Element>();
  for (const node of kept)
    for (let el = node.parentElement; el; el = el.parentElement) path.add(el);
  // A surface (or its container) an earlier hide still holds is shown again
  // while this one is open, and hidden again when it is released.
  const revealed: Element[] = [];
  for (const node of targets)
    for (let el: Element | null = node; el && el !== doc.body; el = el.parentElement)
      if ((counts.get(el) ?? 0) > 0 && el.getAttribute("aria-hidden") === "true") {
        el.removeAttribute("aria-hidden");
        revealed.push(el);
      }
  const hidden: Element[] = [];
  const walk = (parent: Element): void => {
    for (const child of parent.children) {
      if (keepSet.has(child) || SKIP.has(child.tagName)) continue;
      if (path.has(child)) walk(child);
      else if (hide(child)) hidden.push(child);
    }
  };
  walk(doc.body);
  let done = false;
  return () => {
    if (done) return;
    done = true;
    for (const el of hidden.reverse()) release(el);
    for (const el of revealed.reverse())
      if ((counts.get(el) ?? 0) > 0) el.setAttribute("aria-hidden", "true");
  };
}

function hide(el: Element): boolean {
  const n = counts.get(el) ?? 0;
  if (n === 0 && el.getAttribute("aria-hidden") === "true") return false; // the app's own
  if (n === 0) el.setAttribute("aria-hidden", "true");
  counts.set(el, n + 1);
  return true;
}

function release(el: Element): void {
  const n = (counts.get(el) ?? 0) - 1;
  if (n > 0) {
    counts.set(el, n);
    return;
  }
  counts.delete(el);
  el.removeAttribute("aria-hidden");
}

/**
 * Refuse a press towards bits-ui, so that the surface stays. bits-ui hands
 * over the browser's own event and reads `defaultPrevented`; after a finger
 * that event is the click, and to cancel it would cancel what the click does:
 * a button would not submit, a link would lead nowhere. So there only the
 * answer is written on it.
 */
export function refusePress(event: Event): void {
  if (event.type !== "click") return event.preventDefault();
  Object.defineProperty(event, "defaultPrevented", { configurable: true, value: true });
}

/**
 * The path of a press bits-ui hands over. It wraps one that was cancelled (the
 * mouse press on a menu's or a Select's trigger) in a Proxy, on which every
 * method of the event throws: there only the target is known.
 */
export function pressPath(event: Event): EventTarget[] {
  try {
    return event.composedPath();
  } catch {
    return event.target ? [event.target] : [];
  }
}

/**
 * For an overlay's outside-interaction handler: a press inside the toaster
 * is never "outside", so a toast's Undo runs and the surface under it stays.
 * Refuses such an event (the overlay then does not dismiss) and returns true;
 * returns false for any other event.
 */
export function ignoreToasterPress(event: Event): boolean {
  const inToaster =
    pressPath(event).some((n) => n instanceof Element && n.matches('[data-slot="toaster"]')) ||
    (event.target instanceof Element && !!event.target.closest('[data-slot="toaster"]'));
  if (inToaster) refusePress(event);
  return inToaster;
}
