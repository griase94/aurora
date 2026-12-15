// @vitest-environment node
/**
 * The codemod runner is reachable as a package bin, so an app runs it with
 * `pnpm exec aurora-codemods` whatever name the package is installed under
 * (`aurora-pin` installs it as `@aurora/svelte`, not under its own name).
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const PKG = resolve("packages/svelte");
const manifest = JSON.parse(readFileSync(join(PKG, "package.json"), "utf8"));

describe("codemod runner bin", () => {
  it("package.json has the aurora-codemods bin, a file with a node shebang", () => {
    const rel = manifest.bin?.["aurora-codemods"];
    expect(rel).toBe("./codemods/run.mjs");
    expect(existsSync(join(PKG, rel))).toBe(true);
    expect(readFileSync(join(PKG, rel), "utf8")).toMatch(
      /^#!\/usr\/bin\/env node\n/,
    );
  });

  it("ships the runner", () => {
    expect(manifest.files).toContain("codemods");
  });

  it("the runner's header and usage do not name the package under its own scope", () => {
    const text = readFileSync(join(PKG, "codemods/run.mjs"), "utf8");
    expect(text).not.toMatch(/aurora-svelte\/codemods/);
    expect(text).toMatch(/aurora-codemods/);
  });
});
