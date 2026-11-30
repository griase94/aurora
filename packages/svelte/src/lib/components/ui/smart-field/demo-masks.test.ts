import { describe, expect, it } from "vitest";
import { applyInsert } from "./edit-model.js";
import { memberNoMask } from "./demo-masks.js";

describe("memberNoMask: the Mask paste contract", () => {
  it("a paste drops the stray character and keeps every digit after it", () => {
    const r = applyInsert(memberNoMask, "", 0, 0, "2026-07x18", "paste");
    expect(r.raw).toBe("20260718");
    expect(r.refused?.glyph).toBe("x");
    expect(r.refused?.more).toBeUndefined();
  });

  it("counts every further character it dropped", () => {
    const r = applyInsert(memberNoMask, "", 0, 0, "M-2026x07y1z8", "paste");
    expect(r.raw).toBe("20260718");
    expect(r.refused?.glyph).toBe("x");
    expect(r.refused?.more).toBe(2);
  });

  it("a typed key that does not fit changes nothing", () => {
    const r = applyInsert(memberNoMask, "2026", 4, 4, "x", "type");
    expect(r.raw).toBe("2026");
    expect(r.refused?.glyph).toBe("x");
  });
});
