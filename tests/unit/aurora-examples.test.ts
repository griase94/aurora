// @vitest-environment node
/**
 * Aurora's CSS entry and its three consumer fixtures, read from the sources.
 * The browser half, tests/examples/, builds the fixtures and
 * measures what they render; this half holds the wiring that makes those
 * measurements mean something:
 *
 *  - the packages export the entry, the webfont and the tokens' Tailwind
 *    theme, from the sources in the workspace and from dist when packed;
 *  - the entry opens with the cascade-layer order and scans its own package;
 *  - every fixture installs the packages through the workspace, imports the
 *    entry BEFORE Tailwind and names no `@source` of its own;
 *  - the three fixtures render the same specimens, so the browser half can
 *    compare them element by element.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { AURORA_LAYER_ORDER } from "../../packages/svelte/src/lib/styles/layers";

const REPO = resolve(__dirname, "..", "..");
const read = (p: string) => readFileSync(join(REPO, p), "utf8");
const json = (p: string) => JSON.parse(read(p)) as Record<string, unknown>;
const FIXTURES = ["sveltekit", "vite", "hostile"] as const;
/**
 * CSS without its comments: a comment may quote an import line. A comment
 * opens a line here; a glob such as `../**\/*.mdx` holds a `/*` too.
 */
const code = (css: string) => css.replace(/^\s*\/\*[\s\S]*?\*\//gm, "");

/** Package-relative, as a manifest writes them (the workspace codemod keeps them). */
const SRC_ENTRY = "./src/lib/styles/index.css"; // aurora-workspace: keep
const SRC_FONTS = "./src/lib/styles/fonts.css"; // aurora-workspace: keep

describe("the packages export their stylesheet entries", () => {
  type Manifest = {
    exports: Record<string, unknown>;
    publishConfig: { exports: Record<string, unknown> };
  };
  const svelte = json("packages/svelte/package.json") as unknown as Manifest;
  const tokens = json("packages/tokens/package.json") as unknown as Manifest;

  it("@aurora/svelte/css and /fonts.css, from src here and from dist when packed", () => {
    expect(svelte.exports["./css"]).toBe(SRC_ENTRY);
    expect(svelte.publishConfig.exports["./css"]).toBe(
      "./dist/styles/index.css",
    );
    expect(svelte.exports["./fonts.css"]).toBe(SRC_FONTS);
    expect(svelte.publishConfig.exports["./fonts.css"]).toBe(
      "./dist/styles/fonts.css",
    );
  });

  it("@aurora/tokens/tailwind.css beside the theme file", () => {
    expect(tokens.exports["./tailwind.css"]).toBe("./src/lib/tailwind.css");
    expect(tokens.publishConfig.exports["./tailwind.css"]).toBe(
      "./dist/tailwind.css",
    );
    expect(tokens.exports["./aurora.css"]).toBe("./src/lib/aurora.css");
  });
});

describe("the CSS entry", () => {
  const entry = code(read("packages/svelte/src/lib/styles/index.css"));

  it("opens with the cascade-layer order, before anything names a layer", () => {
    const first = entry.trim().split("\n")[0];
    expect(first).toBe(AURORA_LAYER_ORDER);
  });

  it("scans its own package from the library root, which holds in src and in dist", () => {
    expect(entry).toMatch(/^@source "\.\.\/";$/m);
    // Pages, stories and demos quote class chains; they never ship.
    for (const fence of ["stories.svelte", "mdx", "demo.svelte"])
      expect(entry).toContain(`@source not "../**/*.${fence}";`);
  });

  it("imports no Tailwind of its own: the consumer owns its Tailwind and its options", () => {
    expect(entry).not.toMatch(/@import\s+["']tailwindcss/);
  });

  it("imports the tokens by the published name, never by a path into the sibling", () => {
    expect(entry).toContain('@import "@griase94/aurora-tokens/tailwind.css";');
    expect(entry).not.toMatch(/@import\s+"[^"]*packages\/tokens/);
  });
});

describe.each(FIXTURES)("the %s fixture", (name) => {
  const dir = `examples/${name}`;
  const css = code(read(`${dir}/src/app.css`));
  const pkg = json(`${dir}/package.json`) as {
    dependencies: Record<string, string>;
  };

  it("installs both packages through the workspace, under the app's names", () => {
    expect(pkg.dependencies["@aurora/svelte"]).toBe(
      "workspace:@griase94/aurora-svelte@*",
    );
    expect(pkg.dependencies["@aurora/tokens"]).toBe(
      "workspace:@griase94/aurora-tokens@*",
    );
  });

  it("imports the entry first, then the webfont, then its own Tailwind", () => {
    const imports = [...css.matchAll(/^@import\s+"([^"]+)";/gm)].map(
      (m) => m[1]!,
    );
    expect(imports.slice(0, 3)).toEqual([
      "@aurora/svelte/css",
      "@aurora/svelte/fonts.css",
      "tailwindcss",
    ]);
  });

  it("names no @source and no Aurora path: the package scans itself", () => {
    expect(css).not.toMatch(/@source/);
    expect(css).not.toMatch(/packages\//);
  });

  it("renders the same specimens as the other fixtures", () => {
    expect(read(`${dir}/src/Specimens.svelte`)).toBe(
      read("examples/sveltekit/src/Specimens.svelte"),
    );
  });
});
