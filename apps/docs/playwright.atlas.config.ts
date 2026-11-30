import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ensureSlot } from "../../tests/_helpers/slot-guard.js";
import { timingsReporter } from "../../tests/_helpers/timings-reporter.js";
import { TRACE_HINT_REPORTER } from "../../tests/_helpers/trace-hint-reporter.js";

/**
 * Playwright config for the Atlas sweep (apps/docs/tests/atlas/**): the
 * built showcase (storybook-static/showcase/, `pnpm kit:showcase:build`)
 * served static, every route at the widths that break things, both themes.
 * Its own config for the same reasons as apps/docs/playwright.kit.config.ts: no
 * database, no app server, a static directory only.
 *
 * PORT: ATLAS_PORT, then the lane's PORT, then 6008 for CI.
 * reuseExistingServer stays false: another worktree's server would serve its
 * own build.
 */
// Machine-wide CPU budget (scripts/slot.mjs): up to 2 units, one per worker.
const grant = ensureSlot("atlas");

// Results stay where they were before the config moved into the docs app
// (app#663): under the repository's test-results/, which the runner's shard
// lists, the CI artifact steps and the cache hand-off read.
const RESULTS = resolve(
  fileURLToPath(new URL(".", import.meta.url)),
  "../../test-results",
  "atlas",
);

const PORT = Number(process.env["ATLAS_PORT"] ?? process.env["PORT"] ?? 6008);
// Absolute, like the kit config's: the static server runs in this folder,
// wherever Playwright was started (app#663).
const STATIC_DIR = resolve(
  process.env["ATLAS_STATIC_DIR"] ??
    fileURLToPath(new URL("./storybook-static/showcase", import.meta.url)),
);
process.env["ATLAS_STATIC_DIR"] = STATIC_DIR;

export default defineConfig({
  testDir: "./tests/atlas",
  outputDir: RESULTS,
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  retries: 0,
  workers: process.env["CI"] ? 2 : grant.units,
  // The timings reporter as in apps/docs/playwright.kit.config.ts (app#741).
  reporter: process.env["CI"]
    ? [["github"], ["list"], ...timingsReporter()]
    : [["list"], [TRACE_HINT_REPORTER], ...timingsReporter()],
  // The slowest passing test, measured 24.11.2026: 35 s locally (two
  // workers, "Freigeben sits in the first viewport"), 48 s on the CI runner
  // (the Nightly of that day, the chrome's axe pass at 1440). 120 s keeps 2.5
  // times the runner's slowest; a test that waits for what never comes now
  // fails in two minutes instead of five.
  timeout: 120_000,
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    // As in apps/docs/playwright.kit.config.ts: no trace of a passing test; locally
    // none at all (a failure prints the `--trace on` rerun command).
    trace: process.env["CI"]
      ? { mode: "retain-on-failure", screenshots: false }
      : "off",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `node "${fileURLToPath(new URL("./tests/kit/_helpers/static-server.mjs", import.meta.url))}" "${STATIC_DIR}" ${PORT}`,
    port: PORT,
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
