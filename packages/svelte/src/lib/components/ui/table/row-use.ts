/**
 * Whether a press does anything on the rows of a table. One look into its
 * bodies, taken when they change and stopped at the first find, so no style
 * has to ask it of every row. Loading, empty and failed rows say nothing.
 */

/** Controls by element or role. `role^="radio"` is a radio and its group. */
const CONTROLS =
  'a[href], button, input:not([type="hidden"]), select, textarea, summary, [contenteditable="true"], [role="button"], [role="link"], [role="checkbox"], [role="switch"], [role^="radio"], [role="slider"], [role="combobox"], [data-control-scope="row"]';

/** A row with an `onclick` or a selection; `data-hover="always"` is a reading aid. */
const PRESSED = '[data-hover=""]:not([aria-disabled])';

const STAND_IN = new Set([
  "table-skeleton-row",
  "table-empty",
  "table-error-row",
  "table-group",
]);

/** `press` or `read`; nothing while the table holds no rows. */
export function lookAtRows(
  table: HTMLTableElement,
): "press" | "read" | undefined {
  let rows = 0;
  for (const section of [...table.tBodies, table.tFoot])
    for (const row of section?.children ?? []) {
      if (STAND_IN.has(row.getAttribute("data-slot") ?? "")) continue;
      if (row.matches(PRESSED) || row.querySelector(CONTROLS)) return "press";
      if (section !== table.tFoot) rows++;
    }
  return rows > 0 ? "read" : undefined;
}

/**
 * Tells what the rows are for, now and after each change, before the browser
 * paints it. Under a coarse pointer only: nothing else depends on it. Once a
 * press is found it stays true, so a filter never moves the rows.
 */
export function watchRows(
  table: HTMLTableElement,
  tell: (use: "press" | "read") => void,
): () => void {
  const coarse = window.matchMedia?.("(pointer: coarse)");
  if (!coarse) return () => {};
  const observer = new MutationObserver(look);
  function look() {
    const use = lookAtRows(table);
    if (use) tell(use);
    if (use === "press") stop();
  }
  function start() {
    observer.disconnect();
    if (!coarse!.matches) return;
    observer.observe(table, {
      childList: true,
      subtree: true,
      attributeFilter: [
        "data-hover",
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
}
