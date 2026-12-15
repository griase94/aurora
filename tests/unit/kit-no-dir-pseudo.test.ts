/**
 * Writing direction in kit CSS comes from a `[dir]` ancestor, never from the
 * `:dir()` pseudo-class (CHARTER.md, C-RTL-1, "Direction selectors").
 *
 * Tailwind 4 compiles every stylesheet that passes through it with
 * lightningcss, and its browser targets sit below the first versions with
 * `:dir()`. lightningcss then rewrites `X:dir(rtl)` into
 * `X:is(:lang(ar), :lang(he), …)`, which matches by language, not by
 * direction: the rule is wrong whenever the two disagree (`dir="rtl"` on a
 * page whose `lang` is not an RTL language, a forced-RTL story or test, a
 * nested `dir` container, an RTL language shown left to right). An app
 * compiles the package's CSS with its own Tailwind, so no setting in this
 * repository can keep `:dir()` alive: the sources must not use it.
 */
import { describe, expect, it } from "vitest";
import { globSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const REPO = resolve(__dirname, "..", "..");
const SOURCES = [
  "packages/svelte/src/**/*.svelte",
  "packages/svelte/src/**/*.css",
  "packages/svelte/src/**/*.ts",
  "packages/tokens/src/**/*.css",
];

/** The failure message: what is wrong and what to write instead. */
const CONVENTION =
  ":dir() is lowered to :lang() by the CSS build and then matches by language, not direction, " +
  "so it is wrong whenever dir and lang disagree. Prefer logical properties; where a direction " +
  'selector is needed, write [dir="rtl"] .part (in Svelte: :global([dir="rtl"]) .part). ' +
  'See packages/svelte/CHARTER.md, C-RTL-1, "Direction selectors".';

/**
 * Files still waiting for their own fix. Each entry is removed by the change
 * that fixes it; the list only shrinks.
 */
const PENDING = new Set([
  "packages/svelte/src/lib/components/ui/overlay/overlay.css",
]);

/** Comments are prose: a source may explain why it avoids the pseudo-class. */
function withoutComments(text: string): string {
  const blank = (comment: string) => comment.replace(/[^\n]/g, "");
  return text
    .replace(/\/\*[\s\S]*?\*\//g, blank)
    .replace(/<!--[\s\S]*?-->/g, blank);
}

/** The files and lines that use `:dir(` in CSS. */
function dirPseudoUses(
  files: readonly string[],
  read: (path: string) => string,
): string[] {
  const found: string[] = [];
  for (const file of files) {
    const lines = withoutComments(read(file)).split("\n");
    lines.forEach((line, i) => {
      if (/:dir\(/.test(line)) found.push(`${file}:${i + 1}: ${line.trim()}`);
    });
  }
  return found;
}

describe("writing direction in kit CSS", () => {
  it("finds a :dir() rule and ignores one in a comment", () => {
    const text: Record<string, string> = {
      "a.css": ".x:dir(rtl) { scale: -1 1; }",
      "b.css": '/* not :dir(rtl) */ [dir="rtl"] .x { scale: -1 1; }',
    };
    expect(dirPseudoUses(Object.keys(text), (f) => text[f]!)).toEqual([
      "a.css:1: .x:dir(rtl) { scale: -1 1; }",
    ]);
  });

  it("keeps line numbers across a comment that spans lines", () => {
    const text = "/* one\n two */\n.x:dir(rtl) {}";
    expect(dirPseudoUses(["c.css"], () => text)).toEqual([
      "c.css:3: .x:dir(rtl) {}",
    ]);
  });

  it("no kit source uses the :dir() pseudo-class", () => {
    const files = SOURCES.flatMap((pattern) =>
      globSync(pattern, { cwd: REPO }),
    ).sort();
    expect(files.length).toBeGreaterThan(0);
    const read = (f: string) => readFileSync(resolve(REPO, f), "utf8");
    expect(
      dirPseudoUses(
        files.filter((f) => !PENDING.has(f)),
        read,
      ),
      CONVENTION,
    ).toEqual([]);
  });

  it("every pending file still needs its fix", () => {
    const read = (f: string) => readFileSync(resolve(REPO, f), "utf8");
    for (const file of PENDING) {
      expect(dirPseudoUses([file], read), file).not.toEqual([]);
    }
  });
});
