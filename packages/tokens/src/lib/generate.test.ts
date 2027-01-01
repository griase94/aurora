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
  attributeScope,
  axisRoles,
  CONTROL_ROW_RULE,
  COARSE_POINTER,
  WIDE_SCREEN,
  MORE_CONTRAST,
  cssValue,
  aliasTable,
  densityScope,
  BRAND_SCOPE,
  brandsInScope,
  OUTSIDE_DENSITY,
  outsideScopes,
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
  FLAT_PRIMARY,
  LOOK_AXES,
  PRODUCT_TOKENS,
  RENAMED_SLOTS,
  TOKENS,
  token,
} from "./tokens/index.js";
import type { LookAxis, TokenDef } from "./tokens/types.js";
import {
  TAILWIND_COLORS,
  TAILWIND_SHADOWS,
  TAILWIND_SPACING,
} from "./tokens/tailwind.js";
import { contrast, hex, parseColor } from "./brand/color.js";
import { brandTokenMaps } from "./brand/contract.js";
import { flatten, resolveColor, substitute, toHex } from "./brand/resolve.js";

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
        !t.look &&
        (COLOUR_LITERAL.test(t.light) || COLOUR_LITERAL.test(t.dark ?? "")),
    ).map((t) => `--${t.name}: ${t.light}`);
    expect(offenders).toEqual([]);
  });

  it("holds literals only in primitives, colour knobs and brand slots", () => {
    // A primitive that a look axis moves names its knob, and the knob holds
    // the literal.
    const refs = CORE_TOKENS.filter((t) => t.tier === "ref");
    expect(refs.length).toBeGreaterThan(0);
    for (const t of refs) {
      const knob = /^var\(--([\w-]+)\)$/.exec(t.light)?.[1];
      if (knob) expect(token(knob)?.look, t.name).toBeDefined();
      expect(knob ? token(knob)!.light : t.light, t.name).toMatch(
        COLOUR_LITERAL,
      );
    }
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
    const lines = [...css.matchAll(/--([\w-]+): var\(--([\w-]+)\);/g)];
    expect(Object.fromEntries(lines.map((m) => [m[1], m[2]]))).toEqual(
      DEPRECATED_ALIASES,
    );
  });

  it("an alias note names a deprecated name that exists", () => {
    for (const alias of Object.keys(ALIAS_NOTES))
      expect(DEPRECATED_ALIASES[alias], alias).toBeDefined();
  });
});

