/**
 * Whether the line of a list's head may take the place of the app shell's top
 * bar (`pinAt="bar"`), and how tall that place is. The shell does the taking
 * (`data-takes-bar`, app-shell.css); this says when to ask for it.
 */

/** The place of the shell's top bar. */
export interface BarPlace {
  /** The bar's height in px without the safe area: the line is at least as tall. */
  line: number;
  /** What the shell pins over the page in px: the bar, and a banner above it. */
  under: number;
}

/**
 * The custom property that is 1 while the shell has its phone form (below
 * 40rem, or its `railFrom`). The shell sets it on its main (app-shell.css),
 * beside the rules that put a line in the bar's place.
 */
export const BAR_PLACE_FLAG = "--list-head-narrow";

/**
 * Reports the bar's place for the line in `scope`, or null while there is none:
 * no shell around it, a box of its own that scrolls, a shell past its phone form, or one
 * whose links stand in a strip under the bar. `box` is what the line sticks in,
 * null for the page. Asked again when the shell, its bar or its insets change.
 */
export function watchBarPlace(
  scope: HTMLElement,
  box: HTMLElement | null,
  report: (place: BarPlace | null) => void,
): () => void {
  const main = scope.closest<HTMLElement>('[data-slot="app-shell-main"]');
  const shell = main?.closest<HTMLElement>('[data-slot="app-shell"]');
  const bar = shell?.querySelector<HTMLElement>(
    '[data-slot="app-shell-topbar"]',
  );
  if (!shell || !bar || (box && box !== main)) {
    report(null);
    return () => {};
  }
  const read = () => {
    const narrow =
      getComputedStyle(scope).getPropertyValue(BAR_PLACE_FLAG).trim() === "1";
    // The strip of links would be covered with the bar.
    const strip =
      shell.dataset["model"] === "top" && !shell.hasAttribute("data-bottom");
    const height = bar.getBoundingClientRect().height;
    if (!narrow || strip || height <= 0) return report(null);
    const root = getComputedStyle(document.documentElement);
    report({
      line: height - (parseFloat(getComputedStyle(bar).paddingTop) || 0),
      under:
        parseFloat(root.getPropertyValue("--au-app-shell-inset-top")) || 0,
    });
  };
  const ro =
    typeof ResizeObserver === "undefined" ? null : new ResizeObserver(read);
  ro?.observe(shell);
  ro?.observe(bar);
  const mo =
    typeof MutationObserver === "undefined" ? null : new MutationObserver(read);
  mo?.observe(shell, {
    attributes: true,
    attributeFilter: ["data-model", "data-bottom", "data-rail-from", "data-phone"],
  });
  // The shell writes its measured inset on the root element.
  mo?.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["style"],
  });
  read();
  return () => {
    ro?.disconnect();
    mo?.disconnect();
  };
}
