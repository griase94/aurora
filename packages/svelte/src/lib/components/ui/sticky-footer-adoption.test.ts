/**
 * STICKY_FOOTER only pins a footer. Without `use:stickyFooter` beside it the
 * footer neither rides the iOS keyboard nor clears the field that Tab moves
 * focus to (WCAG 2.4.11), and nothing on screen says so: the class looks
 * finished. This fails every file that takes the classes without the action.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// The repo root (this file sits in packages/svelte/src/lib/components/ui).
const REPO = join(__dirname, "../../../../../..");
/** Every caller in Aurora's package src/ (an application's: kit-canon-over-app-code.app.test.ts). */
const ROOTS = [join(REPO, "packages/svelte/src")];

function svelteFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...svelteFiles(p));
    else if (name.endsWith(".svelte")) out.push(p);
  }
  return out;
}

/**
 * Every reference to STICKY_FOOTER outside imports and comments: `{STICKY_FOOTER}`,
 * `cn(…, STICKY_FOOTER)`, `cn(STICKY_FOOTER)`, `${STICKY_FOOTER} …`. Each one is
 * an element that takes the classes (the old pattern only saw the first form and a trailing comma).
 */
export function stickyFooterUses(src: string): number {
  const code = src
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !/^\s*import\b/.test(l) && !/^\s*\/\//.test(l))
    .join("\n");
  return (code.match(/\bSTICKY_FOOTER\b/g) ?? []).length;
}

describe("STICKY_FOOTER adoption", () => {
  const users = ROOTS.flatMap((root) => svelteFiles(root))
    .filter((f) => !f.endsWith("ui/FormFooter.svelte"))
    .map((f) => ({ file: relative(REPO, f), src: readFileSync(f, "utf8") }))
    .filter(({ src }) => stickyFooterUses(src) > 0);

  // The kit's own components never take the classes (FormFooter owns them);
  // the callers are an application's (kit-canon-over-app-code.app.test.ts).
  it("sees every way a class expression can name the constant", () => {
    expect(stickyFooterUses("<div class={cn('px-4', STICKY_FOOTER)}>")).toBe(1);
    expect(stickyFooterUses("<div class={cn(STICKY_FOOTER)}>")).toBe(1);
    expect(stickyFooterUses("<div class={`${STICKY_FOOTER} px-4`}>")).toBe(1);
    expect(stickyFooterUses('<div class="{STICKY_FOOTER} px-4">')).toBe(1);
    expect(stickyFooterUses("import { STICKY_FOOTER } from 'x';\n// STICKY_FOOTER\n<!-- STICKY_FOOTER -->")).toBe(0);
  });

  it("every STICKY_FOOTER element also takes use:stickyFooter", () => {
    const missing = users
      .filter(({ src }) => (src.match(/use:stickyFooter\b/g) ?? []).length < stickyFooterUses(src))
      .map(({ file }) => file);
    expect(missing).toEqual([]);
  });
});
