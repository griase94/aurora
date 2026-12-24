/**
 * Marks a scroll region with `data-more` while its contents continue under its
 * lower edge, and says in `--_more` how much is left (80px at most, more
 * changes nothing). overlay.css fades the region's last stretch by it where no
 * footer stands under the region: there a list that happens to be cut between
 * two rows would look complete, and a phone draws no scrollbar at rest.
 */
export function moreBelow(region: HTMLElement): void {
  const left = Math.round(region.scrollHeight - region.clientHeight - region.scrollTop);
  const more = left > 1;
  region.toggleAttribute("data-more", more);
  if (more) region.style.setProperty("--_more", `${Math.min(left, 80)}px`);
  else region.style.removeProperty("--_more");
}
