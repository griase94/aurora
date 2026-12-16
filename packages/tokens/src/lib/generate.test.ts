// @vitest-environment node
/**
 * The token list and what is generated from it.
 *
 * - No generated file is stale.
 * - The tiers hold: a core role carries no colour literal, `core.css` names
 *   no colour of the default brand, every Aurora token is `--au-*`.
 * - The deprecated names are unambiguous, and the Tailwind mapping points at
 *   tokens that exist and never at itself.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { staleFiles } from "../../scripts/generate.js";
import {
  CONTROL_ROW_RULE,
  COARSE_POINTER,
  cssValue,
  aliasTable,
  densityScope,
  BRAND_SCOPE,
  OUTSIDE_DENSITY,
  renderTokensCss,
  renderBrandCss,
  renderCustomPropertiesJson,
  renderDeprecatedJson,
  renderCoreCss,
  renderModeBlocks,
  renderThemeLines,
  splitLightDark,
} from "./generate.js";
import {
  ALIAS_DEPRECATION,
  ALIAS_NOTES,
  AURORA_TOKENS,
  BRAND_SLOTS,
  CORE_TOKENS,
  DEPRECATED_ALIASES,
  PRODUCT_TOKENS,
  TOKENS,
  token,
} from "./tokens/index.js";
import type { TokenDef } from "./tokens/types.js";
import {
  TAILWIND_COLORS,
  TAILWIND_SHADOWS,
  TAILWIND_SPACING,
} from "./tokens/tailwind.js";
import { hex, parseColor } from "./brand/color.js";

const LIB = dirname(fileURLToPath(import.meta.url));
const read = (file: string) => readFileSync(resolve(LIB, file), "utf8");

/** Every colour literal in a text, as opaque sRGB hex (alpha dropped). */
function solids(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(
    /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch|color)\([^()]*\)/gi,
  )) {
    try {
      out.push(hex(parseColor(m[0])));
    } catch {
      // A function with a var() inside is no literal.
    }
  }
  return out;
}

/**
 * A stylesheet as a consumer's build ships it: through Lightning CSS (Vite's
 * CSS pipeline), with light-dark() lowered and colour fallbacks added.
 */
function compiled(css: string): string {
  const fromVite = createRequire(
    createRequire(import.meta.url).resolve("vite"),
  );
  const { transform } = fromVite("lightningcss") as {
    transform: (o: object) => { code: Uint8Array };
  };
  return new TextDecoder().decode(
    transform({
      filename: "probe.css",
      code: new TextEncoder().encode(css),
      targets: { chrome: 100 << 16, safari: 15 << 16, firefox: 100 << 16 },
    }).code,
  );
}

const COLOUR_LITERAL =
  /#[0-9a-f]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color)\(/i;

describe("the DTCG export", () => {
  const light = JSON.parse(read("tokens.json"));
  const dark = JSON.parse(read("tokens.dark.json"));

  it("keeps a pure reference as an alias, so a tool keeps the tiers", () => {
    const refs = CORE_TOKENS.filter(
      (t) =>
        t.type === "color" &&
        /^var\(--au-ref-[\w-]+\)$/.test(t.light) &&
        (t.dark === undefined || t.dark === t.light),
    );
    expect(refs.length).toBeGreaterThan(0);
    for (const t of refs)
      expect(light[t.tier][t.name].$value, t.name).toBe(
        `{ref.${t.light.slice(6, -1)}}`,
      );
  });

  it("has one document per mode with the same names", () => {
    const names = (doc: Record<string, Record<string, unknown>>) =>
      Object.entries(doc)
        .filter(([k]) => !k.startsWith("$"))
        .flatMap(([tier, group]) =>
          Object.keys(group)
            .filter((k) => !k.startsWith("$"))
            .map((k) => `${tier}.${k}`),
        );
    expect(names(dark)).toEqual(names(light));
    // A role that differs between the modes differs between the documents.
    expect(dark.sys["au-surface"].$value.hex).toBe(
      light.sys["au-surface"].$extensions["org.aurora"].dark.hex,
    );
    expect(dark.sys["au-surface"].$value.hex).not.toBe(
      light.sys["au-surface"].$value.hex,
    );
  });
});

