/**
 * `cn()` is the most-imported function in the repo and had no test at all.
 *
 * What is actually pinned here is not clsx — it is the assumption that
 * `twMerge` runs WITHOUT `extendTailwindMerge` and still classifies this
 * repo's own utilities correctly. That works only because every design token
 * is registered as a `--color-*` / `--shadow-*` custom property in
 * `src/app.css`, so tailwind-merge recognises `text-ink-500` as a text COLOUR
 * and `text-[13px]` as a font SIZE and keeps both.
 *
 * Introduce a token whose name reads like a different utility group and
 * assertion 2 breaks. That is the point: the break should be loud, not a
 * class silently swallowed at some callsite.
 */
import { describe, expect, it } from "vitest";
import { cn } from "./utils.js";

describe("cn()", () => {
  it("keeps the last class of a group and both classes of different groups", () => {
    // Same group (text colour): the later one wins.
    expect(cn("text-ink-500", "text-ink-900")).toBe("text-ink-900");

    // Different groups (text colour vs font size): both survive.
    expect(cn("text-ink-500", "text-[13px]")).toBe("text-ink-500 text-[13px]");

    // The card-edge chain the Kit canon and EntityRow both stand on.
    expect(
      cn("shadow-(--shadow-card-edge)", "shadow-(--shadow-card-edge-lift)"),
    ).toBe("shadow-(--shadow-card-edge-lift)");

    // Falsy entries drop out instead of becoming "false" / "0" in the DOM.
    expect(cn("a", false, null, undefined, "", 0, "b")).toBe("a b");

    // No arguments is an empty string, not "undefined".
    expect(cn()).toBe("");
  });
});
