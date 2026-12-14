// The token sheet switches Dark on `.dark`, `data-aurora-mode="dark"`, and
// `data-aurora-mode="system"` while the OS prefers dark. The three Dark field
// roles in styles/form-fields.css must resolve Dark under every one of those,
// so a consumer that sets only the attribute gets the Dark well and icon.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { unlayer } from "./helpers/unlayer";

const css = unlayer(
  readFileSync("packages/svelte/src/lib/styles/form-fields.css", "utf8"),
);

const ROLES = [
  "--field-invalid-icon",
  "--segment-track",
  "--segment-track-edge",
];

/** Selector lists of every rule that declares `role`, with the enclosing at-rule prelude. */
function declaring(role: string): { at: string; selectors: string[] }[] {
  const out: { at: string; selectors: string[] }[] = [];
  const re = /(?:@media ([^{]+)\{\s*)?([^{}@]+)\{([^{}]*)\}/g;
  for (const m of css.matchAll(re)) {
    if (new RegExp(`${role}:`).test(m[3] ?? "")) {
      out.push({
        at: (m[1] ?? "").trim(),
        selectors: (m[2] ?? "").split(",").map((s) => s.trim()),
      });
    }
  }
  return out;
}

describe.each(ROLES)(
  "%s resolves Dark under every token-sheet switch",
  (role) => {
    const rules = declaring(role);

    it('declares Dark for [data-aurora-mode="dark"]', () => {
      expect(
        rules.some(
          (r) => !r.at && r.selectors.includes('[data-aurora-mode="dark"]'),
        ),
      ).toBe(true);
    });

    it('declares Dark for [data-aurora-mode="system"] under prefers-color-scheme: dark', () => {
      expect(
        rules.some(
          (r) =>
            /prefers-color-scheme:\s*dark/.test(r.at) &&
            r.selectors.includes('[data-aurora-mode="system"]'),
        ),
      ).toBe(true);
    });

    it("keeps .dark", () => {
      expect(rules.some((r) => r.selectors.includes(".dark"))).toBe(true);
    });
  },
);
