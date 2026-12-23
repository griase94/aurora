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

/**
 * The getter itself, for a component of the kit: take it while the component
 * starts and call it in a `$derived`, so a shell that changes its anchor
 * reaches the page.
 */
export function readPageAnchor(): () => PageAnchor | undefined {
  return (getContext(KEY) as (() => PageAnchor) | undefined) ?? (() => undefined);
}

/**
 * The anchor of the shell around this component at the moment of the call, or
 * undefined outside one. It reads the context, so call it while a component
 * starts; the value does not follow a later change.
 */
export function pageAnchor(): PageAnchor | undefined {
  return readPageAnchor()();
}
