// @vitest-environment node
/**
 * Aurora core compiles from its own folder.
 *
 * Starting from every shipped core file (scripts/lint/core-boundary.mjs names
 * the roots), this follows every import, type-only ones included, to the real
 * file it resolves to: `$lib/…`, `./…` and `../…` alike, `.js` written for a
 * `.ts` file, a folder's index. The walk stays inside core; an edge that
 * leaves it is a crossing. Every crossing must be listed in
 * tests/unit/core-boundary.allowlist.json with its reason, and every listed
 * crossing must still exist: the list only shrinks.
 *
 * The ESLint rule `aurora/core-boundary` reads the same module, so `pnpm
 * lint` names a new crossing at the import line; this test is the closure
 * proof that does not depend on ESLint's file globs.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ESLint } from "eslint";
import ts from "typescript-eslint";
import {
  CORE_ROOTS,
  REPO,
  coreBoundaryPlugin,
  crossingEdge,
  importsOf,
  isCore,
  isShipped,
  isShippedCore,
  loadAllowlist,
  resolveImport,
} from "../../scripts/lint/core-boundary.mjs";

/**
 * Test data that spells an import builds it through these, so the CI
 * selector's import graph (scripts/ci-select/graph.ts) reads it as code that
 * writes code, not as an import of this file.
 */
const q = (spec: string) => `"${spec}"`;
const from = (spec: string) => `from "${spec}"`;

function walk(rel: string, out: string[] = []): string[] {
  const abs = join(REPO, rel);
  if (statSync(abs).isFile()) {
    out.push(rel);
    return out;
  }
  for (const name of readdirSync(abs)) walk(`${rel}/${name}`, out);
  return out;
}

// A tree without the application has no `src/lib/mail`: the package roots stay strict.
const CORE_FILES = CORE_ROOTS.filter(
  (r) => !r.startsWith("src/") || existsSync(join(REPO, r)),
)
  .flatMap((r) => walk(r))
  .filter(isShippedCore);

/** Every crossing reachable from core, with the path that reaches it. */
function crossings(): Map<string, string[]> {
  const found = new Map<string, string[]>();
  const seen = new Set<string>();
  const queue = CORE_FILES.map((f) => ({ file: f, path: [f] }));
  for (const f of CORE_FILES) seen.add(f);
  while (queue.length) {
    const { file, path } = queue.shift()!;
    const src = readFileSync(join(REPO, file), "utf8");
    for (const { specifier } of importsOf(src)) {
      const edge = crossingEdge(file, specifier);
      if (edge) {
        if (!found.has(edge)) found.set(edge, path);
        continue;
      }
      const hit = resolveImport(file, specifier);
      if (hit.kind !== "file" || seen.has(hit.target)) continue;
      // A core file that is not shipped (a test helper, say) is still read
      // when a shipped one imports it: the closure is what core ships.
      if (!/\.(ts|svelte)$/.test(hit.target)) continue;
      seen.add(hit.target);
      try {
        statSync(join(REPO, hit.target));
      } catch {
        continue;
      }
      queue.push({ file: hit.target, path: [...path, hit.target] });
    }
  }
  return found;
}

describe("Aurora core imports only core and packages", () => {
  const allowed = loadAllowlist();
  const found = crossings();

  it("has core files to check", () => {
    expect(CORE_FILES.length).toBeGreaterThan(300);
    expect(CORE_FILES).toContain(
      "packages/svelte/src/lib/components/ui/button/button.svelte",
    );
    expect(CORE_FILES).toContain(
      "packages/svelte/src/lib/engines/money/format.ts",
    );
  });

  it("no crossing outside the allowlist", () => {
    const fresh = [...found.keys()].filter((e) => !(e in allowed)).sort();
    expect(
      fresh.map((e) => `${e}   (via ${found.get(e)!.join(" -> ")})`),
      "a core file reaches outside core: take it as a prop or a context, move it into core, or move the file out of core",
    ).toEqual([]);
  });

  it("the allowlist only shrinks: every listed crossing still exists", () => {
    const stale = Object.keys(allowed).filter((e) => !found.has(e));
    expect(stale, "this crossing is gone: delete its line").toEqual([]);
  });

  it("every listed crossing says why it is still here", () => {
    for (const [edge, why] of Object.entries(allowed))
      expect(why.trim().length, edge).toBeGreaterThan(10);
  });

  /**
   * Acceptance: the allowlist reaches 0. The last edges were the `$app`
   * imports the router seam rewired through AuroraContext;
   * with both on main, core crosses nothing.
   */
  it("no crossing is left: core imports only core and packages", () => {
    expect(Object.keys(allowed)).toEqual([]);
  });
});

