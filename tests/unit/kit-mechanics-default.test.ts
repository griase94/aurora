// @vitest-environment node
/**
 * CI, the nightly and a local run make the same kit tests only while they share
 * one default: a test that is red in CI has to run locally by its name.
 */
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { rerunCommand } from "../_helpers/trace-hint-reporter";

const ROOT = resolve(import.meta.dirname, "../..");

const mechanics = async (env: string | undefined) => {
  vi.resetModules();
  vi.stubEnv("KIT_MECHANICS", env);
  return (await import("../../apps/docs/tests/kit/_helpers/mechanics"))
    .KIT_MECHANICS;
};

describe("the kit mechanics", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("are on unless KIT_MECHANICS=0 asks for the older way", async () => {
    expect(await mechanics(undefined)).toBe(true);
    expect(await mechanics("1")).toBe(true);
    expect(await mechanics("0")).toBe(false);
  });

  it("CI measures an edited spec the way in which it makes its own tests", () => {
    const dir = resolve(ROOT, "apps/docs/tests/kit");
    const asking = readdirSync(dir)
      .filter((file) => file.endsWith(".spec.ts"))
      .filter((file) =>
        readFileSync(resolve(dir, file), "utf8").includes(
          'from "./_helpers/mechanics"',
        ),
      );
    const ci = readFileSync(resolve(ROOT, ".github/workflows/ci.yml"), "utf8");
    const older = /^ *(\S+\.spec\.ts(?: \| \S+\.spec\.ts)*)\) older\+=/m
      .exec(ci)?.[1]
      ?.split(" | ");
    // A new spec that asks for the mechanics: does it make its tests by
    // default (then it belongs in this list), or does another spec run them
    // (then it belongs in ci.yml's)?
    const byDefault = ["axe-stories.spec.ts", "docs-pages.spec.ts"];
    expect([...byDefault, ...(older ?? [])].sort()).toEqual(asking.sort());
  });

  it("a rerun of the older way's failures asks for the older way", () => {
    const command = () =>
      rerunCommand(resolve(ROOT, "apps/docs/playwright.kit.config.ts"), ROOT);
    vi.stubEnv("KIT_MECHANICS", "0");
    expect(command()).toMatch(/^KIT_MECHANICS=0 bash /);
    vi.stubEnv("KIT_MECHANICS", undefined);
    expect(command()).toMatch(/^bash /);
  });
});
