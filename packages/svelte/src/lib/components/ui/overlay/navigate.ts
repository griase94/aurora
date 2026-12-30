import { useAurora } from "../_shared/aurora-context.js";
import { leaveSurface } from "./traversal.js";

/**
 * Navigate out of an open Dialog, Sheet or BottomSheet: with a `historyEntry`
 * the surface closes and takes that entry along, then the page opens. Back
 * from there shows the page before, with the surface closed. An entry the app
 * pushed itself stays: Back returns to it as it was, a sheet that opens by it
 * included. A surface with a `historyEntry` closes before the page opens, also
 * where a `beforeNavigate` then cancels: ask about unsaved changes first.
 *
 * Call it during component initialisation: it reads the AuroraContext router
 * there and returns the function that navigates.
 */
export function useNavigateFromOverlay(): (href: string) => void {
  const { router } = useAurora();
  return (href) => leaveSurface(router, href);
}
