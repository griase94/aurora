import { watchContent } from "./watch-content.js";

/**
 * Marks a footer whose actions do not share one row with `data-stacked`: they
 * fill their lines then, as in a docked footer (overlay.css), instead of each
 * ending where its own words do. CSS cannot tell that a row has wrapped. A
 * button grows after the lines are broken, so the mark never changes what is
 * measured here.
 */
export function stackedActions(footer: HTMLElement): () => void {
  return watchContent(footer, () => {
    let end = -Infinity;
    let stacked = false;
    for (const child of footer.children) {
      if (!(child instanceof HTMLElement) || !child.offsetHeight) continue;
      if (end > -Infinity && child.offsetTop >= end) stacked = true;
      end = child.offsetTop + child.offsetHeight;
    }
    footer.toggleAttribute("data-stacked", stacked);
  });
}
