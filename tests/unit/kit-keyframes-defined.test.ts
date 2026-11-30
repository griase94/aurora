// @vitest-environment node
/**
 * Every keyframe a kit stylesheet animates is defined by a kit stylesheet.
 *
 * A consumer of `@aurora/svelte/css` gets the kit's rules, not the reference
 * app's `app.css`: an `animation` that names a keyframe only the app defines
 * runs nothing anywhere else (the docs app stopped receiving app.css in the
 * docs split, which is how this showed up). Read over every tracked package
 * stylesheet and Svelte `<style>` block; Svelte's `-global-` prefix is the
 * keyframe's global name.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const REPO = resolve(__dirname, "..", "..");

/**
 * Keyframes a kit stylesheet animates that only the app defines, each with
 * its owner. Shrink-only: a new one fails, and so does one that is gone.
 */
const KNOWN_UNDEFINED: { name: string; why: string }[] = [];

const KEYWORDS = new Set(
  "none infinite both forwards backwards alternate alternate-reverse reverse normal linear ease ease-in ease-out ease-in-out step-start step-end running paused initial inherit unset revert".split(
    " ",
  ),
);

/** The CSS of a stylesheet or of a Svelte file's `<style>` blocks, without comments. */
function cssOf(file: string, text: string): string {
  const css = file.endsWith(".svelte")
    ? [...text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)]
        .map((m) => m[1] ?? "")
        .join("\n")
    : text;
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

export function keyframesOf(css: string): {
  defined: string[];
  animated: string[];
} {
  const defined = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) =>
    m[1]!.replace(/^-global-/, ""),
  );
  const animated = [
    ...css.matchAll(/(?<![\w-])animation(?:-name)?\s*:\s*([^;}]+)/g),
  ].flatMap((m) =>
    m[1]!
      .replace(/[\w-]+\([^)]*\)/g, " ")
      .split(/[\s,]+/)
      .filter((t) => /^[a-z_][\w-]*$/i.test(t) && !KEYWORDS.has(t)),
  );
  return { defined, animated };
}

describe("kit keyframes", () => {
  it("reads names from shorthands and `-global-` definitions (inversion)", () => {
    const { defined, animated } = keyframesOf(
      [
        "@keyframes -global-drain { to { opacity: 0 } }",
        "@keyframes spin { to { rotate: 1turn } }",
        ".a { animation: drain var(--dur) cubic-bezier(0.2, 0, 0, 1) both; }",
        ".b { animation-name: spin, vt-fade-in; }",
        ".c { animation: none; }",
      ].join("\n"),
    );
    expect(defined).toEqual(["drain", "spin"]);
    expect(animated).toEqual(["drain", "spin", "vt-fade-in"]);
  });

  it("are all defined in a kit stylesheet, but the named exceptions", () => {
    const files = execFileSync("git", ["ls-files", "-z", "--", "packages"], {
      cwd: REPO,
      encoding: "utf8",
    })
      .split("\0")
      .filter((f) => /\.(css|svelte)$/.test(f));
    const defined = new Set<string>();
    const animated = new Map<string, string>();
    for (const f of files) {
      const k = keyframesOf(cssOf(f, readFileSync(join(REPO, f), "utf8")));
      for (const n of k.defined) defined.add(n);
      for (const n of k.animated) if (!animated.has(n)) animated.set(n, f);
    }
    const undefinedNames = [...animated.keys()]
      .filter((n) => !defined.has(n))
      .sort();
    expect(
      undefinedNames,
      "a kit stylesheet animates a keyframe no kit stylesheet defines: define it in the kit (KNOWN_UNDEFINED names the ones left)",
    ).toEqual(KNOWN_UNDEFINED.map((k) => k.name).sort());
  });
});
