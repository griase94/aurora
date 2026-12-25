/** Writes how much lies beyond one edge: 80px at most, more changes nothing. */
function mark(region: HTMLElement, name: string, size: string, hidden: number) {
  const px = Math.round(hidden);
  region.toggleAttribute(name, px > 1);
  if (px > 1) region.style.setProperty(size, `${Math.min(px, 80)}px`);
  else region.style.removeProperty(size);
}

/**
 * Marks a scroll region with `data-more` while its contents continue under its
 * lower edge, and says in `--_more` how much is left. overlay.css fades the
 * region's last stretch by it where no footer stands under the region: there a
 * list that happens to be cut between two rows would look complete, and a
 * phone draws no scrollbar at rest.
 */
export function moreBelow(region: HTMLElement): void {
  mark(region, "data-more", "--_more", region.scrollHeight - region.clientHeight - region.scrollTop);
}

/** The same for the upper edge, `data-more-above` and `--_above`: for a region without a header. */
export function moreAbove(region: HTMLElement): void {
  mark(region, "data-more-above", "--_above", region.scrollTop);
}
