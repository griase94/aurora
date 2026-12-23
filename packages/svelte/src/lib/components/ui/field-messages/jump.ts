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

/** A target that is an element's id; any other string is a CSS selector. */
export function isElementId(target: string): boolean {
  return /^[A-Za-z][\w:.-]*$/.test(target);
}

/**
 * Focus on `target` and the target in the middle of the screen. An element that
 * takes no focus itself (a group of radios) passes it to its first control.
 * False where the page has no such element.
 */
export function jumpTo(target: string): boolean {
  const el = isElementId(target)
    ? document.getElementById(target)
    : document.querySelector<HTMLElement>(target);
  if (!el) return false;
  el.focus({ preventScroll: true });
  if (document.activeElement !== el)
    el.querySelector<HTMLElement>(
      "input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), [tabindex]",
    )?.focus({ preventScroll: true });
  el.scrollIntoView({ block: "center", behavior: jumpScrollBehavior() });
  return true;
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
