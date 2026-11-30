// @vitest-environment node
/**
 * Atlas shows the kit as it is today, so it never uses an API wave 2
 * deprecated: no deprecated Button variant or size and
 * no lifecycle word where a core Tone belongs. The aliases are read from the
 * components themselves, so a new alias is guarded the day it is added.
 * A do/don't example's `bad*` snippet shows a mistake on purpose and is
 * skipped. `size="row"` stays allowed until the next major version: the adoption guard
 * still asks a page header's primary for it, and the next major version
 * retires the alias and flips that rule together.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ifApp } from "./helpers/scan-roots";

const REPO = resolve(__dirname, "..", "..");
const button = readFileSync(
  join(REPO, "packages/svelte/src/lib/components/ui/button/button.svelte"),
  "utf8",
);
function aliases(name: string): string[] {
  const block = new RegExp(`${name} = \\{([\\s\\S]*?)\\}`).exec(button)?.[1];
  if (!block) throw new Error(`button.svelte: ${name} not found`);
  return [...block.matchAll(/^\s*"?([\w-]+)"?\s*:/gm)].map((m) => m[1]!);
}
const VARIANTS = new Set(aliases("BUTTON_VARIANT_ALIASES"));
const SIZES = new Set(
  aliases("BUTTON_SIZE_ALIASES").filter((s) => s !== "row"),
);
const LEGACY_TONE = new Set(
  [
    ...(
      /LEGACY_TONE = \{([\s\S]*?)\}/.exec(
        readFileSync(
          join(REPO, "packages/svelte/src/lib/styles/tone.ts"),
          "utf8",
        ),
      )?.[1] ?? ""
    ).matchAll(/^\s*(\w+):/gm),
  ].map((m) => m[1]!),
);

function walk(dir: string, keep: (f: string) => boolean, out: string[] = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, keep, out);
    else if (keep(p)) out.push(p);
  }
  return out;
}
const files = [
  ...ifApp(() =>
    walk(join(REPO, "src/lib/components"), (f) =>
      f.endsWith(".showcase.svelte"),
    ),
  ),
  ...walk(join(REPO, "apps/docs/src/lib/kit/showcase"), (f) =>
    f.endsWith(".svelte"),
  ),
];
const withoutBad = (src: string) =>
  src.replace(/\{#snippet bad\w*\([^)]*\)\}[\s\S]*?\{\/snippet\}/g, "");

describe("Atlas uses no deprecated kit API", () => {
  it("reads the aliases from the components", () => {
    expect(VARIANTS.size).toBeGreaterThan(0);
    expect(SIZES.size).toBeGreaterThan(0);
    expect(LEGACY_TONE.size).toBeGreaterThan(0);
  });

  it("no Button wears a deprecated variant or size, in markup or in a usage snippet", () => {
    const stale: string[] = [];
    for (const f of files) {
      const src = withoutBad(readFileSync(f, "utf8"));
      // A tag may hold `=>` inside {…}: braces are skipped whole.
      for (const m of src.matchAll(/<Button\b(?:[^>{]|\{[^}]*\})*>/g)) {
        const v = /\bvariant=\\?"([\w-]+)\\?"/.exec(m[0])?.[1];
        const s = /\bsize=\\?"([\w-]+)\\?"/.exec(m[0])?.[1];
        if (v && VARIANTS.has(v))
          stale.push(`${relative(REPO, f)}: variant="${v}"`);
        if (s && SIZES.has(s)) stale.push(`${relative(REPO, f)}: size="${s}"`);
      }
    }
    expect(stale).toEqual([]);
  });

  it("no tone prop carries a lifecycle word where a core Tone belongs", () => {
    const stale: string[] = [];
    for (const f of files) {
      const src = withoutBad(readFileSync(f, "utf8"));
      for (const m of src.matchAll(/\btone=\\?"(\w+)\\?"/g))
        if (LEGACY_TONE.has(m[1]!))
          stale.push(`${relative(REPO, f)}: tone="${m[1]}"`);
    }
    expect(stale).toEqual([]);
  });
});