describe("the wide-gamut block", () => {
  it("comes before the Dark block, so a Light P3 value never beats a Dark value", () => {
    for (const file of ["brands/default.css", "aurora.css"]) {
      const css = read(file);
      const p3 = css.indexOf("@media (color-gamut: p3)");
      const dark = css.indexOf("/* Dark: the values this mode restates. */");
      expect(p3, file).toBeGreaterThan(0);
      expect(p3, file).toBeLessThan(dark);
    }
    // A P3 value with a Dark half of its own follows the Dark block.
    const css = renderBrandCss({
      id: "x",
      values: {
        "au-identity": {
          light: "#ff0000",
          dark: "oklch(0.7 0.1 20)",
          p3: { light: "oklch(0.6 0.3 20)", dark: "oklch(0.75 0.3 20)" },
        },
      },
    });
    const darkBlock = css.indexOf("/* Dark: the values this mode restates. */");
    const p3Dark = css.lastIndexOf("@media (color-gamut: p3)");
    expect(p3Dark).toBeGreaterThan(darkBlock);
    expect(css.slice(p3Dark)).toContain("--au-identity: oklch(0.75 0.3 20);");
  });
});

describe("generated token files", () => {
  it("are what `pnpm tokens:gen` writes from the token list today", async () => {
    expect(
      await staleFiles(),
      "the token list moved: run `pnpm tokens:gen` and commit the files",
    ).toEqual([]);
  });
});

describe("token tiers", () => {
  it("names every Aurora token --au-*, and no product token", () => {
    expect(AURORA_TOKENS.filter((t) => !t.name.startsWith("au-"))).toEqual([]);
    expect(PRODUCT_TOKENS.filter((t) => t.name.startsWith("au-"))).toEqual([]);
    expect(
      AURORA_TOKENS.filter(
        (t) => t.tier === "ref" && !t.name.startsWith("au-ref-"),
      ),
    ).toEqual([]);
  });

  it("declares every name once", () => {
    const names = [
      ...TOKENS.map((t) => t.name),
      ...AURORA_TOKENS.flatMap((t) => t.aliases ?? []),
    ];
    const twice = names.filter((n, i) => names.indexOf(n) !== i);
    expect(twice).toEqual([]);
  });

  it("keeps colour literals out of the core roles: a role is a reference or a formula", () => {
    const offenders = CORE_TOKENS.filter(
      (t) =>
        t.tier !== "ref" &&
        (COLOUR_LITERAL.test(t.light) || COLOUR_LITERAL.test(t.dark ?? "")),
    ).map((t) => `--${t.name}: ${t.light}`);
    expect(offenders).toEqual([]);
  });

  it("holds literals only in primitives and brand slots", () => {
    const refs = CORE_TOKENS.filter((t) => t.tier === "ref");
    expect(refs.length).toBeGreaterThan(0);
    for (const t of refs) expect(t.light, t.name).toMatch(COLOUR_LITERAL);
  });

  it("core.css names no colour of the default brand, in any notation, compiled", () => {
    // Every colour of the default brand, minus a named list of colours a
    // brand may share with the core (white text, the black a fill is
    // darkened with). Not minus whatever the core happens to hold: a brand
    // hue that enters the core through the token list must be caught.
    const SHARED = new Set(["#ffffff", "#000000"]);
    const brand = new Set(
      BRAND_SLOTS.flatMap((t) =>
        [t.light, t.dark ?? "", t.p3?.light ?? "", t.p3?.dark ?? ""].flatMap(
          solids,
        ),
      ).filter((c) => !SHARED.has(c)),
    );
    // The identity pink, the fill, the partner, the gradient's purple: the
    // guard would be empty talk if the list were.
    expect([...brand]).toEqual(
      expect.arrayContaining(["#ff1e8c", "#d6116f", "#c411b5", "#a855f7"]),
    );
    const leaks = (css: string) =>
      [...new Set(solids(compiled(css)))].filter((c) => brand.has(c));
    expect(leaks(read("core.css"))).toEqual([]);
    // Inversion: a new core primitive in a brand hue, added to the token
    // list (not to the file by hand), is caught in the generated core.
    const leak: TokenDef = {
      name: "au-ref-leak-9",
      tier: "ref",
      owner: "core",
      type: "color",
      group: "Primitives",
      light: "#a855f7",
      description: "a brand hue that slipped into the core",
    };
    expect(leaks(renderCoreCss([...CORE_TOKENS, leak]))).toEqual(["#a855f7"]);
    // Inversion: a brand hue written as rgb() or oklch() is caught too, and
    // the same scan finds the brand's hues in the brand file.
    expect(
      leaks(`${read("core.css")}\n:root { --au-x-leak: rgb(255 30 140); }`),
    ).toEqual(["#ff1e8c"]);
    expect(leaks(`:root { --au-x-leak: oklch(0.5707 0.2244 1.28); }`)).toEqual([
      "#d6116f",
    ]);
    expect(leaks(read("brands/default.css"))).toEqual(
      expect.arrayContaining(["#ff1e8c", "#d6116f", "#c411b5"]),
    );
  });

  it("core.css and the brand file carry no deprecated name and no product token", () => {
    const declared = (css: string) =>
      [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(--[\w-]+)\s*:/g)].map(
        (m) => m[1]!,
      );
    for (const file of ["core.css", "brands/default.css"]) {
      expect(
        declared(read(file)).filter((n) => !n.startsWith("--au-")),
        file,
      ).toEqual([]);
    }
    expect(
      declared(read("product.css")).filter((n) => n.startsWith("--au-")),
    ).toEqual([]);
  });

  it("references only tokens that exist", () => {
    const missing: string[] = [];
    for (const t of TOKENS)
      for (const value of [t.light, t.dark ?? "", t.p3?.light ?? ""])
        for (const m of value.matchAll(/var\(--([\w-]+)/g))
          if (!token(m[1]!)) missing.push(`--${t.name} reads --${m[1]}`);
    expect(missing).toEqual([]);
  });
});

