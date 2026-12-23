// @vitest-environment node
/**
 * The Handbook's Tailwind sources cover every file it renders (HP-6), and it
 * renders no application file.
 *
 * Once the Handbook imported product components (PageShell, DetailHero,
 * SphereBadge) from the repository's src/lib, and a narrowed preview scan lost
 * 85 utilities they use. Those pages now render kit-only stand-ins
 * (apps/docs/src/lib/kit/stand-ins), so the Handbook builds from the Aurora
 * repository alone, which has no app.
 *
 * This follows the import graph of everything the Handbook ships (the docs
 * app's own files and Aurora's package, Atlas excluded). `$lib` resolves in the
 * package that owns the importing file. The graph must reach no file under the
 * application's src/, and the preview CSS must scan the docs app's own source.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const REPO = resolve(__dirname, "..", "..");

function tracked(prefix: string): string[] {
  return execFileSync("git", ["ls-files", "-z", "--", prefix], {
    cwd: REPO,
    encoding: "utf8",
  })
    .split("\0")
    .filter((f) => /\.(ts|js|svelte|mdx)$/.test(f));
}

function specifiersOf(file: string, source: string): string[] {
  const blocks = file.endsWith(".svelte")
    ? [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(
        (m) => m[1] ?? "",
      )
    : [source];
  return blocks.flatMap((b) =>
    ts.preProcessFile(b, true, true).importedFiles.map((f) => f.fileName),
  );
}

const CANDIDATES = [
  "",
  ".ts",
  ".js",
  ".svelte",
  ".svelte.ts",
  "/index.ts",
  "/index.js",
];

/**
 * The `$lib` a file's own package resolves: the docs app and the Aurora package
 * each have one. Only a file outside both is the application's (whose `$lib`
 * is src/lib), and the Handbook must not reach one.
 */
function libOf(file: string): string {
  if (file.startsWith("apps/docs/")) return "apps/docs/src/lib";
  if (file.startsWith("packages/svelte/")) return "packages/svelte/src/lib";
  return "src/lib";
}

/** The tracked repo file a specifier names, or null (a package, or no such file). */
function resolveSpecifier(file: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("$lib/")) base = posix.join(libOf(file), spec.slice(5));
  else if (spec.startsWith(".")) base = posix.join(dirname(file), spec);
  else return null;
  const bare = base.replace(/\.js$/, "");
  for (const stem of new Set([base, bare]))
    for (const ext of CANDIDATES) {
      const path = stem + ext;
      const abs = join(REPO, path);
      if (existsSync(abs) && statSync(abs).isFile()) return path;
    }
  return null;
}

/** Every repo file the Handbook's files reach, the files themselves included. */
function closure(roots: string[]): Set<string> {
  const seen = new Set<string>();
  const queue = [...roots];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    for (const spec of specifiersOf(
      file,
      readFileSync(join(REPO, file), "utf8"),
    )) {
      const next = resolveSpecifier(file, spec);
      if (next && !seen.has(next)) queue.push(next);
    }
  }
  return seen;
}

/** The folders `@source "…"` lines of preview.css name, repo-relative. */
function previewSources(): string[] {
  const css = readFileSync(
    join(REPO, "apps/docs/.storybook/preview.css"),
    "utf8",
  );
  return [...css.matchAll(/^@source\s+"([^"]+)"/gm)].map((m) =>
    posix.normalize(posix.join("apps/docs/.storybook", m[1]!)),
  );
}

const SHIPPED_BY_HANDBOOK = [
  ...tracked("apps/docs/src/lib/kit").filter(
    (f) => !f.includes("/kit/showcase/"),
  ),
  ...tracked("packages/svelte/src"),
];

describe("the preview CSS scans every file the Handbook renders (HP-6)", () => {
  it("reads the sources and the import graph (a renamed root must not pass on nothing)", () => {
    expect(previewSources()).toContain("apps/docs/src");
    expect(SHIPPED_BY_HANDBOOK).toContain(
      "apps/docs/src/lib/kit/patterns/DetailPage.stories.svelte",
    );
    expect(closure(SHIPPED_BY_HANDBOOK)).toContain(
      "apps/docs/src/lib/kit/stand-ins/PageHeader.svelte",
    );
  });

  it("reaches no application file: the Handbook renders Aurora and its own files only", () => {
    const app = [...closure(SHIPPED_BY_HANDBOOK)].filter((f) =>
      f.startsWith("src/"),
    );
    expect(app).toEqual([]);
  });
});