describe("AGENTS.md, the tokens by purpose", () => {
  it("names only properties that exist, and says which are old", () => {
    const text = read("../../AGENTS.md");
    const { names } = JSON.parse(read("custom-properties.json"));
    const old = JSON.parse(read("deprecated.json")).names;
    // `--dur-*` stands for a group, not for a name
    const said = [...text.matchAll(/--[a-z][\w-]*(?![\w*-])/g)]
      .map(([name]) => name)
      .filter((name) => !name.endsWith("-"));
    expect(said.length).toBeGreaterThan(20);
    expect(said.filter((name) => !names[name])).toEqual([]);
    expect([...new Set(said.filter((name) => old[name]))].sort()).toEqual([
      "--muted-foreground",
      "--sev-warn-tint",
    ]);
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
      expect(line).toMatch(/: var\(--au-[\w-]+(, var\(--au-[\w-]+\))?\);$/);
    for (const line of lines.slice(split).filter((l) => l.startsWith("--")))
      expect(line).not.toMatch(/var\(--au-/);
  });
});

describe("rounded-nested", () => {
  /** The declared formula in px for an outer radius, a padding and a brand. */
  function nested(outer: number, pad: number, control = 10): number {
    const css = read("tailwind.css").replace(/\/\*[\s\S]*?\*\//g, "");
    const formula = /--radius-nested:\s*([^;]+);/.exec(css)![1]!;
    const lengths = substitute(
      formula,
      {
        "--nest-outer": `${outer}px`,
        "--nest-pad": `${pad}px`,
        "--au-radius-control": `${control}px`,
      },
      "light",
    );
    const clamp = (min: number, value: number, max: number) =>
      Math.max(min, Math.min(value, max));
    return new Function(
      "max",
      "clamp",
      `return ${lengths.replace(/px\b/g, "")}`,
    )(Math.max, clamp) as number;
  }

  it.each([
    [4, 10],
    [8, 6],
    [12, 4],
    [14, 4],
    [16, 10],
    [24, 10],
  ])("in a 14px surface with a padding of %ipx is %ipx", (pad, want) => {
    expect(nested(14, pad)).toBe(want);
  });

  it("follows a sharp brand's control radius", () => {
    expect(nested(6, 24, 4)).toBe(4);
    expect(nested(14, 24, 4)).toBe(4);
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

  it("writes a wide-screen block for a scope with a wide value, never in a density that has one value", () => {
    const wide: TokenDef = {
      ...plain,
      name: "au-probe-gap",
      light: "1rem",
      wide: "1.25rem",
      density: { compact: { value: "1rem" } },
    };
    const sheet = renderTokensCss({ tokens: [wide], selector: ".s" });
    expect(block(sheet, WIDE_SCREEN)).toContain("--au-probe-gap: 1.25rem;");
    const scopes = sheet.slice(sheet.indexOf(densityScope("comfortable")));
    const rule = (d: string, next: string) =>
      scopes.slice(
        scopes.indexOf(densityScope(d)),
        scopes.indexOf(`/* Density ${next}`),
      );
    expect(rule("comfortable", "compact")).toContain(WIDE_SCREEN);
    expect(rule("compact", "touch")).not.toContain(WIDE_SCREEN);
    // A density the map leaves out restates both.
    expect(rule("touch", "kiosk")).toContain("--au-probe-gap: 1.25rem;");
    // One density may have a wide value of its own.
    const own = renderTokensCss({
      tokens: [
        {
          ...wide,
          wide: undefined,
          density: { touch: { value: "1rem", wide: "3rem" } },
        },
      ],
      selector: ".s",
    });
    expect(own.match(/3rem/g)).toHaveLength(1);
    expect(own.slice(own.indexOf(densityScope("touch")))).toContain(
      "--au-probe-gap: 3rem;",
    );
  });

  it("refuses a wide value it would not write", () => {
    expect(() =>
      renderTokensCss({ tokens: [{ ...plain, wide: "2rem" }], selector: ".s" }),
    ).toThrow(/wide/);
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

describe("look axes", () => {
  const AXES = Object.entries(LOOK_AXES) as Array<[string, LookAxis]>;
  /** An axis's knobs as they stand in the token list. */
  const knobsOf = (axis: string) =>
    TOKENS.filter((t) => t.look?.axis === axis).map((t) => ({
      name: t.name,
      type: t.type,
      own: cssValue(t.type, t.light, t.dark).base,
      presets: t.look!.presets as Readonly<Record<string, string>>,
    }));

  interface Rule {
    /** The media query around it, or "". */
    media: string;
    selector: string;
    decls: Record<string, string>;
  }
  /** Every rule of a generated sheet, in source order. */
  function rulesOf(css: string): Rule[] {
    const out: Rule[] = [];
    const flat = (text: string) => text.replace(/\s+/g, " ").trim();
    const walk = (text: string, media: string) => {
      let at = 0;
      for (;;) {
        const open = text.indexOf("{", at);
        if (open < 0) return;
        let depth = 1;
        let end = open + 1;
        for (; depth > 0; end++)
          if (text[end] === "{") depth++;
          else if (text[end] === "}") depth--;
        const head = flat(text.slice(text.lastIndexOf(";", open) + 1, open))
          .replace(/^.*}\s*/, "")
          .replace(/\(\s+/g, "(")
          .replace(/\s+\)/g, ")");
        const body = text.slice(open + 1, end - 1);
        if (head.startsWith("@"))
          walk(body, head.startsWith("@media") ? head : media);
        else
          out.push({
            media,
            selector: head,
            decls: Object.fromEntries(
              [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [
                m[1]!,
                flat(m[2]!),
              ]),
            ),
          });
        at = end;
      }
    };
    walk(css.replace(/\/\*[\s\S]*?\*\//g, ""), "");
    return out;
  }
  const SHEETS = ["core.css", "aurora.css"] as const;
  /** The one selector under which the scopes of these axes restate a line. */
  const restating = (attributes: readonly string[]) =>
    `:where(${[...attributes]
      .sort()
      .map((a) => `[${a}]`)
      .join(", ")})`;
  /** The axes a role reads. */
  const axesOf = (role: string) =>
    axisRoles(TOKENS)
      .filter((r) => r.token.name === role)
      .map((r) => r.attribute);
  /** Whether a rule restates lines on the scopes of this axis. */
  const restatesFor = (rule: Rule, attribute: string) =>
    !rule.media &&
    /^:where\(\[[\w-]+\](?:, \[[\w-]+\])*\)$/.test(rule.selector) &&
    rule.selector.includes(`[${attribute}]`);

  it.each(AXES)(
    "%s: the default names a preset, and so does the high-contrast one",
    (_, axis) => {
      expect(axis.presets).toContain(axis.default);
      if (axis.moreContrast !== undefined)
        expect(axis.presets).toContain(axis.moreContrast);
      // `custom` is every axis's own word for a scope that restates nothing.
      expect(axis.presets).not.toContain("custom");
    },
  );

  it.each(AXES)(
    "%s: says what it does, and of every preset what it is for and promises",
    (_, axis) => {
      expect(axis.does).toMatch(/\.$/);
      expect(Object.keys(axis.about)).toEqual([...axis.presets]);
      for (const [preset, about] of Object.entries(axis.about)) {
        expect(about.for, preset).toMatch(/\.$/);
        expect(about.promises, preset).toMatch(/\.$/);
      }
    },
  );

  it.each(AXES)(
    "%s: a knob is a number, a literal colour or a keyword in every preset, the default's as its own value",
    (name, axis) => {
      const knobs = knobsOf(name);
      expect(knobs.length).toBeGreaterThan(0);
      for (const knob of knobs) {
        expect(Object.keys(knob.presets), knob.name).toEqual([...axis.presets]);
        const literal =
          knob.type === "color"
            ? /^(?:#[0-9a-f]{6}|light-dark\(#[0-9a-f]{6}, #[0-9a-f]{6}\))$/
            : knob.type === "keyword"
              ? /^[a-z]+(?:-[a-z]+)*$/
              : /^\d*\.?\d+(?:%|px|rem)?$/;
        for (const value of Object.values(knob.presets))
          expect(value, knob.name).toMatch(literal);
        expect(knob.own, knob.name).toBe(knob.presets[axis.default]);
      }
    },
  );

  /** The selector of a preset's rule. */
  const presetScope = (name: string, axis: LookAxis, preset: string) => {
    const pairs = knobsOf(name).some((k) =>
      Object.values(k.presets).some((v) => v.startsWith("light-dark(")),
    );
    return [
      attributeScope(axis.attribute, preset),
      ...(pairs ? [brandsInScope(axis.attribute, preset)] : []),
    ].join(", ");
  };

  describe.each(SHEETS)("%s", (file) => {
    const rules = rulesOf(read(file));

    it.each(AXES)(
      "%s: every preset scope restates every knob, the default included",
      (name, axis) => {
        for (const preset of axis.presets) {
          const rule = rules.find(
            (r) => !r.media && r.selector === presetScope(name, axis, preset),
          );
          expect(rule?.decls, preset).toEqual(
            Object.fromEntries(
              knobsOf(name).map((k) => [`--${k.name}`, k.presets[preset]]),
            ),
          );
        }
        // A custom scope is the element's own: no rule sets a value for it.
        expect(read(file)).not.toContain(`${axis.attribute}="custom"`);
      },
    );

    it.each(AXES)(
      "%s: a brand scope inside an axis scope never takes the default preset's knobs",
      (name, axis) => {
        // The axis attribute itself is in the first rule: a custom or a
        // misspelled scope around the brand element would otherwise leave the
        // knobs it does not set undefined, and an edge would turn full ink.
        const outside = [BRAND_SCOPE, attributeScope(axis.attribute)]
          .map((s) => `${s}${outsideScopes(axis.attribute)}`)
          .join(", ");
        const scopes = axis.presets.map((p) => presetScope(name, axis, p));
        for (const knob of knobsOf(name)) {
          const declaring = rules.filter(
            (r) => !r.media && `--${knob.name}` in r.decls,
          );
          // Outside every scope first, then the scopes: on an element that is
          // both, the later rule wins. A nested brand matches neither, or the
          // rule of the preset around it where a knob holds a colour pair.
          expect(declaring.map((r) => r.selector)).toEqual([
            outside,
            ...scopes,
          ]);
          expect(declaring[0]!.decls[`--${knob.name}`]).toBe(knob.own);
        }
      },
    );

    it.each(AXES)(
      "%s: under prefers-contrast: more every scope takes the high-contrast preset",
      (name, axis) => {
        const more = rules.filter((r) => r.media === MORE_CONTRAST);
        const own = more.filter((r) => r.selector.includes(axis.attribute));
        if (axis.moreContrast === undefined) {
          expect(own).toEqual([]);
          return;
        }
        expect(own).toHaveLength(1);
        // Any value of the attribute, a custom one too, and outside every scope.
        expect(own[0]!.selector).toBe(
          `${BRAND_SCOPE}${outsideScopes(axis.attribute)}, ${attributeScope(axis.attribute)}`,
        );
        expect(own[0]!.decls).toEqual(
          Object.fromEntries(
            knobsOf(name).map((k) => [
              `--${k.name}`,
              `${k.presets[axis.moreContrast!]} !important`,
            ]),
          ),
        );
      },
    );

    it("declares a role that reads a knob on every brand scope and on every scope of the axis", () => {
      // A formula resolves on the element that declares it: without the
      // second rule an axis scope that is no brand scope would move the knob
      // and inherit the finished colour from the brand scope around it.
      const roles = axisRoles(TOKENS);
      expect(roles.map((r) => r.token.name)).toEqual(
        expect.arrayContaining(Object.keys(RENAMED_SLOTS)),
      );
      const names = new Set(roles.map((r) => r.token.name));
      for (const name of names) {
        // The product tier is in no core.css.
        if (file === "core.css" && token(name)!.tier === "product") continue;
        const declaring = rules.filter((r) => `--${name}` in r.decls);
        // A role may follow two axes: a raised critical button, in its tone.
        expect(new Set(declaring.map((r) => r.selector)), name).toEqual(
          new Set([BRAND_SCOPE, restating(axesOf(name))]),
        );
        // Once per set of axes, not once per axis.
        expect(declaring, name).toHaveLength(2);
        expect(declaring[0]!.selector, name).toBe(BRAND_SCOPE);
        expect(new Set(declaring.map((r) => r.decls[`--${name}`])).size).toBe(
          1,
        );
      }
    });
  });

  it("restates the old names of those roles too", () => {
    for (const file of ["aliases.css", "aurora.css"])
      for (const { token: role } of axisRoles(TOKENS))
        for (const alias of role.aliases ?? [])
          expect(
            rulesOf(read(file))
              .filter((r) => r.decls[`--${alias}`] === `var(--${role.name})`)
              .map((r) => r.selector)
              .sort(),
            `${file} --${alias}`,
          ).toEqual([BRAND_SCOPE, restating(axesOf(role.name))].sort());
  });

  it("a role that reads a knob has one formula for every mode, screen and density", () => {
    // No selector tells an axis scope which mode it is in.
    for (const { token: role } of axisRoles(TOKENS)) {
      expect(
        cssValue(role.type, role.light, role.dark).dark,
        role.name,
      ).toBeUndefined();
      expect(role.p3 ?? role.coarse ?? role.density, role.name).toBeUndefined();
    }
  });

  it("finds a role of another list that reads one of Aurora's", () => {
    const css = renderTokensCss({
      selector: ".app",
      layer: false,
      tokens: [
        {
          name: "app-box-edge",
          tier: "comp",
          owner: "core",
          type: "color",
          group: "App",
          light: "var(--au-field-edge)",
          description: "probe",
          aliases: ["box-edge"],
        },
      ],
    });
    const scope = attributeScope(LOOK_AXES.edges.attribute);
    expect(
      rulesOf(css)
        .filter((r) => r.selector === scope)
        .map((r) => r.decls),
    ).toEqual([
      { "--app-box-edge": "var(--au-field-edge)" },
      { "--box-edge": "var(--app-box-edge)" },
    ]);
  });

  describe("edges", () => {
    /** A field role's colour in a mode, the axis at one preset. */
    const at = (preset: string, role: string, mode: "light" | "dark") => {
      const map = {
        ...brandTokenMaps()[mode],
        ...Object.fromEntries(
          knobsOf("edges").map((k) => [`--${k.name}`, k.presets[preset]!]),
        ),
      };
      const c = resolveColor(`var(--${role})`, map, mode);
      return [c.r, c.g, c.b, c.alpha ?? 1].map(
        (v) => Math.round(v * 1e6) / 1e6,
      );
    };
    const alpha = (preset: string, role: string, mode: "light" | "dark") =>
      at(preset, role, mode)[3]!;

    it.each(["light", "dark"] as const)(
      "each role is its strong slot, exactly, at strong (%s)",
      (mode) => {
        for (const [role, slot] of Object.entries(RENAMED_SLOTS))
          expect(at("strong", role, mode), role).toEqual(
            at("strong", slot, mode),
          );
      },
    );

    it.each(["light", "dark"] as const)(
      "keeps the order read-only, rest, hover in every preset, each preset firmer than the last (%s)",
      (mode) => {
        const { presets } = LOOK_AXES.edges;
        for (const preset of presets) {
          const rest = alpha(preset, "au-field-edge", mode);
          expect(
            alpha(preset, "au-field-edge-readonly", mode),
            preset,
          ).toBeLessThan(rest);
          expect(
            alpha(preset, "au-field-edge-hover", mode),
            preset,
          ).toBeGreaterThan(rest);
        }
        for (const role of Object.keys(RENAMED_SLOTS)) {
          const steps = presets.map((p) => alpha(p, role, mode));
          expect(steps, role).toEqual([...steps].sort((a, b) => a - b));
        }
      },
    );

    it.each(["light", "dark"] as const)(
      "a neutral button and a field in one row rest on one edge (%s)",
      (mode) => {
        const { presets } = LOOK_AXES.edges;
        for (const preset of presets)
          expect(at(preset, "au-button-edge", mode), preset).toEqual(
            at(preset, "au-field-edge", mode),
          );
      },
    );

    it("leaves the edge of a checkbox, a radio and a switch alone", () => {
      expect(axisRoles(TOKENS).map((r) => r.token.name)).not.toContain(
        "au-control-edge",
      );
    });
  });

  describe("depth", () => {
    const ROLES = [
      "au-button-critical-elev",
      "au-button-critical-elev-hover",
      "au-button-critical-press",
      "au-button-success-elev",
      "au-button-success-elev-hover",
      "au-button-success-press",
      "au-button-secondary-elev",
      "au-button-secondary-press",
      "au-button-secondary-face",
    ];
    /** The alpha of each layer of a role, the axis at one preset. */
    const alphas = (preset: string, role: string, mode: "light" | "dark") => {
      const map = {
        ...brandTokenMaps()[mode],
        ...Object.fromEntries(
          knobsOf("depth").map((k) => [`--${k.name}`, k.presets[preset]!]),
        ),
      };
      // Every layer's colour is one mix whose share is a knob.
      return token(role)!
        .light.split(/(?=color-mix\(in srgb, light-dark\()/)
        .slice(1)
        .map((part) => {
          let depth = 0;
          const end = [...part].findIndex((ch) => {
            if (ch === "(") depth++;
            return ch === ")" && --depth === 0;
          });
          return resolveColor(part.slice(0, end + 1), map, mode).alpha ?? 1;
        });
    };

    it("raises by default, and offers no value it has deprecated", () => {
      expect(LOOK_AXES.depth.default).toBe("raised");
      expect(
        Object.entries<{ deprecated?: string }>(LOOK_AXES.depth.about)
          .filter(([, about]) => !about.deprecated)
          .map(([preset]) => preset),
      ).toEqual(["flat", "raised"]);
    });

    it("moves these knobs", () => {
      expect(
        Object.fromEntries(knobsOf("depth").map((k) => [k.name, k.presets])),
      ).toEqual({
        "au-depth-commit": {
          flat: "0%",
          soft: "0%",
          raised: "100%",
          plastic: "100%",
        },
        "au-depth-contact": {
          flat: "0%",
          soft: "100%",
          raised: "100%",
          plastic: "100%",
        },
        "au-depth-key": {
          flat: "0%",
          soft: "0%",
          raised: "0%",
          plastic: "100%",
        },
      });
    });

    it.each(SHEETS)(
      "%s restates the button roles on a depth scope, and none of the primary's",
      (file) => {
        const restated = rulesOf(read(file))
          .filter((r) => restatesFor(r, LOOK_AXES.depth.attribute))
          .flatMap((r) => Object.keys(r.decls));
        expect(restated.sort()).toEqual(ROLES.map((r) => `--${r}`).sort());
      },
    );

    it("leaves the primary button alone: it reads no knob, directly or not", () => {
      const onAxis = axisRoles(TOKENS).map((r) => r.token.name);
      const primary = TOKENS.filter((t) =>
        t.name.startsWith("au-button-primary-"),
      );
      expect(primary.length).toBeGreaterThan(0);
      for (const t of primary) expect(onAxis).not.toContain(t.name);
    });

    describe.each(["light", "dark"] as const)("%s", (mode) => {
      it("paints nothing at flat: every layer is fully transparent", () => {
        for (const role of ROLES) {
          const layers = alphas("flat", role, mode);
          expect(layers.length, role).toBeGreaterThan(0);
          expect(
            layers.every((a) => a === 0),
            `${role}: ${layers.join(" ")}`,
          ).toBe(true);
        }
      });

      const visible = (preset: string, role: string) =>
        alphas(preset, role, mode).map((a) => a > 0);

      it("raises critical and success from raised on: every layer shows, and none at soft", () => {
        const commits = ROLES.filter((r) => !r.includes("-secondary-"));
        expect(commits).toHaveLength(6);
        for (const role of commits) {
          expect(new Set(visible("soft", role)), role).toEqual(
            new Set([false]),
          );
          for (const preset of ["raised", "plastic"])
            expect(
              new Set(visible(preset, role)),
              `${role} at ${preset}`,
            ).toEqual(new Set([true]));
        }
      });

      it("gives a neutral button the contact shadow alone at soft and raised, the key at plastic", () => {
        for (const preset of ["soft", "raised"]) {
          expect(visible(preset, "au-button-secondary-elev"), preset).toEqual([
            false,
            true,
            false,
            false,
          ]);
          expect(visible(preset, "au-button-secondary-press"), preset).toEqual([
            false,
          ]);
          expect(visible(preset, "au-button-secondary-face"), preset).toEqual([
            false,
            false,
          ]);
        }
        expect(visible("plastic", "au-button-secondary-elev")).toEqual([
          true,
          true,
          true,
          true,
        ]);
        expect(visible("plastic", "au-button-secondary-press")).toEqual([true]);
        expect(visible("plastic", "au-button-secondary-face")).toEqual([
          mode === "dark",
          mode === "light",
        ]);
      });
    });
  });
});

describe("the status tones axis", () => {
  const onAxis = new Set(
    axisRoles(TOKENS)
      .filter((r) => r.attribute === LOOK_AXES.tones.attribute)
      .map((r) => r.token.name),
  );
  const paints = (
    name: string,
    mode: "light" | "dark",
    tones: "classic" | "pop",
  ) =>
    toHex(
      resolveColor(
        `var(--${name})`,
        brandTokenMaps({}, undefined, { tones })[mode],
        mode,
      ),
    );

  it("moves critical, warn and success in every role, and nothing else of the core's", () => {
    const own = CORE_TOKENS.filter((t) =>
      ["Critical", "Warn", "Success"].includes(t.group),
    ).map((t) => t.name);
    // Text on a fill is white in every set.
    expect(own.filter((n) => !onAxis.has(n))).toEqual([
      "au-critical-on-fill",
      "au-success-on-fill",
    ]);
    expect(
      [...onAxis].filter(
        (n) =>
          !own.includes(n) &&
          !/^au-ref-(critical|warn|success)-|^au-button-(critical|success)-|^st-(paid|over)/.test(
            n,
          ),
      ),
    ).toEqual([]);
  });

  it("leaves data and info alone", () => {
    for (const t of CORE_TOKENS)
      if (["Charts", "Figures", "Info"].includes(t.group))
        expect(onAxis, t.name).not.toContain(t.name);
  });

  it("pop paints these grounds: each keeps the hue of its tone", () => {
    const grounds = (mode: "light" | "dark") =>
      Object.fromEntries(
        ["critical", "warn", "success"].map((tone) => [
          tone,
          paints(`au-${tone}-tint`, mode, "pop"),
        ]),
      );
    expect(grounds("light")).toEqual({
      critical: "#fbdde4",
      warn: "#fff0cb",
      success: "#d1f5d4",
    });
    expect(grounds("dark")).toEqual({
      critical: "#4d2229",
      warn: "#413517",
      success: "#1f3b2a",
    });
  });

  it("moves these fills, marks and texts", () => {
    const table = (tones: "classic" | "pop") =>
      Object.fromEntries(
        ["critical", "warn", "success"].map((tone) => [
          tone,
          ["fill", "mark", "text"].map((part) =>
            (["light", "dark"] as const)
              .map((mode) => paints(`au-${tone}-${part}`, mode, tones))
              .join(" "),
          ),
        ]),
      );
    expect(table("classic")).toEqual({
      critical: ["#dc2626 #d32f2f", "#dc2626 #ff7777", "#b91c1c #ff7777"],
      warn: ["#f59e0b #f59e0b", "#ba7c16 #f59e0b", "#b45309 #fbbf24"],
      success: ["#0d7654 #0d7654", "#0d7654 #4dd3a5", "#0d7654 #4dd3a5"],
    });
    expect(table("pop")).toEqual({
      critical: ["#d90d14 #d90d14", "#e11d48 #f43f5e", "#b41039 #ff7682"],
      warn: ["#fdb913 #fdb913", "#b57209 #fdb913", "#a85207 #ffc933"],
      success: ["#007608 #007e47", "#007608 #3ed97b", "#007608 #3ed97b"],
    });
  });

  it("a build leaves the mix space of a tint to the browser", () => {
    // A tool that resolved the space at build time would freeze one set.
    const css = compiled(read("core.css"));
    const tint = /--au-critical-tint:([^;]+);/.exec(css)![1]!;
    expect(tint.match(/color-mix\(in var\(--au-tones-mix\)/g)).toHaveLength(2);
  });
});

describe("the read-only look", () => {
  const { presets } = LOOK_AXES.readonly;
  const ROLES = ["au-field-edge-readonly", "au-field-readonly-ground"];
  /** A role with both axes at a preset. */
  const at = (role: string, look: string, edges: string, mode: Mode) => {
    const picked: Record<string, string> = { readonly: look, edges };
    const map = {
      ...brandTokenMaps()[mode],
      ...Object.fromEntries(
        TOKENS.filter((t) => t.look && t.look.axis in picked).map((t) => [
          `--${t.name}`,
          (t.look!.presets as Readonly<Record<string, string>>)[
            picked[t.look!.axis]!
          ]!,
        ]),
      ),
    };
    return resolveColor(`var(--${role})`, map, mode);
  };
  type Mode = "light" | "dark";
  const CASES = (["light", "dark"] as const).flatMap((mode) =>
    LOOK_AXES.edges.presets.map((edges) => [mode, edges] as const),
  );

  it("is boxed by default, and no contrast setting changes it", () => {
    expect(presets).toEqual(["plain", "boxed"]);
    expect(LOOK_AXES.readonly.default).toBe("boxed");
    expect((LOOK_AXES.readonly as LookAxis).moreContrast).toBeUndefined();
  });

  it.each(CASES)(
    "plain has no edge and no ground (%s, edges %s)",
    (mode, edges) => {
      for (const role of ROLES)
        expect(at(role, "plain", edges, mode).alpha, role).toBe(0);
    },
  );

  it.each(CASES)(
    "boxed has the ground of a field, and the edge at the share the edges preset picks (%s, edges %s)",
    (mode, edges) => {
      const map = brandTokenMaps()[mode];
      const share =
        Number.parseFloat(
          (
            token("au-edges-readonly")!.look!.presets as Readonly<
              Record<string, string>
            >
          )[edges]!,
        ) / 100;
      const full = resolveColor(
        "var(--au-field-edge-readonly-strong)",
        map,
        mode,
      );
      expect(at(ROLES[0]!, "boxed", edges, mode).alpha).toBeCloseTo(
        (full.alpha ?? 1) * share,
        5,
      );
      const ground = at(ROLES[1]!, "boxed", edges, mode);
      const rest = resolveColor("var(--au-field-ground)", map, mode);
      expect(toHex(ground)).toBe(toHex(rest));
      expect(ground.alpha ?? 1).toBeCloseTo(rest.alpha ?? 1, 5);
    },
  );

  it("the edge follows the edges too, the ground which way a field leaves its surface", () => {
    const axes = (name: string) =>
      axisRoles(TOKENS)
        .filter((r) => r.token.name === name)
        .map((r) => r.attribute)
        .sort();
    expect(axes(ROLES[0]!)).toEqual([
      "data-aurora-edges",
      "data-aurora-readonly",
    ]);
    expect(axes(ROLES[1]!)).toEqual([
      "data-aurora-fields",
      "data-aurora-readonly",
    ]);
  });
});

describe("the rule above a total", () => {
  it.each(["light", "dark"] as const)(
    "shows on the card, firmer than the hairline (%s)",
    (mode) => {
      const map = brandTokenMaps()[mode];
      const read = (name: string) => resolveColor(`var(--${name})`, map, mode);
      const card = read("au-surface-raised");
      const on = (name: string) =>
        contrast(flatten(read(name), card), toHex(card));
      expect(on("au-edge-rule")).toBeGreaterThanOrEqual(1.45);
      expect(on("au-edge-rule")).toBeLessThan(2);
      expect(on("au-edge-rule")).toBeGreaterThan(on("au-edge-hairline") + 0.25);
    },
  );
});

describe("a flat primary button (FLAT_PRIMARY)", () => {
  it("fills slots of the brand contract: every shadow of the primary, and no other", () => {
    expect(Object.keys(FLAT_PRIMARY).sort()).toEqual(
      BRAND_SLOTS.filter(
        (t) => t.type === "shadow" && t.name.startsWith("au-button-primary-"),
      )
        .map((t) => t.name)
        .sort(),
    );
  });

  it("is written once per slot, at a specificity the default brand's Dark block does not reach", () => {
    const css = renderBrandCss({ id: "x", values: FLAT_PRIMARY });
    expect(css.match(/--[\w-]+: [^;]+;/g)).toEqual(
      Object.entries(FLAT_PRIMARY).map(([n, v]) => `--${n}: ${v.light};`),
    );
    expect(css).toContain('[data-aurora-brand="x"] {');
    expect(css).not.toContain(":where(");
  });

  it("holds in both modes", () => {
    const maps = brandTokenMaps(FLAT_PRIMARY);
    for (const [name, value] of Object.entries(FLAT_PRIMARY)) {
      expect(maps.light[`--${name}`], name).toBe(value.light);
      expect(maps.dark[`--${name}`], name).toBe(value.light);
    }
  });
});

describe("slots with an earlier name", () => {
  it("each old name is a role now, and its successor a slot", () => {
    for (const [old, slot] of Object.entries(RENAMED_SLOTS)) {
      expect(token(old)?.owner, old).toBe("core");
      expect(token(slot)?.owner, slot).toBe("brand");
    }
  });

  it("renderBrandCss pins the role with an old name and fills the new slot from it", () => {
    const css = renderBrandCss({
      id: "demo",
      values: { "au-field-edge": { light: "#777777", dark: "#888888" } },
    });
    expect(css).toContain("--au-field-edge: light-dark(#777777, #888888);");
    expect(css).toContain("Fill --au-field-edge-strong alone.");
    // An axis scope inside the brand takes its share of the brand's own ink.
    expect(css).toContain(
      "--au-field-edge-strong: light-dark(#777777, #888888);",
    );
    // The new slot wins where a brand gives both.
    expect(
      renderBrandCss({
        id: "demo",
        values: {
          "au-field-edge": { light: "#777777" },
          "au-field-edge-strong": { light: "#666666" },
        },
      }).match(/--au-field-edge-strong: [^;]+;/g),
    ).toEqual(["--au-field-edge-strong: #666666;"]);
  });

  it("the token maps read an old name as the role and as the strong edge", () => {
    const old = { light: "#777777", dark: "#888888" };
    const { light, dark } = brandTokenMaps({ "au-field-edge": old });
    expect(light["--au-field-edge"]).toBe(old.light);
    expect(light["--au-field-edge-strong"]).toBe(old.light);
    expect(dark["--au-field-edge-strong"]).toBe(old.dark);
    // The new slot wins where a brand fills both.
    expect(
      brandTokenMaps({
        "au-field-edge": old,
        "au-field-edge-strong": { light: "#666666" },
      }).light["--au-field-edge-strong"],
    ).toBe("#666666");
  });
});

describe("which way a field leaves its surface", () => {
  type Mode = "light" | "dark";
  const { presets } = LOOK_AXES.fields;
  const at = (role: string, preset: string, mode: Mode) =>
    resolveColor(
      `var(--${role})`,
      {
        ...brandTokenMaps()[mode],
        ...Object.fromEntries(
          TOKENS.filter((t) => t.look?.axis === "fields").map((t) => [
            `--${t.name}`,
            (t.look!.presets as Readonly<Record<string, string>>)[preset]!,
          ]),
        ),
      },
      mode,
    );
  const card = (mode: Mode) =>
    toHex(
      resolveColor("var(--au-surface-raised)", brandTokenMaps()[mode], mode),
    );

  it("is up by default, and no contrast setting changes it", () => {
    expect(presets).toEqual(["recessed", "raised"]);
    expect(LOOK_AXES.fields.default).toBe("raised");
    expect((LOOK_AXES.fields as LookAxis).moreContrast).toBeUndefined();
  });

  it.each(presets)("Light: the card's white (%s)", (preset) => {
    expect(toHex(at("au-field-ground", preset, "light"))).toBe(card("light"));
  });

  it.each([
    ["raised", "#ffffff", 0.05],
    ["recessed", "#000000", 0.44],
  ])(
    "Dark: %s is a layer of %s, and a hero field on a card has it too",
    (preset, colour, share) => {
      for (const role of ["au-field-ground", "au-field-hero-well"]) {
        const layer = at(role, preset, "dark");
        expect(toHex(layer).slice(0, 7), role).toBe(colour);
        expect(layer.alpha, role).toBeCloseTo(share, 3);
      }
    },
  );

  it("a disabled field has no layer in Dark, so the one to type in stands out", () => {
    for (const preset of presets)
      expect(at("au-field-disabled-ground", preset, "dark").alpha).toBe(0);
  });
});