describe("deprecated names", () => {
  it("each resolves to one --au-* token", () => {
    for (const [alias, name] of Object.entries(DEPRECATED_ALIASES)) {
      expect(alias.startsWith("au-"), alias).toBe(false);
      expect(token(name)?.name, alias).toBe(name);
    }
    expect(Object.keys(DEPRECATED_ALIASES).length).toBeGreaterThan(150);
  });

  it("name their replacement and no removal version, in every output (C-DEPRECATED-1)", () => {
    expect(ALIAS_DEPRECATION).toBe(
      "@deprecated Use the --au-* token it resolves to.",
    );
    expect(ALIAS_DEPRECATION).not.toMatch(/remove/i);
    expect(read("aliases.css")).toContain(ALIAS_DEPRECATION);
    expect(read("aurora.css")).toContain(ALIAS_DEPRECATION);
    const dtcg = JSON.parse(read("tokens.json")) as {
      sys: Record<string, { $extensions: Record<string, unknown> }>;
    };
    const card = dtcg.sys["au-surface-raised"]!.$extensions[
      "org.aurora"
    ] as Record<string, unknown>;
    expect(card["deprecatedAliasesNote"]).toBe(ALIAS_DEPRECATION);
    expect(aliasTable()[0]).toMatchObject({ since: "0.1" });
    expect(aliasTable()[0]).not.toHaveProperty("removeIn");
  });

  it("aliases.css declares each as a var() of its token, and nothing else", () => {
    const css = read("aliases.css").replace(/\/\*[\s\S]*?\*\//g, "");
    const lines = [...css.matchAll(/--([\w-]+):\s*var\(--([\w-]+)\);/g)];
    expect(Object.fromEntries(lines.map((m) => [m[1], m[2]]))).toEqual(
      DEPRECATED_ALIASES,
    );
  });

  it("an alias note names a deprecated name that exists", () => {
    for (const alias of Object.keys(ALIAS_NOTES))
      expect(DEPRECATED_ALIASES[alias], alias).toBeDefined();
  });
});

describe("deprecated.json and custom-properties.json", () => {
  const deprecated = JSON.parse(read("deprecated.json"));
  const properties = JSON.parse(read("custom-properties.json"));
  const sorted = (o: object) => Object.keys(o).sort();

  it("have the shape and sorted keys tools rely on", () => {
    for (const doc of [deprecated, properties]) {
      expect(doc.version).toBe(1);
      expect(Object.keys(doc.names)).toEqual(sorted(doc.names));
    }
    for (const [name, entry] of Object.entries<Record<string, unknown>>(
      deprecated.names,
    )) {
      expect(name).toMatch(/^--[\w-]+$/);
      expect(typeof entry["since"]).toBe("string");
      expect(entry).not.toHaveProperty("removeIn");
    }
  });

  it("name a replacement that is a token in tokens.json, or none", () => {
    const light = JSON.parse(read("tokens.json"));
    // Colours are keyed `au-x` under their tier, every other kind `--au-x`
    // under an extension block: collect both, at any depth.
    const known = new Set<string>();
    const walk = (node: unknown) => {
      if (typeof node !== "object" || node === null) return;
      for (const [k, v] of Object.entries(node)) {
        if (/^(--)?au-/.test(k)) known.add(k.replace(/^(--)?/, "--"));
        walk(v);
      }
    };
    walk(light);
    for (const [name, entry] of Object.entries<{ replacedBy: string | null }>(
      deprecated.names,
    ))
      if (entry.replacedBy !== null)
        expect(known.has(entry.replacedBy), name).toBe(true);
    expect(Object.keys(deprecated.names)).toEqual(
      aliasTable()
        .map((a) => a.old)
        .sort(),
    );
  });

  it("declare each custom property once, in the first sheet that does", () => {
    expect(properties.source).toBeUndefined();
    const sheets = {
      "core.css": ".a{--x:1;--y:1}",
      "brands/default.css": ".a{--y:2;--z:2}/* --hidden: 3 */",
      "aliases.css": ".a{--z:3;--w:var(--x)}",
    };
    expect(JSON.parse(renderCustomPropertiesJson(sheets)).names).toEqual({
      "--w": { source: "aliases.css" },
      "--x": { source: "core.css" },
      "--y": { source: "core.css" },
      "--z": { source: "brands/default.css" },
    });
    expect(properties.names["--au-surface"]).toBeDefined();
    expect(properties.names["--accent"].source).toBe("aliases.css");
    expect(properties.names).not.toHaveProperty("--au-ref-nonexistent");
  });

  it("match a fresh render", () => {
    expect(read("deprecated.json")).toBe(renderDeprecatedJson());
  });
});

describe("Tailwind mapping", () => {
  it("maps every utility to a token that exists, none to itself", () => {
    for (const [utility, name] of Object.entries(TAILWIND_COLORS)) {
      expect(token(name), `--color-${utility}`).toBeDefined();
      expect(name, `--color-${utility}`).not.toBe(`color-${utility}`);
    }
    for (const [utility, name] of Object.entries(TAILWIND_SPACING))
      expect(token(name), `--spacing-${utility}`).toBeDefined();
    for (const [utility, name] of Object.entries(TAILWIND_SHADOWS))
      expect(token(name), `--shadow-${utility}`).toBeDefined();
  });

  it("points Aurora's utilities at --au-* tokens and lists the product tier apart", () => {
    const lines = renderThemeLines();
    const split = lines.indexOf("/* The product tier (deprecated with it). */");
    expect(split).toBeGreaterThan(0);
    for (const line of lines.slice(0, split).filter((l) => l.startsWith("--")))
      expect(line).toMatch(/: var\(--au-[\w-]+\);$/);
    for (const line of lines.slice(split).filter((l) => l.startsWith("--")))
      expect(line).not.toMatch(/var\(--au-/);
  });
});

describe("light-dark()", () => {
  it("wraps a colour that differs and leaves the rest to the Dark block", () => {
    expect(cssValue("color", "#ffffff", "#101010")).toEqual({
      base: "light-dark(#ffffff, #101010)",
    });
    expect(cssValue("color", "#ffffff", "#ffffff")).toEqual({
      base: "#ffffff",
    });
    expect(cssValue("percentage", "13%", "18%")).toEqual({
      base: "13%",
      dark: "18%",
    });
    // A pair with an OKLCH literal keeps two declarations: a build tool's
    // lab() fallback rewrites a whole declaration, and must never turn the
    // white of the other half into lab(100% 0 0).
    expect(cssValue("color", "#ffffff", "oklch(0.21 0.026 295)")).toEqual({
      base: "#ffffff",
      dark: "oklch(0.21 0.026 295)",
    });
    expect(
      cssValue(
        "color",
        "color-mix(in oklch, var(--a) 9%, var(--b))",
        "color-mix(in oklch, var(--a) 10%, var(--b))",
      ).dark,
    ).toBeUndefined();
  });

  it("splits a value per mode, nested calls and commas included", () => {
    expect(splitLightDark("light-dark(#fff, oklch(0.2 0.02 295))")).toEqual({
      light: "#fff",
      dark: "oklch(0.2 0.02 295)",
    });
    expect(
      splitLightDark(
        "linear-gradient(135deg, light-dark(#fff1f6, #100315) 0%, light-dark(rgb(1 2 3 / 0.1), rgb(1 2 3 / 0.2)) 100%)",
      ),
    ).toEqual({
      light: "linear-gradient(135deg, #fff1f6 0%, rgb(1 2 3 / 0.1) 100%)",
      dark: "linear-gradient(135deg, #100315 0%, rgb(1 2 3 / 0.2) 100%)",
    });
    expect(
      splitLightDark(
        "light-dark(color-mix(in oklab, var(--a) 15%, var(--b)), color-mix(in oklab, var(--a) 28%, var(--b)))",
      ),
    ).toEqual({
      light: "color-mix(in oklab, var(--a) 15%, var(--b))",
      dark: "color-mix(in oklab, var(--a) 28%, var(--b))",
    });
    expect(splitLightDark("13%")).toEqual({ light: "13%", dark: "13%" });
  });
});

describe("mode blocks", () => {
  const blocks = renderModeBlocks(TOKENS);

  it("give every name a Light value and restate only what Dark changes", () => {
    const [light, dark] = blocks.split('[data-theme="aurora"].dark {');
    expect(light).toContain("--au-surface: #ffffff;");
    expect(light).toContain("--background: #ffffff;");
    expect(dark).toContain("--au-surface: oklch(0.165 0.022 295);");
    expect(dark).toContain("--background: oklch(0.165 0.022 295);");
    expect(dark).toContain("--au-tint-mix: 18%;");
    // The fill is the same in both modes.
    expect(dark).not.toContain("--au-primary-fill:");
    expect(blocks).not.toContain("light-dark(");
  });
});

describe("renderBrandCss", () => {
  it("writes a brand's slots under its own selector, Dark values that are no colour apart", () => {
    const css = renderBrandCss({
      id: "demo",
      values: {
        "au-surface": { light: "#ffffff", dark: "#101010" },
        "au-glow-brand": { light: "0 1px 2px red", dark: "0 2px 4px red" },
      },
    });
    expect(css).toContain('[data-aurora-brand="demo"] {');
    expect(css).toContain("--au-surface: light-dark(#ffffff, #101010);");
    expect(css).toContain("--au-glow-brand: 0 1px 2px red;");
    expect(css).toContain("--au-glow-brand: 0 2px 4px red;");
    expect(css).toContain("@layer aurora.tokens {");
    expect(css).toContain("@media (prefers-color-scheme: dark)");
  });

  it("refuses a name outside the brand contract", () => {
    expect(() =>
      renderBrandCss({
        id: "demo",
        values: { "au-critical-fill": { light: "pink" } },
      }),
    ).toThrow(/not a slot of the brand contract/);
  });

  it("writes plain values and a Dark block for a stylesheet served as it is", () => {
    const css = renderBrandCss({
      id: "demo",
      lightDark: false,
      values: {
        "au-surface": { light: "#ffffff", dark: "#101010" },
        "au-shell-ground": {
          light:
            "linear-gradient(light-dark(#fff, #000), light-dark(#eee, #111))",
        },
      },
    });
    expect(css).not.toContain("light-dark(");
    expect(css).toContain("--au-surface: #ffffff;");
    expect(css).toContain("--au-surface: #101010;");
    expect(css).toContain("--au-shell-ground: linear-gradient(#000, #111);");
  });

  it("leaves a runtime brand unlayered", () => {
    const css = renderBrandCss({
      id: "demo",
      layer: false,
      values: { "au-surface": { light: "#fff" } },
    });
    expect(css).not.toContain("@layer");
  });
});

describe("pointer and density scopes", () => {
  const probe: TokenDef = {
    name: "au-probe-h",
    tier: "sys",
    owner: "core",
    type: "dimension",
    group: "Probe",
    light: "2.5rem",
    coarse: "2.75rem",
    density: {
      compact: { value: "2rem", coarse: "2.75rem" },
      touch: { value: "3rem" },
    },
    description: "probe",
  };
  const plain: TokenDef = { ...probe, name: "au-probe-plain" };
  delete (plain as { coarse?: string }).coarse;
  delete (plain as { density?: unknown }).density;
  const css = renderTokensCss({ tokens: [probe, plain], selector: ".s" });

  /** The declarations of the first block whose selector starts with `head`. */
  const block = (text: string, head: string): string => {
    const at = text.indexOf(head);
    expect(at, head).toBeGreaterThanOrEqual(0);
    return text.slice(at, text.indexOf("}", at));
  };

  it("writes a coarse-pointer block with the coarse value only", () => {
    const coarse = block(css, COARSE_POINTER);
    expect(coarse).toContain("--au-probe-h: 2.75rem;");
    expect(coarse).not.toContain("au-probe-plain");
  });

  it("writes one block per density the token restates, after the base", () => {
    const base = css.indexOf(".s {");
    const compact = css.indexOf(densityScope("compact"));
    const touch = css.indexOf(densityScope("touch"));
    expect(base).toBeGreaterThanOrEqual(0);
    expect(compact).toBeGreaterThan(base);
    expect(touch).toBeGreaterThan(compact);
    expect(block(css, densityScope("compact"))).toContain(
      "--au-probe-h: 2rem;",
    );
    expect(block(css, densityScope("touch"))).toContain("--au-probe-h: 3rem;");
  });

  it("a density the map leaves out restates the comfortable values", () => {
    const kiosk = block(css, densityScope("kiosk"));
    expect(kiosk).toContain("--au-probe-h: 2.5rem;");
    const after = css.slice(css.indexOf(densityScope("kiosk")));
    const coarse = after.slice(after.indexOf(COARSE_POINTER));
    expect(block(coarse, densityScope("kiosk"))).toContain(
      "--au-probe-h: 2.75rem;",
    );
  });

  it("restates the default under a comfortable scope, so it wins inside a compact one", () => {
    expect(block(css, densityScope("comfortable"))).toContain(
      "--au-probe-h: 2.5rem;",
    );
  });

  it("gives a density scope its own coarse values after its fine ones", () => {
    const after = css.slice(css.indexOf(densityScope("compact")));
    const coarse = after.indexOf(COARSE_POINTER);
    expect(coarse).toBeGreaterThan(0);
    expect(block(after.slice(coarse), densityScope("compact"))).toContain(
      "--au-probe-h: 2.75rem;",
    );
    // touch has no coarse value of its own: one value for every pointer
    const touch = css.slice(
      css.indexOf(densityScope("touch")),
      css.indexOf(densityScope("kiosk")),
    );
    expect(touch).not.toContain(COARSE_POINTER);
  });

  it("declares the sizes a density moves only outside every density scope", () => {
    expect(densityScope("compact")).toBe(
      ':where([data-aurora-density="compact"])',
    );
    expect(block(css, ".s {")).not.toContain("au-probe-h");
    expect(block(css, ".s {")).toContain("--au-probe-plain: 2.5rem;");
    expect(block(css, `.s${OUTSIDE_DENSITY} {`)).toContain(
      "--au-probe-h: 2.5rem;",
    );
  });

  describe("nested scopes: the nearest density wins", () => {
    // Every rule is :where() (specificity 0), so the cascade is source
    // order: the last rule that matches an element declares its value, and
    // an element no rule matches inherits from its parent. happy-dom cannot
    // match a complex selector inside :not(), so OUTSIDE_DENSITY is
    // evaluated with closest(); the other selectors are the emitted ones.
    const brandCss = renderTokensCss({
      tokens: [probe],
      selector: BRAND_SCOPE,
      layer: false,
    });
    const value = (sel: string) =>
      /--au-probe-h: ([^;]+);/.exec(block(brandCss, `${sel} {`))![1];
    const rules: [(el: Element) => boolean, string][] = [
      [
        (el) =>
          el.matches(BRAND_SCOPE) &&
          !el.parentElement?.closest("[data-aurora-density]"),
        value(`${BRAND_SCOPE}${OUTSIDE_DENSITY}`),
      ],
      ...(["comfortable", "compact", "touch", "kiosk"] as const).map(
        (d) =>
          [
            (el: Element) => el.matches(densityScope(d)),
            value(densityScope(d)),
          ] as [(el: Element) => boolean, string],
      ),
    ];
    it("emits the outside rule before every density block", () => {
      const outside = brandCss.indexOf(`${BRAND_SCOPE}${OUTSIDE_DENSITY} {`);
      expect(outside).toBeGreaterThan(0);
      for (const d of ["comfortable", "compact", "touch", "kiosk"] as const)
        expect(brandCss.indexOf(densityScope(d))).toBeGreaterThan(outside);
    });
    const resolve = (el: Element | null): string | undefined => {
      if (!el) return undefined;
      let own: string | undefined;
      for (const [matches, v] of rules) if (matches(el)) own = v;
      return own ?? resolve(el.parentElement);
    };
    /** Nest one element per attribute list, return the innermost. */
    const nest = async (...attrs: string[]): Promise<Element> => {
      const { Window } = await import("happy-dom");
      const doc = new Window().document;
      let html = '<div id="in" data-aurora-brand></div>';
      for (const a of [...attrs].reverse()) html = `<div ${a}>${html}</div>`;
      doc.body.innerHTML = `<div data-aurora-brand>${html}</div>`;
      return doc.getElementById("in") as unknown as Element;
    };
    it.each([
      [["compact", "comfortable"], "2.5rem"],
      [["comfortable", "compact"], "2rem"],
      [["compact", "touch"], "3rem"],
      [["touch", "compact"], "2rem"],
      [["compact", "kiosk"], "2.5rem"],
      [["touch"], "3rem"],
      [[], "2.5rem"],
    ] as const)("a brand inside %j reads %s", async (scopes, want) => {
      const el = await nest(...scopes.map((d) => `data-aurora-density="${d}"`));
      expect(resolve(el)).toBe(want);
    });
    it("a brand scope that names its own density reads it", async () => {
      const el = await nest('data-aurora-density="compact"');
      el.setAttribute("data-aurora-density", "touch");
      expect(resolve(el)).toBe("3rem");
    });
  });

  it("core.css ends with the row scope rule, after every density block", () => {
    const core = read("core.css");
    const row = core.indexOf('[data-control-scope="row"]');
    expect(row).toBeGreaterThan(core.lastIndexOf("data-aurora-density"));
    expect(CONTROL_ROW_RULE).toContain(
      "--au-control-h-md: var(--au-control-h-row);",
    );
    expect(read("aurora.css")).toContain('[data-control-scope="row"]');
  });
});
