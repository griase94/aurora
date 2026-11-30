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
