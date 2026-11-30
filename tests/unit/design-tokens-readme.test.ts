// @vitest-environment node
/**
 * Every token docs/design/tokens/README.md names is declared (aurora-sync B).
 *
 * The README is where a builder looks a token up. After a rename it keeps
 * naming the old one, and the builder writes `var(--gone)`, which CSS turns
 * into nothing without an error. A backticked `--name` resolves when a
 * tracked CSS file under src/ declares `--name` or, for Tailwind's colour
 * namespace, `--color-name`.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const README = "docs/design/tokens/README.md";

function declared(): Set<string> {
  // The app's src/ and Aurora's packages, where the tokens live.
  const files = execFileSync(
    "git",
    ["ls-files", "src/*.css", "src/**/*.css", "packages/**/*.css"],
    { encoding: "utf8" },
  )
    .split("\n")
    .filter(Boolean);
  const out = new Set<string>();
  for (const f of files)
    for (const m of readFileSync(f, "utf8").matchAll(/(--[a-z0-9-]+)\s*:/g))
      out.add(m[1]!);
  return out;
}

describe("the token README names only declared tokens", () => {
  it("reads both sides", () => {
    const known = declared();
    expect(known.has("--color-primary") || known.has("--primary")).toBe(true);
    expect(readFileSync(README, "utf8")).toMatch(/`--[a-z]/);
  });

  it("every backticked --token in the README is declared under src/", () => {
    const known = declared();
    const missing = [
      ...new Set(
        [...readFileSync(README, "utf8").matchAll(/`(--[a-z0-9-]+)`/g)].map(
          (m) => m[1]!,
        ),
      ),
    ].filter((n) => !known.has(n) && !known.has("--color-" + n.slice(2)));
    expect(
      missing,
      `${README} names tokens no CSS declares; rename them to the current token`,
    ).toEqual([]);
  });
});
