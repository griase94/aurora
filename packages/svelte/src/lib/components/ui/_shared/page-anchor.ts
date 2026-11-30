/**
 * Where the page column stands on a very wide main area (an ultrawide
 * screen), shared by the shell that decides it and the parts of a page
 * that compose with it. The shell (AdminShell) provides it; a ListHead reads
 * it to decide whether its KPI strip docks as a rail beside the list.
 *
 *   "anchored": the column keeps its cap, its gutter to the sidebar stops
 *     growing at 8rem, the free space gathers on the right.
 *   "centred": the column centres in the main area (the older layout).
 *   "rail": anchored, AND from the rail breakpoint (2240px) every list page
 *     that has a KPI strip docks it as a 320px rail beside the list, so part
 *     of the free width carries numbers (one page did this alone before).
 */
import { getContext, setContext } from "svelte";

export type PageAnchor = "anchored" | "centred" | "rail";

const KEY = Symbol("aurora-page-anchor");

/** The shell provides its anchor; a getter, so a changed prop reaches readers. */
export function providePageAnchor(get: () => PageAnchor): void {
  setContext(KEY, get);
}

/** The anchor of the shell around this component, or undefined outside one. */
export function pageAnchor(): PageAnchor | undefined {
  return (getContext(KEY) as (() => PageAnchor) | undefined)?.();
}
