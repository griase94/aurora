/**
 * Whether a press does something on the rows of a table that says it only
 * reads. One look into its bodies, taken when they change and stopped at the
 * first find, so no style has to ask it of every row.
 */

/** Controls by element or role. `role^="radio"` is a radio and its group. */
const CONTROLS =
  'a[href], button, input:not([type="hidden"]), select, textarea, summary, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="link"], [role="checkbox"], [role="switch"], [role^="radio"], [role="slider"], [role="combobox"], [role="spinbutton"], [role="textbox"], [role^="menuitem"], [role="tab"], [data-control-scope="row"], [data-press]:not([aria-disabled="true"])';

/** A row with an `onclick` or a selection; `data-hover="always"` is a reading aid. */
const PRESSED = '[data-hover=""]:not([aria-disabled])';

/** Rows of the table itself: a retry button in one says nothing of the rows to come. */
const OWN_ROWS = new Set([
  "table-group",
  "table-skeleton-row",
  "table-empty",
  "table-error-row",
]);

const HANDLERS = [
  "onclick",
  "onclickcapture",
  "ondblclick",
  "oncontextmenu",
  "onpointerdown",
  "onpointerdowncapture",
  "onpointerup",
  "onmousedown",
  "onmouseup",
  "ontouchstart",
  "ontouchend",
] as const;

/** The mark of a row or cell that takes a press itself: a listener leaves no trace in the page. */
export function pressMark(props: object): "" | undefined {
  const given = props as Record<string, unknown>;
  return HANDLERS.some((name) => given[name]) ? "" : undefined;
}

/** Something in the rows can be pressed, the totals included. */
export function holdsPress(table: HTMLTableElement): boolean {
  for (const section of [...table.tBodies, table.tFoot])
    for (const row of section?.children ?? []) {
      if (OWN_ROWS.has(row.getAttribute("data-slot") ?? "")) continue;
      if (row.matches(`${PRESSED}, ${CONTROLS}`) || row.querySelector(CONTROLS))
        return true;
    }
  return false;
}

/**
 * Watches a table that says it only reads and tells once, before the browser
 * paints it, when a press is there after all. Under a coarse pointer only:
 * nothing else depends on it.
 */
export function watchForPress(
  found: () => void,
): (table: HTMLTableElement) => (() => void) | undefined {
  return (table) => {
    const coarse = window.matchMedia?.("(pointer: coarse)");
    if (!coarse) return;
    const observer = new MutationObserver(look);
    function look() {
      if (!holdsPress(table)) return;
      stop();
      found();
    }
    function start() {
      observer.disconnect();
      if (!coarse!.matches) return;
      observer.observe(table, {
        childList: true,
        subtree: true,
        attributeFilter: [
          "data-hover",
          "data-press",
          "aria-disabled",
          "href",
          "role",
          "contenteditable",
          "data-control-scope",
        ],
      });
      look();
    }
    function stop() {
      observer.disconnect();
      coarse!.removeEventListener("change", start);
    }
    coarse.addEventListener("change", start);
    start();
    return stop;
  };
}
