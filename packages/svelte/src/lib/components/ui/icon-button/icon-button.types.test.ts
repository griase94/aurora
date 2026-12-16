/**
 * What the types enforce for Button and IconButton, and what the runtime does with the rest.
 * Button's `variant` and `tone` are flat props, so an invalid pair compiles and renders neutral.
 */
import { describe, it, expect } from "vitest";
import type { IconButtonProps } from "./IconButton.svelte";
import { resolveButtonLook, type ButtonLook, type ButtonProps } from "../button/index.js";

describe("Button and IconButton types", () => {
  it("IconButton takes the emphasis names only, never the old variant names", () => {
    const ok: IconButtonProps["variant"] = "ghost";
    // @ts-expect-error an old variant name is not an IconButton variant
    const old: IconButtonProps["variant"] = "danger";
    expect([ok, old]).toHaveLength(2);
  });

  it("a tone outside the vocabulary is a type error", () => {
    // @ts-expect-error "loud" is not a ButtonTone
    const bad: ButtonProps = { tone: "loud" };
    expect(bad).toBeTruthy();
  });

  it("ButtonLook refuses an invalid pair for a caller that types its own", () => {
    const ok = { variant: "secondary", tone: "warn" } satisfies ButtonLook;
    // @ts-expect-error ghost has no warn tone
    const bad: ButtonLook = { variant: "ghost", tone: "warn" };
    expect([ok, bad]).toHaveLength(2);
  });

  it("an invalid pair Button's flat props let through renders neutral", () => {
    expect(resolveButtonLook("ghost", "warn")).toEqual({ variant: "ghost", tone: "neutral", look: "ghost" });
    expect(resolveButtonLook("link", "success").tone).toBe("neutral");
  });
});
