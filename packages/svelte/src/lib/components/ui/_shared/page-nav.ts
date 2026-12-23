/**
 * Whether a navigation stands inside a page (PageShell) or belongs to the app
 * around it. Two current places on one screen must not wear the same mark, so
 * a SideNav inside a page takes the neutral one unless it names its own.
 */
import { getContext, setContext } from "svelte";

const KEY = Symbol("aurora-page-nav");

/** PageShell says so for everything inside it. */
export function provideInsidePage(): void {
  setContext(KEY, true);
}

/** True inside a PageShell. */
export function insidePage(): boolean {
  return getContext(KEY) === true;
}
