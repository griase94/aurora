import { useAurora } from "../_shared/aurora-context.js";
import { leaveSurface } from "./traversal.js";

/**
 * Navigate out of an open Dialog, Sheet or BottomSheet: with a `historyEntry`
 * the surface closes and takes that entry along, then the page opens. Back
 * from there shows the page before, with the surface closed. A shallow entry
 * of your own that lies on top goes the same way.
 *
 * Call it during component initialisation: it reads the AuroraContext router
 * there and returns the function that navigates.
 */
export function useNavigateFromOverlay(): (href: string) => void {
  const { router } = useAurora();
  return (href) => leaveSurface(router, href);
}
