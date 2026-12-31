/**
 * What the old BottomSheet contract still needs: a dismissal that goes Back
 * over a history entry the caller owns. Internal: BottomSheet's deprecated aliases and the
 * kit's own composers that keep their router state flag use them.
 */
import type { AuroraRouter } from "../_shared/aurora-router.js";
import { popEntry } from "../overlay/traversal.js";

/**
 * Close a sheet whose open state is a router state flag the caller owns:
 * Back over the router's own shallow entry when one is on top, else
 * `fallback`, else clear the router's shallow state. Never `history.back()`
 * without an entry of the router's on top: on a phone that left the page.
 */
export function closeOverRouterEntry(router: AuroraRouter, fallback?: () => void): void {
  if (router.hasShallowEntry()) popEntry(router);
  else if (fallback) fallback();
  else router.replaceState("", {});
}

/**
 * The same for a sheet of the kit's own that opens by `flag` in the router's
 * state: without an entry only the flag goes. A dialog around the sheet may
 * have its key in that state, and would take its loss for a Back.
 */
export function closeRouterFlag(router: AuroraRouter, flag: string): void {
  closeOverRouterEntry(router, () => router.replaceState("", { ...router.state, [flag]: undefined }));
}
