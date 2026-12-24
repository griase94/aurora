/**
 * How a jump to a form field scrolls: `smooth`, unless the person asked the
 * system for less motion. An explicit `behavior` passed to `scrollIntoView`
 * overrides the CSS `scroll-behavior` that `motion.css` turns off under
 * reduced motion, so every scripted jump has to ask.
 */
export function jumpScrollBehavior(): ScrollBehavior {
  return typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "instant"
    : "smooth";
}

/** A field that is still empty, and where it is: an element id or a CSS selector. */
export interface FormGap {
  label: string;
  target: string;
}

/** A target that is an element's id; any other string is a CSS selector. */
export function isElementId(target: string): boolean {
  return /^[A-Za-z][\w:.-]*$/.test(target);
}

/** An id may look like a selector (`items[0].amount`), so the id is asked first, always. */
function find(target: string): HTMLElement | null {
  const byId = document.getElementById(target);
  if (byId || isElementId(target)) return byId;
  try {
    return document.querySelector<HTMLElement>(target);
  } catch {
    return null;
  }
}

/** What takes the focus of a group: its first control. */
const CONTROL =
  "input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), [tabindex]";

/**
 * Focus on `target` and the target in the middle of the screen. An element that
 * takes no focus itself (a group of radios) passes it to its first control; a
 * closed `<details>` around it opens. False where nothing took the focus: no
 * such element, or one that is switched off.
 */
export function jumpTo(target: string): boolean {
  const el = find(target);
  if (!el) return false;
  for (let box = el.closest("details"); box; box = box.parentElement?.closest("details") ?? null)
    box.open = true;
  const to = el.matches(CONTROL) ? el : (el.querySelector<HTMLElement>(CONTROL) ?? el);
  // A stand-in hands its focus on to the control it stands for, which lies outside it.
  let took = false;
  const heard = () => void (took = true);
  to.addEventListener("focus", heard);
  to.focus({ preventScroll: true });
  to.removeEventListener("focus", heard);
  el.scrollIntoView({ block: "center", behavior: jumpScrollBehavior() });
  return took || el.contains(document.activeElement);
}

/**
 * Whether the form around `node` holds an ErrorSummary (its live wrapper is
 * always mounted). Such a form announces a refused submit once, through the
 * summary; a field's own error line is then not a live region, or N fields
 * would speak over it.
 */
export function formHasSummary(node: HTMLElement | null | undefined): boolean {
  return Boolean(
    node?.closest("form")?.querySelector('[data-slot="error-summary-live"]'),
  );
}
