/**
 * The public status vocabulary: Stable, Beta,
 * Deprecated, as text badges, the same words in the Atlas and the Handbook.
 * The words come from the one shared function, `publicStatus` in
 * ../status-ladder.ts (the cross-lane contract with the Handbook); this file
 * only maps the Atlas's marks onto it.
 *
 * A component with nothing on show ("none") has no public status at all.
 */
import type { Mark } from "./meta";
import { publicStatus as words } from "../status-ladder";

export type PublicStatus = "stable" | "beta" | "deprecated";

export function publicStatus(mark: Mark): PublicStatus | null {
  if (mark === "none") return null;
  const ladder =
    mark === "stable" ? "stable" : mark === "gap" ? "gap" : "unverified";
  return words(ladder, mark === "deprecated").toLowerCase() as PublicStatus;
}