describe("the resolver and the rule see through relative paths", () => {
  const UI =
    "packages/svelte/src/lib/components/ui/list-toolbar/ListHead.svelte";

  it("resolves $lib, relative and folder specifiers to the real file", () => {
    expect(resolveImport(UI, "../../../engines/money/format.js")).toEqual({
      kind: "file",
      target: "packages/svelte/src/lib/engines/money/format.ts",
    });
    expect(resolveImport(UI, "./toolbar-class.js")).toEqual({
      kind: "file",
      target:
        "packages/svelte/src/lib/components/ui/list-toolbar/toolbar-class.ts",
    });
    expect(resolveImport(UI, "../../../engines/date")).toEqual({
      kind: "file",
      target: "packages/svelte/src/lib/engines/date/index.ts",
    });
    expect(resolveImport(UI, "bits-ui")).toEqual({ kind: "package" });
    expect(resolveImport(UI, "$app/state")).toEqual({
      kind: "virtual",
      target: "$app/state",
    });
  });

  it("a core file importing $app/* crosses to the virtual module", () => {
    expect(crossingEdge(UI, "$app/navigation")).toBe(
      `${UI} -> $app/navigation`,
    );
  });

  it("core, packages and a non-core importer are not crossings", () => {
    expect(crossingEdge(UI, "../button/index.js")).toBeNull();
    expect(crossingEdge(UI, "../../../utils.js")).toBeNull();
    // The other package by name; the adapter alone may reach `$app`.
    expect(crossingEdge(UI, "@aurora/tokens")).toBeNull();
    expect(
      crossingEdge("packages/svelte/src/lib/sveltekit.ts", "$app/navigation"),
    ).toBeNull();
    expect(
      crossingEdge("src/lib/mail/theme.ts", "$lib/mail/styles.js"),
    ).toBeNull();
    expect(crossingEdge(UI, "@lucide/svelte/icons/x")).toBeNull();
    expect(isCore("src/lib/components/widgets/TaskRow.svelte")).toBe(false);
    expect(
      isShipped(
        "packages/svelte/src/lib/components/ui/button/Button.stories.svelte",
      ),
    ).toBe(false);
    expect(
      isShipped(
        "packages/svelte/src/lib/components/ui/postcode-city/PostcodeCity.demo.svelte",
      ),
    ).toBe(false);
  });

  it("reads static, type-only, re-export and dynamic imports, not comments", () => {
    const src = [
      `<script lang="ts">import { a } ${from("$lib/a.js")};`,
      `import type { B } ${from("./b.js")};`,
      `export * ${from("./e.js")};`,
      `const h = await import(${q("./h.svelte")});`,
      `// import { j } ${from("./commented.js")};`,
      `<!-- import { k } ${from("./markup.js")}; -->`,
    ].join("\n");
    expect(
      importsOf(src).map((e: { specifier: string }) => e.specifier),
    ).toEqual(["$lib/a.js", "./b.js", "./e.js", "./h.svelte"]);
  });

  // Regression: a string holding `/*` (a glob) opened a "comment" that hid every
  // import after it, until the next `*/` anywhere in the file.
  it("reads the imports after a string that holds a comment opener", () => {
    const src = [
      `const glob = "icons/*.svg";`,
      `import { a } ${from("./after-glob.js")};`,
      `const url = 'https://example.org/*';`,
      `/* import { b } ${from("./block-comment.js")}; */`,
      `import { c } ${from("./after-block.js")};`,
    ].join("\n");
    expect(
      importsOf(src).map((e: { specifier: string }) => e.specifier),
    ).toEqual(["./after-glob.js", "./after-block.js"]);
  });
});

