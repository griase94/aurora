/**
 * What the bar of a list's selection does, for the head around it: whether it
 * draws the exit, the count and select-all itself, and how much of the window's
 * foot it covers. An app docks any component there, so what is drawn is asked,
 * not where it stands.
 */

export interface SelectionFoot {
  /** The bar draws the selection's controls: the head's own line would say them twice. */
  says: boolean;
  /** The height in px of a StickyActionBar fixed to the window, 0 without one. */
  height: number;
}

/** What a SelectionBar calls its exit and its select-all; an app's own bar may mark its exit the same way. */
const NAMED = '[data-slot="selection-exit"], [data-slot="selection-all"]';

const drawn = (el: HTMLElement): boolean =>
  el.checkVisibility?.({ visibilityProperty: true }) ??
  el.getClientRects().length > 0;

/** The bar's own controls: the named ones, and the box that wears the words the head handed over. */
function controlsOf(host: HTMLElement, allLabel: string): HTMLElement[] {
  const words = (text: string | null | undefined) =>
    (text ?? "").replace(/\s+/g, " ").trim();
  const all = words(allLabel);
  const boxes = host.querySelectorAll<HTMLInputElement>(
    'input[type="checkbox"]',
  );
  return [
    ...host.querySelectorAll<HTMLElement>(NAMED),
    ...[...boxes].filter((box) =>
      words(
        box.getAttribute("aria-label") ?? box.closest("label")?.textContent,
      ).includes(all),
    ),
  ];
}

/**
 * Reports the foot in `host`, the element around the bar, now and whenever the
 * bar mounts late, is replaced, changes its size or the window does. A bar with
 * no control that can be told answers by the window, as the first paint does
 * (selection-fold.ts): from 48rem a drawn one is taken to say it all.
 */
export function watchSelectionFoot(
  host: HTMLElement,
  allLabel: () => string,
  report: (foot: SelectionFoot) => void,
): () => void {
  const bars = () =>
    [
      ...host.querySelectorAll<HTMLElement>(
        '[data-slot="sticky-action-bar"], [data-slot="selection-bar"]',
      ),
    ];
  const read = () => {
    const shown = bars().filter(drawn);
    const controls = controlsOf(host, allLabel());
    const fixed = shown.find(
      (bar) =>
        bar.dataset["slot"] === "sticky-action-bar" &&
        getComputedStyle(bar).position === "fixed",
    );
    report({
      says: controls.length
        ? controls.some(drawn)
        : shown.length > 0 && window.matchMedia("(width >= 48rem)").matches,
      height: fixed ? Math.round(fixed.getBoundingClientRect().height) : 0,
    });
  };
  const ro =
    typeof ResizeObserver === "undefined" ? null : new ResizeObserver(read);
  const watch = () => {
    ro?.disconnect();
    for (const bar of bars()) ro?.observe(bar);
    read();
  };
  const mo =
    typeof MutationObserver === "undefined"
      ? null
      : new MutationObserver(watch);
  mo?.observe(host, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class", "style", "hidden"],
  });
  window.addEventListener("resize", read);
  watch();
  return () => {
    ro?.disconnect();
    mo?.disconnect();
    window.removeEventListener("resize", read);
  };
}
