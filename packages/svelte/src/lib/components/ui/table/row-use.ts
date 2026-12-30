/**
 * Whether a press does anything on the rows of a table. One look into its
 * bodies, taken when they change and stopped at the first find, so no style
 * has to ask it of every row.
 */
import type { TableRowUse } from "./types.js";

/** Controls by element or role. `role^="radio"` is a radio and its group. */
const CONTROLS =
  'a[href], button, input:not([type="hidden"]), select, textarea, summary, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="link"], [role="checkbox"], [role="switch"], [role^="radio"], [role="slider"], [role="combobox"], [role="spinbutton"], [role="textbox"], [role^="menuitem"], [role="tab"], [data-control-scope="row"], [data-press]:not([aria-disabled="true"])';

/** A row with an `onclick` or a selection; `data-hover="always"` is a reading aid. */
const PRESSED = '[data-hover=""]:not([aria-disabled])';

/** Rows that stand for those to come. */
const STAND_IN = new Set([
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

/** `press` or `read`; nothing while one of its bodies has yet to show its rows. */
export function lookAtRows(
  table: HTMLTableElement,
): "press" | "read" | undefined {
  let rows = 0;
  // A body without a row of its own: what comes may bring a press.
  let waits = table.tBodies.length === 0;
  for (const section of [...table.tBodies, table.tFoot]) {
    const before = rows;
    for (const row of section?.children ?? []) {
      const slot = row.getAttribute("data-slot") ?? "";
      if (STAND_IN.has(slot) || slot === "table-group") continue;
      if (row.matches(`${PRESSED}, ${CONTROLS}`) || row.querySelector(CONTROLS))
        return "press";
      rows++;
    }
    if (section !== table.tFoot && rows === before) waits = true;
  }
  return rows > 0 && !waits ? "read" : undefined;
}

/**
 * Tells what the rows are for, before the browser paints it. Under a coarse
 * pointer only: nothing else depends on it. With `auto`, that they only read is
 * told by the first look alone, and not if the table has been on screen already
 * (`shown`: the server drew it): rows that came later, or were seen before,
 * would get lower under the reader's eyes. A press is told whenever it comes
 * and stays true, so a filter never moves the rows. A table that has the touch
 * height anyway is not watched.
 */
export function watchRows(
  rowUse: TableRowUse,
  shown: boolean,
  tell: (use: "press" | "read" | undefined) => void,
): (table: HTMLTableElement) => (() => void) | undefined {
  return (table) => {
    const coarse = window.matchMedia?.("(pointer: coarse)");
    if (!coarse || rowUse === "press") return;
    const observer = new MutationObserver(() => {
      if (lookAtRows(table) === "press") found();
    });
    function found() {
      tell("press");
      stop();
    }
    function start(first: boolean) {
      observer.disconnect();
      if (!coarse!.matches) return;
      const use = lookAtRows(table);
      if (use === "press") return found();
      const reads = rowUse === "read" || (first && use === "read");
      // Also takes back what an earlier look found: a table is low only while it is watched.
      tell(reads ? "read" : undefined);
      if (reads)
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
    }
    // Another pointer changes every height anyway: the table looks afresh.
    function change() {
      start(true);
    }
    function stop() {
      observer.disconnect();
      coarse!.removeEventListener("change", change);
    }
    coarse.addEventListener("change", change);
    start(!shown);
    return stop;
  };
}
