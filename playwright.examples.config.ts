import { defineConfig, devices } from "@playwright/test";
import { ensureSlot } from "./tests/_helpers/slot-guard.js";
import {
  FIXTURES,
  fixtureUrl,
  type Fixture,
} from "./tests/examples/fixtures.js";

/**
 * Playwright config for Aurora's consumer fixtures (examples/): a
 * minimal SvelteKit app, a plain Vite + Svelte app and the hostile consumer,
 * each installing the packages through the workspace and importing only
 * `@aurora/svelte/css`. tests/examples/ holds them to the package's promise:
 * every component styled with no `@source` of the consumer's own, the
 * cascade-layer contract in place, axe clean.
 *
 * Each fixture is served from its own build (`pnpm examples:build` first):
 * `vite preview` on the lane's ports, EXAMPLES_PORT and the two after it.
 * reuseExistingServer stays false: another worktree's preview would serve
 * its own build.
 *
 * EXAMPLES_ROOT serves the fixtures from another folder: copies installed
 * from the packed tarballs instead of the workspace (`pnpm aurora:pack
 * --keep`), the way the extraction's consumers job runs them.
 */
const ROOT = process.env["EXAMPLES_ROOT"] ?? "examples";
// Machine-wide CPU budget (scripts/slot.mjs): up to 2 units, one per worker.
const grant = ensureSlot("examples");

export default defineConfig({
  testDir: "./tests/examples",
  outputDir: "test-results/examples",
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  retries: 0,
  workers: process.env["CI"] ? 2 : Math.min(2, grant.units),
  reporter: process.env["CI"] ? [["github"], ["list"]] : [["list"]],
  timeout: 60_000,
  use: {
    trace: process.env["CI"]
      ? { mode: "retain-on-failure", screenshots: false }
      : "off",
    screenshot: "only-on-failure",
  },
  // consumers.spec.ts compares the three previews with each other: once,
  // in the hostile project.
  projects: (Object.keys(FIXTURES) as Fixture[]).map((name) => ({
    name,
    testIgnore: name === "hostile" ? [] : ["**/consumers.spec.ts"],
    use: {
      ...devices["Desktop Chrome"],
      baseURL: fixtureUrl(name),
    },
  })),
  webServer: (Object.keys(FIXTURES) as Fixture[]).map((name) => ({
    command: `pnpm --dir ${ROOT}/${name} exec vite preview --strictPort --port ${FIXTURES[name]}`,
    url: fixtureUrl(name),
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: "pipe" as const,
    stderr: "pipe" as const,
  })),
});