describe("a core file that leaves core for a kit or application target is a crossing", () => {
  const UI =
    "packages/svelte/src/lib/components/ui/list-toolbar/ListHead.svelte";
  // From packages/svelte/src/lib/components/ui/list-toolbar, seven levels up
  // is the repo root. None of these targets needs the application's tree:
  // the crossing is read off the resolved path, in either repository.
  const ROOT = "../../../../../../..";

  it.each([
    [
      "the docs app",
      `${ROOT}/apps/docs/src/lib/kit/taxonomy.js`,
      "apps/docs/src/lib/kit/taxonomy.ts",
    ],
    [
      "the other package by a relative path",
      `${ROOT}/packages/tokens/src/lib/generate.js`,
      "packages/tokens/src/lib/generate.ts",
    ],
    [
      "a script at the root",
      `${ROOT}/scripts/aurora-entries.mjs`,
      "scripts/aurora-entries.mjs",
    ],
  ])("%s", (_what, specifier, target) => {
    expect(crossingEdge(UI, specifier)).toBe(`${UI} -> ${target}`);
  });

  it("$lib in a package means the consuming app, so it is a crossing, and so is $app", () => {
    expect(crossingEdge(UI, "$lib/utils.js")).toMatch(
      new RegExp(`^${UI} -> src/lib/utils\\.`),
    );
    expect(crossingEdge(UI, "$app/state")).toBe(`${UI} -> $app/state`);
  });

  it("the package's own files, the engines and a package by name are not crossings", () => {
    expect(crossingEdge(UI, "../../../engines/date/index.js")).toBeNull();
    expect(crossingEdge(UI, "../button/index.js")).toBeNull();
    expect(crossingEdge(UI, "bits-ui")).toBeNull();
  });
});

describe("ESLint's aurora/core-boundary, run alone on planted files", () => {
  // The rule with the TypeScript parser and nothing else, so it needs no
  // repository's lint setup and gives the same verdict in a tree without an
  // application (the repository's own config is read by
  // core-boundary.app.test.ts).
  const eslint = new ESLint({
    cwd: REPO,
    cache: false,
    overrideConfigFile: true,
    overrideConfig: [
      { files: ["**/*.ts"], languageOptions: { parser: ts.parser } },
      {
        files: ["**/*.ts"],
        plugins: { aurora: coreBoundaryPlugin },
        rules: { "aurora/core-boundary": "error" },
      },
    ],
  });

  async function lint(file: string, code: string) {
    const [res] = await eslint.lintText(code, { filePath: join(REPO, file) });
    return res!.messages
      .filter((m) => m.ruleId === "aurora/core-boundary")
      .map((m) => m.message);
  }

  const PROBE = "packages/svelte/src/lib/components/ui/button/probe.ts";

  it("flags a relative escape to the docs app, $lib and $app, and leaves the kit's own imports", async () => {
    const msgs = await lint(
      PROBE,
      [
        `import { T } ${from("../../../../../../../apps/docs/src/lib/kit/taxonomy.js")};`,
        `import { u } ${from("$lib/utils.js")};`,
        `import { s } ${from("$app/state")};`,
        `import { cn } ${from("../../../utils.js")};`,
        `import { Dialog } ${from("bits-ui")};`,
        `import type { Theme } ${from("@aurora/tokens")};`,
        "export const x = [T, u, s, cn, Dialog] as const;",
      ].join("\n"),
    );
    expect(msgs).toHaveLength(3);
    expect(msgs[0]).toContain("apps/docs/src/lib/kit/taxonomy.ts");
    expect(msgs[1]).toContain("src/lib/utils"); // aurora-workspace: keep
    expect(msgs[2]).toContain("$app/state");
  });

  it("leaves a story and a file outside core alone", async () => {
    const code = `import { u } ${from("$lib/utils.js")};\nexport const x = u;`;
    expect(
      await lint(
        "packages/svelte/src/lib/components/ui/button/probe.stories.ts",
        code,
      ),
    ).toEqual([]);
    expect(await lint("apps/docs/src/lib/kit/probe.ts", code)).toEqual([]);
  });
});
