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

/** What a deprecated Dialog.Portal or Sheet.Portal hands to the Content below. */
interface SurfacePortal {
  near: () => HTMLElement | null;
  outer: () => HTMLElement | null;
  inPlace: () => boolean;
}
const SURFACE = Symbol.for("aurora.surface-portal");

/**
 * Mount the next Content below into `to` (an element or a selector; without
 * one the target above holds), or in place while `inPlace` is true. The
 * Content claims it, so what opens inside that Content is not affected.
 * Internal: the deprecated Dialog.Portal and Sheet.Portal. Call during
 * component initialisation.
 */
export function offerSurfacePortal(
  to: () => string | HTMLElement | null | undefined,
  inPlace: () => boolean,
): void {
  const outer = useOverlayPortal();
  const near = () => {
    if (typeof document === "undefined") return null;
    const target = to();
    return (typeof target === "string" ? document.querySelector<HTMLElement>(target) : target) ?? outer();
  };
  setOverlayPortal(near);
  setContext(SURFACE, { near, outer, inPlace } satisfies SurfacePortal);
}

/**
 * Where a Dialog or Sheet Content mounts, and whether in place; its own
 * subtree gets the target from before the portal it claimed. Internal. Call
 * during component initialisation, before the Content sets a target itself.
 */
export function claimSurfacePortal(): {
  target: () => HTMLElement | null;
  inPlace: () => boolean;
} {
  const target = useOverlayPortal();
  const offer = getContext<SurfacePortal | undefined>(SURFACE);
  if (!offer) return { target, inPlace: () => false };
  // An OverlayScope in between set its own target: that one stays.
  if (getContext(KEY) === offer.near) setOverlayPortal(offer.outer);
  setContext(SURFACE, undefined);
  return { target, inPlace: offer.inPlace };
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
