// @vitest-environment node
/**
 * A page's `importLine` is written so Svelte cannot read it as an expression.
 *
 * `importLine='import { Foo } from "…"'` looks like a string and is not one:
 * Svelte interpolates `{ Foo }` inside a quoted attribute, so the header
 * printed "import [object Object] from …" (or a component's function source)
 * — through typecheck, lint and build, found by the review. The safe
 * forms are an expression (`importLine={'import { Foo } from "…"'}`) or a
 * quoted value with no brace in it.
 *
 * Anchored on SYNTAX, not on the word: comments are stripped from
 * story files, and from MDX the fenced code blocks and inline code spans are
 * stripped, because that is where a page QUOTES the bad form to explain it.
 * PageHeader also refuses a malformed value at runtime; this test is the
 * earlier and cheaper half.
 */
import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { codeOnly } from "./helpers/kit-source";
import { hasApp, sourceRootsAbs } from "./helpers/scan-roots";

const REPO = resolve(__dirname, "..", "..");

function walk(dir: string, match: (p: string) => boolean): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, match));
    else if (match(full)) out.push(full);
  }
  return out;
}

/** MDX with its code (fences and inline spans) and comments removed. */
export function mdxCode(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`\n]*`/g, " ")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
}

/** Every quoted `importLine` value that carries a brace. */
export function bracedImportLines(code: string): string[] {
  return [...code.matchAll(/importLine=(["'])((?:(?!\1)[^\n])*)\1/g)]
    .map((m) => m[2] ?? "")
    .filter((value) => value.includes("{"));
}

// Every story and page in the tree: an application's, Aurora's package, the docs app.
const files = [...sourceRootsAbs(), join(REPO, "apps/docs")].flatMap((root) =>
  walk(root, (p) => p.endsWith(".stories.svelte") || p.endsWith(".mdx")),
);

describe("importLine is a string, not an interpolation", () => {
  it("the detector catches the bad form and passes the good ones", () => {
    expect(
      bracedImportLines(`<H importLine='import { Foo } from "$lib/x"' />`),
    ).toEqual(['import { Foo } from "$lib/x"']);
    expect(
      bracedImportLines(`<H importLine="import { Foo } from 'x'" />`),
    ).toEqual(["import { Foo } from 'x'"]);
    expect(
      bracedImportLines(`<H importLine={'import { Foo } from "$lib/x"'} />`),
    ).toEqual([]);
    expect(
      bracedImportLines(`<H importLine='import Foo from "$lib/x.svelte"' />`),
    ).toEqual([]);
    // Quoted in a page's prose to explain the bug: not code.
    expect(
      bracedImportLines(
        mdxCode("Never write `importLine='import { X } from \"…\"'`."),
      ),
    ).toEqual([]);
  });

  it("finds pages to check at all", () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it("no story or page writes a braced importLine in quotes", () => {
    const offenders = files.flatMap((f) => {
      const text = readFileSync(f, "utf8");
      const code = f.endsWith(".mdx") ? mdxCode(text) : codeOnly(text);
      return bracedImportLines(code).map(
        (v) => `${relative(REPO, f)}: importLine=${JSON.stringify(v)}`,
      );
    });
    expect(
      offenders,
      "write importLine={'…'} — a quoted attribute value with braces is interpolated by Svelte and prints [object Object]",
    ).toEqual([]);
  });
});

/** Every import statement inside a fenced code block of an MDX page. */
export function fencedImports(text: string): string[] {
  return [...text.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].flatMap((m) =>
    (m[1] ?? "")
      .split("\n")
      .filter((l) => /^\s*import\s/.test(l) && /\bfrom\s+["']/.test(l)),
  );
}

describe("a fence on a page shows the consumer's import", () => {
  it("finds an import in a fence and ignores prose", () => {
    const text =
      'import * as Dialog from "./";\n\n```svelte\nimport * as Dialog from "./";\n```\n';
    expect(fencedImports(text)).toEqual(['import * as Dialog from "./";']);
  });

  it("no fence imports by a relative, $lib or $kit path: a consumer has only the package entries", () => {
    const bad: string[] = [];
    const pages = [
      ...sourceRootsAbs(),
      join(REPO, "apps", "docs", "src"),
    ].flatMap((dir) => walk(dir, (p) => p.endsWith(".mdx")));
    expect(pages.length).toBeGreaterThan(hasApp() ? 50 : 25);
    for (const file of pages)
      for (const line of fencedImports(readFileSync(file, "utf8")))
        if (/\bfrom\s+["'](\.|\$lib|\$kit)/.test(line))
          bad.push(`${relative(REPO, file)}: ${line.trim()}`);
    expect(bad).toEqual([]);
  });
});
