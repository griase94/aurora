/**
 * Where portalled surfaces mount. The order: the nearest `setOverlayPortal`
 * target (an OverlayScope sets one for its subtree), then the Aurora
 * context's portal slot, then `document.body`.
 */
import { getContext, hasContext, setContext } from "svelte";
import { useAurora } from "../_shared/aurora-context.js";

type PortalTarget = HTMLElement | (() => HTMLElement | null | undefined);

const KEY = Symbol.for("aurora.overlay-portal");

/**
 * Mount every overlay below the calling component into `target`; pass a
 * function when the element is bound later. Call during component
 * initialisation.
 */
export function setOverlayPortal(target: PortalTarget): void {
  setContext(KEY, target);
}

/**
 * The Aurora context's portal slot, read when the surface mounts: the
 * context is captured now, its `portal` getter is read later, so a slot
 * given as a function or set by a reactive provider is current.
 * Call during component initialisation.
 */
function contextPortal(): () => HTMLElement | null | undefined {
  const ctx = useAurora();
  return () => {
    const slot = ctx.portal;
    return typeof slot === "function" ? slot() : slot;
  };
}

/**
 * The portal target in effect here, as a function to call when the surface
 * mounts (a scope's element is bound after its children initialise).
 * `null` on the server. Call during component initialisation.
 */
export function useOverlayPortal(): () => HTMLElement | null {
  const own = hasContext(KEY) ? getContext<PortalTarget>(KEY) : undefined;
  const slot = contextPortal();
  return () => {
    if (typeof document === "undefined") return null;
    const near = typeof own === "function" ? own() : own;
    return near ?? slot() ?? document.body;
  };
}

/**
 * The portal target in effect here, resolved now: the nearest
 * `setOverlayPortal` target, the context's portal slot, else
 * `document.body`; `null` on the server. Call during component
 * initialisation; use `useOverlayPortal` when the target may not be bound yet.
 */
export function getOverlayPortal(): HTMLElement | null {
  return useOverlayPortal()();
}
