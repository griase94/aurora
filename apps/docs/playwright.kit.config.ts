import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ensureSlot } from "../../tests/_helpers/slot-guard.js";
import { timingsReporter } from "../../tests/_helpers/timings-reporter.js";
import { TRACE_HINT_REPORTER } from "../../tests/_helpers/trace-hint-reporter.js";

/**
 * Playwright config for the Kit-Handbuch specs (apps/docs/tests/kit/**).
 *
 * A SECOND config, deliberately, and not a project inside playwright.config.ts:
 * that one's globalSetup DROPS AND RECREATES the app's test database before the run
 * and its webServer boots the app. The kit specs need neither — they read a
 * static directory — and inheriting a database reset would make running them
 * destructive to whatever else is using that database.
 *
 * PORT. Never a hard-coded default a second worktree would collide on:
 * KIT_PORT wins, then the lane's own PORT, then 6007 for CI, where nothing
 * else is listening. Freeing the port is NOT done here — Playwright checks the
 * webServer port BEFORE globalSetup runs (measured), so a globalSetup that
 * frees it never gets the chance. apps/docs/tests/kit/run-kit-tests.sh is the runner
 * that frees it, and the CI job calls that script
 * rather than `playwright test` (the port-freeing step belongs in the runner, not in an instruction to a human).
 *
 * reuseExistingServer stays FALSE for the same reason it bit the e2e suite: a
 * still-running server from another worktree would serve ITS storybook-static,
 * and every assertion here would be about someone else's build.
 */

// Machine-wide CPU budget (scripts/slot.mjs): up to 4 units, one per worker.
const grant = ensureSlot("kit");

// Results stay where they were before the config moved into the docs app
// (app#663): under the repository's test-results/, which the runner's shard
// lists, the CI artifact steps and the cache hand-off read.
const RESULTS = resolve(
  fileURLToPath(new URL(".", import.meta.url)),
  "../../test-results",
  "kit",
);

const PORT = Number(process.env["KIT_PORT"] ?? process.env["PORT"] ?? 6007);
// The build under test, made absolute once and handed to the workers and the
// static server: the runner starts Playwright from the repository root, the
// static server runs in this folder, and a spec reads index.json from its
// own cwd (app#663). A relative KIT_STATIC_DIR is read from where Playwright
// was started; without one it is this app's storybook-static.
const STATIC_DIR = resolve(
  process.env["KIT_STATIC_DIR"] ??
    fileURLToPath(new URL("./storybook-static", import.meta.url)),
);
process.env["KIT_STATIC_DIR"] = STATIC_DIR;

export default defineConfig({
  testDir: "./tests/kit",
  // Everything this run writes lands under test-results/, which is already
  // git-, eslint- and prettier-ignored. That is why there is no html reporter
  // here: its default folder would be a new top-level directory, and adding it
  // to .gitignore / .prettierignore / eslint.config.js means editing three
  // files this lane does not own.
  outputDir: RESULTS,
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  // No retries. Both specs measure something deterministic — a contrast ratio
  // and whether a file exists — so a green-on-retry here would be hiding a real
  // difference, not smoothing over a flake.
  retries: 0,
  // Locally the worker count is the grant, never a fixed 4 that ten lanes
  // multiply into forty Chromiums.
  workers: process.env["CI"] ? 2 : grant.units,
  // The timings reporter only when PW_TIMINGS_FILE is set: the CI shards
  // record what each test took for the next run's deal (app#741).
  reporter: process.env["CI"]
    ? [["github"], ["list"], ...timingsReporter()]
    : [
        ["list"],
        ["json", { outputFile: `${RESULTS}/report.json` }],
        [TRACE_HINT_REPORTER],
        ...timingsReporter(),
      ],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    // Emulated for every kit test, not per file: it is a property of how this
    // suite measures, not of one spec. (It is only half the determinism story —
    // axe-stories.spec.ts also freezes transitions, because the button base
    // chain animates `opacity` outside `motion-safe:`.)
    // Under `contextOptions`: Playwright has no top-level `reducedMotion`
    // option, so the key sat here ignored and every kit test ran with motion
    // on (app#779). apps/docs/tests/kit/reduced-motion.spec.ts holds it to the emulation.
    contextOptions: { reducedMotion: "reduce" },
    // Tracing a passing test is pure cost: +28 to +58 % CPU on a synthetic
    // page, and 6-13 GB of test-results per lane, all thrown away. Locally it
    // is off (a failure prints the `--trace on` rerun command); CI keeps a
    // trace of each failure, without the screencast frames that make up most
    // of its size and CPU. The failure screenshot stays everywhere.
    trace: process.env["CI"]
      ? { mode: "retain-on-failure", screenshots: false }
      : "off",
    screenshot: "only-on-failure",
  },
  // Two projects. `chromium` is the desktop suite as it always was.
  // `chromium-390` is a phone-width touch device: axe over every story again
  // (with its own shrink-only list, apps/docs/tests/kit/axe-390-known.json), axe over
  // every docs page outside its stories (docs-axe, both projects), every docs
  // page's scrollWidth, and the 44x44 target-size check. docs-pages runs in
  // both: with the default mechanics it carries the docs-axe, docs-390 and links
  // passes on shared page loads (apps/docs/tests/kit/_helpers/mechanics.ts).
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: [/docs-390\.spec\.ts/, /target-size\.spec\.ts/],
    },
    {
      name: "chromium-390",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        deviceScaleFactor: 2,
      },
      testMatch: [
        /axe-stories\.spec\.ts/,
        /docs-axe\.spec\.ts/,
        /docs-390\.spec\.ts/,
        /docs-pages\.spec\.ts/,
        /target-size\.spec\.ts/,
        /geometry-lint\.spec\.ts/,
      ],
    },
  ],
  webServer: {
    command: `node "${fileURLToPath(new URL("./tests/kit/_helpers/static-server.mjs", import.meta.url))}" "${STATIC_DIR}" ${PORT}`,
    port: PORT,
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
