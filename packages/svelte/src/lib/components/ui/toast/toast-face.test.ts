import { describe, expect, it } from "vitest";
import { TOAST_FACE, TOAST_TYPE_TONE, toastFaceStyle, type ToastFace } from "./sonner.svelte";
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
  it("ships the owner's pick B: every typed toast on its tone's tint", () => {
    expect(TOAST_FACE).toBe("tint");
    const shipped = parse(TOAST_FACE);
    for (const [type, tone] of Object.entries(TOAST_TYPE_TONE)) {
      expect(shipped[`--${type}-bg`], type).toBe(toneVar(tone, "tint"));
      expect(shipped[`--${type}-border`], type).toBe(toneVar(tone, "edge"));
      expect(shipped[`--${type}-text`], type).toBe(toneVar(tone, "onTint"));
      expect(shipped[`--${type}-desc`], type).toBe(toneVar(tone, "onTint"));
    }
  });

  it.each(["loud", "tint", "quiet"] as const)("%s: every sonner colour slot is set, from tokens only", (face) => {
    const vars = parse(face);
    for (const type of Object.keys(TOAST_TYPE_TONE)) {
      for (const part of ["bg", "border", "text", "mark", "desc"]) {
        const value = vars[`--${type}-${part}`];
        expect(value, `${face} ${type}-${part}`).toBeTruthy();
        // sonner's own palette is hsl(); the kit never writes a literal colour.
        expect(value).not.toMatch(/hsl|rgb|#[0-9a-f]{3,8}\b/i);
      }
    }
  });

  it("loud: only warning and error are tinted; success and info carry their tone in the icon", () => {
    const vars = parse("loud");
    expect(vars["--error-bg"]).toBe(toneVar("critical", "tint"));
    expect(vars["--warning-bg"]).toBe(toneVar("warn", "tint"));
    expect(vars["--error-text"]).toBe(toneVar("critical", "onTint"));
    expect(vars["--success-bg"]).toBe("var(--color-popover)");
    expect(vars["--info-bg"]).toBe("var(--color-popover)");
    expect(vars["--success-mark"]).toBe(toneVar("success", "dot"));
    expect(vars["--info-mark"]).toBe(toneVar("info", "dot"));
  });

  it("tint tints every type; quiet tints none", () => {
    const tint = parse("tint");
    const quiet = parse("quiet");
    for (const [type, tone] of Object.entries(TOAST_TYPE_TONE)) {
      expect(tint[`--${type}-bg`]).toBe(toneVar(tone, "tint"));
      expect(quiet[`--${type}-bg`]).toBe("var(--color-popover)");
    }
  });
});
