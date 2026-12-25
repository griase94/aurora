/**
 * What apps get from the package compiles without a Svelte warning. An app may
 * run its own check with `--fail-on-warnings`, and a warning in the library
 * then stops the app, which can do nothing about it. Stories, specimens and
 * test fixtures do not ship and are not held to this; screen templates are
 * copied into apps and are.
 */
import { globSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { transpileModule, ModuleKind, ScriptTarget } from "typescript";
import { describe, expect, it } from "vitest";

const REPO = resolve(import.meta.dirname, "../..");
// The Svelte the package itself is built with.
const { compile, compileModule } = createRequire(
  resolve(REPO, "packages/svelte/package.json"),
)("svelte/compiler") as typeof import("svelte/compiler");

/**
 * Warnings on their way out, as "file code". An entry that no longer warns
 * turns this test red, so the list only shrinks: fix the warning instead of
 * adding one.
 */
const LEAVING = [
  "packages/svelte/src/lib/components/ui/bottom-sheet/BottomSheet.svelte state_referenced_locally",
];

/** What package.json's `files` leave out, in the source and in the templates. */
const UNSHIPPED = (file: string) =>
  file.startsWith("packages/svelte/templates/")
    ? /\.test\./.test(file)
    : /\.(test|spec|stories|showcase|demo)\.|-demo\.|\/demo-/.test(file);

/** The warnings of one file's text, as "line code". */
function warningsOf(text: string, filename: string): string[] {
  const { warnings } = filename.endsWith(".ts")
    ? compileModule(
        transpileModule(text, {
          compilerOptions: {
            target: ScriptTarget.ESNext,
            module: ModuleKind.ESNext,
          },
        }).outputText,
        { filename, generate: false },
      )
    : compile(text, { filename, generate: false });
  return warnings.map((w) => `${w.start?.line ?? 0} ${w.code}`);
}

describe("what ships compiles without a warning", () => {
  const files = globSync(
    "packages/svelte/{src,templates}/**/*.{svelte,svelte.ts}",
    {
      cwd: REPO,
    },
  )
    .filter((f) => !UNSHIPPED(f))
    .sort();

  it("finds the components, their modules and the templates", () => {
    for (const part of ["/ui/tabs/Tabs.svelte", ".svelte.ts", "/templates/"])
      expect(files.some((f) => f.includes(part))).toBe(true);
  });

  it("sees a warning when there is one", () => {
    expect(
      warningsOf("<div onpointerover={() => {}}>a</div>", "Probe.svelte"),
    ).toEqual(["1 a11y_no_static_element_interactions"]);
    expect(
      warningsOf(
        "export function f(): number { let n: number = $state(1); const m = n; return m; }",
        "probe.svelte.ts",
      ),
    ).toEqual(["1 state_referenced_locally"]);
  });

  it("no component, module or template warns", { timeout: 60_000 }, () => {
    const found = files.flatMap((f) =>
      warningsOf(readFileSync(resolve(REPO, f), "utf8"), f).map((w) => {
        const [line, code] = w.split(" ");
        // A module's line is the one in its text without types.
        const at = f.endsWith(".ts") ? f : `${f}:${line}`;
        return { key: `${f} ${code}`, told: `${at} ${code}` };
      }),
    );
    expect(
      found.filter((w) => !LEAVING.includes(w.key)).map((w) => w.told),
      "fix the warning in the component: an app that fails on warnings cannot",
    ).toEqual([]);
    expect(
      LEAVING.filter((key) => !found.some((w) => w.key === key)),
      "warns no more: take it out of LEAVING",
    ).toEqual([]);
  });
});
