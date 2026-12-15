/**
 * The two mappings the old BottomSheet contract still needs: a dismissal
 * that goes Back over a history entry the caller owns, and the old
 * `portalProps` shape. Internal: BottomSheet's deprecated aliases and the
 * kit's own composers that keep their router state flag use them.
 */
import type { AuroraRouter } from "../_shared/aurora-router.js";

/**
 * Close a sheet whose open state is a router state flag the caller owns:
 * Back over the router's own shallow entry when one is on top, else
 * `fallback`, else clear the router's shallow state. Never `history.back()`
 * without an entry of the router's on top: on a phone that left the page.
 */
export function closeOverRouterEntry(router: AuroraRouter, fallback?: () => void): void {
  if (router.hasShallowEntry()) history.back();
  else if (fallback) fallback();
  else router.replaceState("", {});
}

/** The old `portalProps` (`{ to, disabled }`) as a `portal` value. */
export function portalFromProps(
  props: { to?: string | HTMLElement | null; disabled?: boolean } | undefined,
): HTMLElement | null | undefined {
  if (!props) return undefined;
  if (props.disabled) return null;
  const to = props.to;
  if (typeof to === "string")
    return typeof document === "undefined" ? undefined : (document.querySelector<HTMLElement>(to) ?? undefined);
  return to ?? undefined;
}
