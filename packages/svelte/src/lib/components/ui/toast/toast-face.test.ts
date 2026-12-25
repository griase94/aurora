import { describe, expect, it } from "vitest";
import { TOAST_FACE, type ToastFace } from "./face";
import { TOAST_TYPE_TONE, toastFaceStyle } from "./Toaster.svelte";
import { toneVar } from "../_shared/tone";

/** The face as a map: `--success-bg` → its value. */
function parse(face: ToastFace): Record<string, string> {
  return Object.fromEntries(
    toastFaceStyle(face)
      .split("; ")
      .map((d) => d.split(/:\s(.+)/).slice(0, 2) as [string, string]),
  );
}

describe("toast faces speak the core Tone", () => {
  it("draws panel by default: the raised surface, the tone in the panel and in the description's ink", () => {
    expect(TOAST_FACE).toBe("panel");
    const shipped = parse(TOAST_FACE);
    for (const [type, tone] of Object.entries(TOAST_TYPE_TONE)) {
      expect(shipped[`--${type}-bg`], type).toBe("var(--color-popover)");
      expect(shipped[`--${type}-text`], type).toBe("var(--color-popover-foreground)");
      // The tile, one step above the ground: the tint is darker than the raised surface in Dark and reads as a hole.
      expect(shipped[`--${type}-tile`], type).toBe(`var(--sev-${tone}-tile)`);
      expect(shipped[`--${type}-mark`], type).toBe(toneVar(tone, "onTint"));
      expect(shipped[`--${type}-desc`], type).toBe(toneVar(tone, "onTint"));
    }
  });

  it("tint puts every typed toast on its tone's tint, the description in the tone's ink", () => {
    const tint = parse("tint");
    for (const [type, tone] of Object.entries(TOAST_TYPE_TONE)) {
      expect(tint[`--${type}-bg`], type).toBe(toneVar(tone, "tint"));
      expect(tint[`--${type}-border`], type).toBe(toneVar(tone, "edge"));
      expect(tint[`--${type}-text`], type).toBe(toneVar(tone, "onTint"));
      expect(tint[`--${type}-desc`], type).toBe(toneVar(tone, "onTint"));
      expect(tint[`--${type}-tile`], type).toBe(`var(--sev-${tone}-tile)`);
    }
  });

  it.each(["panel", "tint", "quiet"] as const)("%s: every colour slot is set, from tokens only", (face) => {
    const vars = parse(face);
    for (const type of Object.keys(TOAST_TYPE_TONE)) {
      for (const part of ["bg", "border", "text", "mark", "tile", "desc"]) {
        const value = vars[`--${type}-${part}`];
        expect(value, `${face} ${type}-${part}`).toBeTruthy();
        expect(value).not.toMatch(/hsl|rgb|#[0-9a-f]{3,8}\b/i);
      }
    }
  });

  it("quiet tints none: the tone only in the icon tile", () => {
    const quiet = parse("quiet");
    for (const type of Object.keys(TOAST_TYPE_TONE)) {
      expect(quiet[`--${type}-bg`]).toBe("var(--color-popover)");
      expect(quiet[`--${type}-desc`]).toBe("var(--ink-700)");
    }
  });
});
