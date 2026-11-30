// @vitest-environment node
/**
 * Atlas sets the sources' emphasis capitals in lower case (calm.ts),
 * and every keymap effect a page prints starts with a capital („one stop for the whole group…“ beside „First press: Reveals…“).
 */
import { describe, expect, it } from "vitest";
import { calm } from "../../apps/docs/src/lib/kit/showcase/plugins/calm";
import { storyFacts } from "../../apps/docs/scripts/kit-index";

describe("calm", () => {
  it("lowers emphasis inside a sentence and keeps a sentence's first capital", () => {
    expect(calm("exactly ONE Auslage")).toBe("exactly one Auslage");
    expect(calm("ONE stop for the whole group")).toBe(
      "One stop for the whole group",
    );
    expect(calm("Done. NEVER twice")).toBe("Done. Never twice");
    expect(calm("IBAN and EÜR stay")).toBe("IBAN and EÜR stay");
  });

  it("leaves every keymap effect starting with a capital", () => {
    const off = storyFacts()
      .flatMap((f) =>
        f.keyboard.map((k) => ({ f: f.file, e: calm(k.effect).trim() })),
      )
      .filter(({ e }) => e && !/^[A-ZÄÖÜ0-9„"`(«]/.test(e))
      .map(({ f, e }) => `${f}: ${e.slice(0, 60)}`);
    expect(off).toEqual([]);
  });
});
