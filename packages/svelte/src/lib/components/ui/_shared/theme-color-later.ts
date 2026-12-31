/**
 * The page's theme-color, loaded once a page is up: nothing waits for it, and
 * no part carries it that only reads the context. A page that cannot load it
 * keeps the tags it came with.
 */
import type { ThemeColorClaim } from "./theme-color.js";

/** `claimThemeColor` of theme-color.ts, for an effect: returns its release. */
export function claimThemeColorLater(claim: () => ThemeColorClaim, last = false): () => void {
  let release: (() => void) | undefined;
  let gone = false;
  import("./theme-color.js").then(
    ({ claimThemeColor }) => {
      if (!gone) release = claimThemeColor(claim, last);
    },
    () => {},
  );
  return () => {
    gone = true;
    release?.();
  };
}
