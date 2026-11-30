/**
 * The utilities only the Handbuch uses, handed to Tailwind as an inline source.
 *
 * src/app.css fences story files, story demos, MDX pages and apps/docs/src/lib/kit/** out of the
 * app's Tailwind scan (`@source not`), so a story-only utility never ships to
 * an app visitor. apps/docs/.storybook/preview.css used to re-add those paths with
 * `@source "…"` before importing app.css. Measured 21.10.2026 on Tailwind 4.3:
 * the exclusion wins regardless of order, so every utility that ONLY a story,
 * a page or a Handbuch block used was missing from the site (the Start page's
 * four-column stats stacked into one column; the 7-degree rotate sentinel
 * was absent from main's build).
 *
 * An inline source is not a path, so no `@source not` can veto it. kit-gen
 * collects every candidate token from the fenced files, keeps the ones
 * Tailwind itself compiles to CSS (the preview's own design system: app.css
 * with its custom utilities and variants), and writes them to the gitignored
 * generated/kit-safelist.css, which preview.css imports.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { __unstable__loadDesignSystem } from "tailwindcss";
import { appLib } from "./kit-roots.js";

function walk(dir: string, match: (p: string) => boolean): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "dist" || entry.startsWith("."))
      continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full, match));
    else if (match(full)) out.push(full);
  }
  return out;
}

/** The files app.css fences out that Storybook renders. */
export function fencedFiles(
  repo: string,
  lib: string | null = appLib(),
): string[] {
  // Aurora's own stories, pages and demos sit in its packages (app#659), the
  // Kit-Handbuch in its docs app (app#663). The app's product stories stay in:
  // the product workshop renders them with this same preview CSS.
  const packages = join(repo, "packages");
  return [
    ...walk(join(repo, "apps", "docs", "src", "lib", "kit"), (p) =>
      /\.(svelte|ts|mdx)$/.test(p),
    ),
    ...[...(lib ? [lib] : []), packages].flatMap((root) => [
      ...walk(
        root,
        (p) => p.endsWith(".stories.svelte") && !p.includes("/kit/"),
      ),
      ...walk(root, (p) => p.endsWith(".mdx")),
      ...walk(root, (p) => p.endsWith(".demo.svelte") && !p.includes("/kit/")),
    ]),
  ].sort();
}

const TOKEN = /[^\s"'`{}<>;\\]+/g;
const CANDIDATE = /^[!-]?[a-z@*[(][\w\-:/.[\]()%#,!@&*+=~>|^$]*$/;

function balanced(t: string): boolean {
  let sq = 0;
  let pa = 0;
  for (const ch of t) {
    if (ch === "[") sq += 1;
    else if (ch === "]") sq -= 1;
    else if (ch === "(") pa += 1;
    else if (ch === ")") pa -= 1;
    if (sq < 0 || pa < 0) return false;
  }
  return sq === 0 && pa === 0;
}

/**
 * Every token in the text that could be a Tailwind candidate: a cheap
 * syntactic pass before Tailwind decides (utilitiesOf).
 */
export function candidates(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(TOKEN)) {
    let t = m[0].replace(/^[(,]+|[,.:]+$/g, "");
    // A closing parenthesis is punctuation only while it has no opener in
    // the token: `md:min-w-(--floor)` keeps its own, `(see md:flex)` loses it.
    while (t.endsWith(")") && !balanced(t))
      t = t.slice(0, -1).replace(/[,.:]+$/, "");
    if (t.length < 2 || t.length > 120) continue;
    if (!CANDIDATE.test(t)) continue;
    if (!/[a-z]/.test(t)) continue;
    if (!balanced(t)) continue;
    out.add(t);
  }
  return [...out];
}

/** Resolves an `@import` or `@plugin` id the way the Vite plugin does. */
function resolveId(
  repo: string,
  id: string,
  base: string,
  css: boolean,
): string {
  if (id.startsWith(".") || id.startsWith("/")) return resolve(base, id);
  const req = createRequire(join(repo, "package.json"));
  if (!css) return req.resolve(id);
  if (id === "tailwindcss") return req.resolve("tailwindcss/index.css");
  if (id.endsWith(".css")) {
    try {
      return req.resolve(id);
    } catch {
      // A subpath behind an `exports` map without a "default" condition.
    }
  }
  const parts = id.split("/");
  const name = id.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]!;
  const dir = join(repo, "node_modules", name);
  const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
    style?: string;
    exports?: Record<string, string | Record<string, string>>;
  };
  const sub = id.slice(name.length);
  const entry = pkg.exports?.[sub ? `.${sub}` : "."];
  const file =
    typeof entry === "string"
      ? entry
      : (entry?.["style"] ?? entry?.["default"] ?? pkg.style);
  if (!file)
    throw new Error(`kit-safelist: cannot resolve the stylesheet ${id}`);
  return join(dir, file);
}

/**
 * Keeps the tokens Tailwind compiles to CSS in the Handbuch's own design
 * system (apps/docs/.storybook/preview.css without the safelist it is about to get).
 * A word list or a prefix rule drifted: it once let through code (`l.getProperty
 * Value(name).trim()`), file names (`money.test.ts:24`) and git refs in the
 * list, and a hand-kept list of bare utilities that missed `resize` and
 * `filter`. Tailwind's own answer has neither problem.
 */
export async function utilitiesOf(
  repo: string,
  tokens: string[],
): Promise<string[]> {
  const preview = join(repo, "apps/docs/.storybook", "preview.css");
  const css = readFileSync(preview, "utf8").replace(
    /@import "[^"]*kit-safelist\.css";/,
    "",
  );
  const design = await __unstable__loadDesignSystem(css, {
    base: dirname(preview),
    async loadStylesheet(id, base) {
      const path = resolveId(repo, id, base, true);
      return { path, base: dirname(path), content: readFileSync(path, "utf8") };
    },
    async loadModule(id, base) {
      const path = resolveId(repo, id, base, false);
      const mod = (await import(pathToFileURL(path).href)) as {
        default?: unknown;
      };
      return { path, base: dirname(path), module: mod.default ?? mod };
    },
  });
  const compiled = design.candidatesToCss(tokens);
  return tokens.filter((_, i) => compiled[i] != null);
}

/** The CSS file preview.css imports. */
export async function safelistCss(repo: string): Promise<string> {
  const all = new Set<string>();
  for (const f of fencedFiles(repo)) {
    for (const c of candidates(readFileSync(f, "utf8"))) all.add(c);
  }
  const list = (await utilitiesOf(repo, [...all])).sort();
  // Chunks of 400 keep each @source inline() line readable in a diff.
  const lines: string[] = [
    "/* Generated by pnpm kit:gen (apps/docs/scripts/kit-safelist.ts). Imported by apps/docs/.storybook/preview.css only. */",
  ];
  for (let i = 0; i < list.length; i += 400) {
    lines.push(
      `@source inline(${JSON.stringify(list.slice(i, i + 400).join(" "))});`,
    );
  }
  return `${lines.join("\n")}\n`;
}
