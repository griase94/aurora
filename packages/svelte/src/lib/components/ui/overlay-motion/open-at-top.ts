/**
 * An overlay opens at its top. The initial focus (bits-ui, or a caller's
 * onOpenAutoFocus) scrolls the focused control into view inside the
 * surface: a typed-phrase field, or Abbrechen in the sticky footer. When
 * the surface overflows (a phone at 200 % text, a long DSGVO confirm at
 * 320) it then opened scrolled to its end, the title and the consequence
 * above the fold. Once focus has landed, the surface and its
 * scroll regions go back to the top; the focused control keeps focus and
 * scrolls back into view as soon as the person types or tabs.
 *
 * A region whose content opens elsewhere keeps its place: a list that starts
 * at the chosen option marks itself `data-opens-at-choice`.
 */
const REGIONS = '[data-scroll-region], [class*="overflow-y-auto"], [class*="overflow-auto"]';

export function openAtTop(surface: HTMLElement | null | undefined): void {
  if (!surface || typeof requestAnimationFrame === "undefined") return;
  const reset = () => {
    for (const el of [surface, ...surface.querySelectorAll<HTMLElement>(REGIONS)]) {
      if (el.scrollTop && (el === surface || !el.querySelector("[data-opens-at-choice]"))) el.scrollTop = 0;
    }
  };
  // The focus call runs right after the open handler, then layout settles.
  queueMicrotask(reset);
  requestAnimationFrame(() => {
    reset();
    requestAnimationFrame(reset);
  });
}
