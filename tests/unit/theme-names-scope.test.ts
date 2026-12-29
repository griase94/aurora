/**
 * The names Tailwind builds its utilities from (`--color-ink-900`,
 * `--shadow-elev-1`, `--radius-lg` …) are aliases that stand on the root. An
 * alias is worked out where it stands, so `var(--shadow-elev-1)` gives the
 * page's shadow also inside a part of the page with its own mode or brand, while the utility `shadow-elev-1` is written out by Tailwind and takes
 * that part's. A shipped file that needs the value in its own CSS therefore
 * reads what the alias points to (`var(--au-elev-1)`). Names the token sheet
 * sets again on every such part (`--radius-surface`) are right as they are.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { codeOnly, isHandbuchFile } from "./helpers/kit-source";

const ROOT = process.cwd();
const THEME = "packages/tokens/src/lib/tailwind.css";
const TOKENS = "packages/tokens/src/lib/aurora.css";
const SHIPPED = ["packages/svelte/src/lib", "packages/tokens/src/lib"];

/** The theme's names that read another variable and stand on the root alone. A plain number is the same everywhere. */
function rootAliases(theme: string, tokens: string): Map<string, string> {
  const perPart = new Set(
    [...codeOnly(tokens).matchAll(/(--[\w-]+):/g)].map(([, name]) => name!),
  );
  return new Map(
    [...codeOnly(theme).matchAll(/(--[\w-]+):\s*([^;{}]*var\([^;{}]*);/g)]
      .map(([, name, value]) => [name!, value!.replace(/\s+/g, " ")] as const)
      .filter(([name]) => !perPart.has(name)),
  );
}

/**
 * The aliases a source reads: `var(--name)`, Tailwind's short form
 * `bg-(--name)` and `bg-(color:--name)`, and a name kept as a string for a
 * script or a template to read.
 */
function read(source: string, names: Map<string, string>): string[] {
  return [
    ...codeOnly(source).matchAll(
      /(?:\bvar\(\s*|-\((?:[a-z-]+:)?|["'`])(--[\w-]+)/g,
    ),
  ].flatMap(([, name]) =>
    names.has(name!) ? [`${name} → ${names.get(name!)}`] : [],
  );
}

const files = SHIPPED.flatMap((dir) =>
  readdirSync(join(ROOT, dir), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && /\.(svelte|css|ts)$/.test(e.name))
    .map((e) => join(e.parentPath, e.name)),
).filter(
  (abs) =>
    !isHandbuchFile(abs) &&
    !/\.test\.(ts|svelte)$|\/test-support\//.test(abs) &&
    relative(ROOT, abs) !== THEME,
);

describe("a shipped style reads the token, not the utility's alias", () => {
  const names = rootAliases(
    readFileSync(join(ROOT, THEME), "utf-8"),
    readFileSync(join(ROOT, TOKENS), "utf-8"),
  );

  it("finds the aliases and the files", () => {
    expect(names.get("--shadow-elev-1")).toBe("var(--au-elev-1)");
    expect(names.has("--color-ink-900")).toBe(true);
    expect(names.has("--text-meta")).toBe(false);
    expect(names.has("--radius-surface")).toBe(false);
    expect(files.length).toBeGreaterThan(100);
  });

  it("sees every way of writing it, and no comment", () => {
    expect(
      read(
        `a { box-shadow: var(--shadow-elev-1); } /* var(--radius-lg) */
         <i class="bg-(--color-ink-900) rounded-(--field-radius,var( --radius-lg)) bg-(color:--color-border)">
         style.getPropertyValue("--font-sans")`,
        names,
      ).map((hit) => hit.split(" ")[0]),
    ).toEqual([
      "--shadow-elev-1",
      "--color-ink-900",
      "--radius-lg",
      "--color-border",
      "--font-sans",
    ]);
  });

  it("no shipped file reads one", () => {
    expect(
      files.flatMap((abs) =>
        read(readFileSync(abs, "utf-8"), names).map(
          (hit) => `${relative(ROOT, abs)}: ${hit}`,
        ),
      ),
      "read what stands right of the arrow instead",
    ).toEqual([]);
  });
});
