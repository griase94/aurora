// The token sheet switches Dark on `.dark`, `data-aurora-mode="dark"`, and
// `data-aurora-mode="system"` while the OS prefers dark. The Dark field
// roles in styles/form-fields.css must resolve Dark under every one of those,
// so a consumer that sets only the attribute gets the Dark well and icon.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { unlayer } from "./helpers/unlayer";

const css = unlayer(
  readFileSync("packages/svelte/src/lib/styles/form-fields.css", "utf8"),
).replace(/\/\*[\s\S]*?\*\//g, "");

const ROLES = [
  "--field-invalid-icon",
  "--segment-track",
  "--segment-track-edge",
  "--segment-chip-ground",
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

    it("starts from Light on a part of the page with its own brand", () => {
      const light = rules.find((r) => !r.at && r.selectors.includes(":root"));
      expect(light?.selectors).toEqual([
        ":root",
        "[data-aurora-brand]",
        "[data-theme]",
      ]);
    });

    it("keeps .dark", () => {
      expect(rules.some((r) => r.selectors.includes(".dark"))).toBe(true);
    });

    // The token sheet gives a brand on a part of the page Light values unless
    // that same element is Dark: a role left out would come from the page.
    it("resolves Light, before Dark, for a brand of its own on a part of the page", () => {
      const light = rules.findIndex(
        (r) => !r.at && r.selectors.includes("[data-aurora-brand]"),
      );
      const dark = rules.findIndex((r) =>
        r.selectors.includes('[data-aurora-mode="dark"]'),
      );
      expect(light).toBeGreaterThanOrEqual(0);
      expect(light).toBeLessThan(dark);
    });
  },
);

it("the chosen segment has a ground of its own in every Dark, and none in Light", () => {
  const values = [...css.matchAll(/--segment-chip-ground:\s*([^;]+);/g)].map(
    (m) => m[1],
  );
  expect(values).toEqual([
    "initial",
    "var(--au-surface-overlay)",
    "var(--au-surface-overlay)",
  ]);
});

it("--segment-chip stays the app's: only a control that is off as a whole sets it", () => {
  const values = [...css.matchAll(/--segment-chip:\s*([^;]+);/g)].map(
    (m) => m[1],
  );
  expect(values).toEqual(["var(--au-disabled-fill)"]);
});

it("a brand on a part of the page draws its own caret and scrollbar", () => {
  const base = readFileSync("packages/svelte/src/lib/styles/base.css", "utf8");
  const scopes = /([^{}]+)\{[^{}]*caret-color:/.exec(
    base.replace(/\/\*[\s\S]*?\*\//g, ""),
  )![1]!;
  expect(scopes.split(",").map((s) => s.trim())).toEqual([
    ":root",
    "[data-aurora-brand]",
    "[data-theme]",
  ]);
});

describe("flash.css --flash-blend: screen under every Dark switch", () => {
  const flash = unlayer(
    readFileSync("packages/svelte/src/lib/motion/flash.css", "utf8"),
  );
  const re = /(?:@media ([^{]+)\{\s*)?([^{}@]+)\{([^{}]*)\}/g;
  const rules = [...flash.matchAll(re)]
    .filter((m) => /--flash-blend:\s*screen/.test(m[3] ?? ""))
    .map((m) => ({
      at: (m[1] ?? "").trim(),
      sel: (m[2] ?? "").replace(/\s+/g, " ").trim(),
    }));

  it("gives a Light part of a Dark page multiply back, before Dark", () => {
    const light = flash.indexOf(":where([data-theme], [data-aurora-brand])");
    expect(flash.slice(light)).toMatch(/^[^{]+\{\s*--flash-blend: multiply;/);
    expect(light).toBeGreaterThanOrEqual(0);
    expect(light).toBeLessThan(flash.indexOf(":where(.dark"));
  });

  it('pins screen for [data-aurora-mode="dark"] (and .dark)', () => {
    expect(
      rules.some(
        (r) =>
          !r.at &&
          r.sel.includes('[data-aurora-mode="dark"]') &&
          r.sel.includes(".dark"),
      ),
    ).toBe(true);
  });

  it('pins screen for [data-aurora-mode="system"] under prefers-color-scheme: dark', () => {
    expect(
      rules.some(
        (r) =>
          /prefers-color-scheme:\s*dark/.test(r.at) &&
          r.sel.includes('[data-aurora-mode="system"]'),
      ),
    ).toBe(true);
  });
});
