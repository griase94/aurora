// @vitest-environment node
/**
 * A Handbook page's prose never holds a bare `{name}` the page does not
 * declare. MDX reads `{…}` outside code as a JavaScript expression, so
 * “Copy {Label}” in a sentence is a reference to a variable `Label`: the page
 * compiles, and then throws `Label is not defined` the moment it renders
 * (the CopyField and MultiselectChip pages, 22.11). Written in inline code
 * (`` `Copy {Label}` ``) it is text. This reads every MDX page of the kit
 * without a build, so it runs on every change; the Playwright docs checks
 * (`openDocsPage`) fail on a page error too, on the pages they render.
 */
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const REPO = resolve(__dirname, "..", "..");

/** Literals and globals an expression may name without declaring them. */
const GLOBALS = new Set([
  "true",
  "false",
  "null",
  "undefined",
  "Infinity",
  "NaN",
]);

/** Names a page declares: its imports and its own exports. */
export function declared(mdx: string): Set<string> {
  const names = new Set<string>();
  for (const m of mdx.matchAll(
    /^import\s+([\s\S]*?)\s+from\s+["'][^"']+["'];?/gm,
  )) {
    const clause = m[1]!;
    for (const n of clause.matchAll(/\*\s+as\s+(\w+)/g)) names.add(n[1]!);
    const braces = /\{([^}]*)\}/.exec(clause);
    if (braces)
      for (const part of braces[1]!.split(","))
        names.add(
          part
            .trim()
            .split(/\s+as\s+/)
            .pop()!
            .trim(),
        );
    const def = /^(\w+)/.exec(clause.trim());
    if (def) names.add(def[1]!);
  }
  for (const m of mdx.matchAll(/^export\s+(?:const|let|function)\s+(\w+)/gm))
    names.add(m[1]!);
  names.delete("");
  return names;
}

/** The bare `{name}` and `{name.prop}` expressions of a page's prose that it does not declare. */
export function undeclaredExpressions(mdx: string): string[] {
  const names = declared(mdx);
  const prose = mdx
    .replace(/^```[\s\S]*?^```[ \t]*$/gm, "")
    .replace(/^(?:import|export)\s[\s\S]*?;[ \t]*$/gm, "")
    .replace(/`[^`\n]*`/g, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  const out: string[] = [];
  for (const m of prose.matchAll(/\{\s*([A-Za-z_$][\w$]*)(?:\.[\w$]+)*\s*\}/g))
    if (!names.has(m[1]!) && !GLOBALS.has(m[1]!)) out.push(m[0]);
  return out;
}

describe("Handbook MDX: no undeclared expression in prose", () => {
  it("catches a brace in a sentence and passes it in inline code (inversion)", () => {
    const head = 'import * as Stories from "./X.stories.svelte";\n\n';
    expect(undeclaredExpressions(`${head}a name: “Copy {Label}”.\n`)).toEqual([
      "{Label}",
    ]);
    expect(undeclaredExpressions(`${head}a name: \`Copy {Label}\`.\n`)).toEqual(
      [],
    );
    expect(
      undeclaredExpressions(`${head}<Canvas of={Stories.Overview} />\n`),
    ).toEqual([]);
    expect(
      undeclaredExpressions(`${head}\`\`\`svelte\n<p>{label}</p>\n\`\`\`\n`),
    ).toEqual([]);
  });

  it("no page of the kit holds one", () => {
    const pages = execSync(
      "git ls-files 'packages/svelte/src/lib/**/*.mdx' 'apps/docs/src/lib/kit/**/*.mdx'",
      { cwd: REPO, encoding: "utf8" },
    )
      .trim()
      .split("\n")
      .filter(Boolean);
    expect(pages.length).toBeGreaterThan(80);
    const bad = pages.flatMap((f) =>
      undeclaredExpressions(readFileSync(resolve(REPO, f), "utf8")).map(
        (e) => `${f}: ${e}`,
      ),
    );
    expect(bad).toEqual([]);
  });
});
