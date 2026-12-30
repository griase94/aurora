/**
 * What the old BottomSheet contract still needs: a dismissal that goes Back
 * over a history entry the caller owns, and the old `portalProps` shape. Internal: BottomSheet's deprecated aliases and the
 * kit's own composers that keep their router state flag use them.
 */
import { getContext, hasContext, setContext } from "svelte";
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

/** The old `portalProps` shape. */
export type LegacyPortalProps = { to?: string | HTMLElement | null; disabled?: boolean };

const PASSED_PORTAL_PROPS = Symbol.for("aurora.bottom-sheet.portal-props");

/**
 * A composer over BottomSheet (FilterSheet) hands its own `portalProps` down
 * without BottomSheet's deprecation warning. The value goes on to
 * Sheet.Content unresolved, so a selector `to` is looked up when the sheet
 * opens, not when it mounts. Call during component initialisation.
 */
export function passPortalProps(get: () => LegacyPortalProps | undefined): void {
  setContext(PASSED_PORTAL_PROPS, get);
}

/** BottomSheet: the `portalProps` a composer above passed, cleared for nested sheets. Call during component initialisation. */
export function takePortalProps(): (() => LegacyPortalProps | undefined) | undefined {
  const get = hasContext(PASSED_PORTAL_PROPS)
    ? getContext<(() => LegacyPortalProps | undefined) | undefined>(PASSED_PORTAL_PROPS)
    : undefined;
  setContext(PASSED_PORTAL_PROPS, undefined);
  return get;
}
