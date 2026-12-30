/**
 * Marks a surface that scrolls itself with `data-scrolled` from its first
 * scrolled pixel: from there on text passes under the X, which then stands on
 * a plate of the surface's colour (dialog.css, sheet.css). At rest there is
 * nothing under it, so nothing is drawn.
 */
export function surfaceScrolled(surface: HTMLElement): () => void {
  const mark = () => surface.toggleAttribute("data-scrolled", surface.scrollTop > 0);
  mark();
  surface.addEventListener("scroll", mark, { passive: true });
  return () => surface.removeEventListener("scroll", mark);
}
