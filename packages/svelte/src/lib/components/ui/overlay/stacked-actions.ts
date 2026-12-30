import { watchContent } from "./watch-content.js";

/**
 * Marks a footer whose actions do not share one row with `data-stacked`: they
 * fill their lines then, as in a docked footer (overlay.css), instead of each
 * ending where its own words do. CSS cannot tell that a row has wrapped. A
 * button grows after the lines are broken, so the mark never changes what is
 * measured here.
 *
 * `data-row` says that they do share the footer's own row. A layout of the
 * app's (a grid, a column) has no such row, and keeps its own widths.
 */
export function stackedActions(footer: HTMLElement): () => void {
  return watchContent(footer, () => {
    let end = -Infinity;
    let stacked = false;
    // A form without a box (`display: contents`) leaves its button in the row.
    const actions = [...footer.children].flatMap((el) =>
      getComputedStyle(el).display === "contents" ? [...el.children] : el,
    );
    for (const child of actions) {
      if (!(child instanceof HTMLElement) || !child.offsetHeight) continue;
      if (end > -Infinity && child.offsetTop >= end) stacked = true;
      end = child.offsetTop + child.offsetHeight;
    }
    const { display, flexDirection } = getComputedStyle(footer);
    footer.toggleAttribute("data-stacked", stacked);
    footer.toggleAttribute("data-row", !stacked && display === "flex" && !flexDirection.startsWith("column"));
  });
}
