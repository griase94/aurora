/**
 * CI, the nightly and a local run make the same kit tests only while they share
 * one default: a test that is red in CI has to run locally by its name.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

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
});
