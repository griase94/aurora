import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";
import { ensureSlot } from "./tests/_helpers/slot-guard.js";

/**
 * Playwright config for the SvelteKit consumer lane: tests/sveltekit/ against
 * the copy of examples/sveltekit that scripts/sveltekit-consumer.mjs installed
 * from the packed tarballs on one SvelteKit major and built. SVELTEKIT_CONSUMER
 * names that copy; its adapter-node server runs on SVELTEKIT_PORT (6449 by
 * default, after the three example ports).
 */
const consumer = process.env["SVELTEKIT_CONSUMER"];
if (!consumer)
  throw new Error(
    "SVELTEKIT_CONSUMER is not set: build a consumer with scripts/sveltekit-consumer.mjs first",
  );
const port = Number(process.env["SVELTEKIT_PORT"] ?? 6449);
// Machine-wide CPU budget (scripts/slot.mjs): a small app, like the examples.
const grant = ensureSlot("examples");

export default defineConfig({
  testDir: "./tests/sveltekit",
  outputDir: "test-results/sveltekit",
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  retries: 0,
  workers: process.env["CI"] ? 2 : Math.min(2, grant.units),
  reporter: process.env["CI"] ? [["github"], ["list"]] : [["list"]],
  timeout: 30_000,
  use: {
    ...devices["Desktop Chrome"],
    baseURL: `http://127.0.0.1:${port}/`,
    trace: process.env["CI"]
      ? { mode: "retain-on-failure", screenshots: false }
      : "off",
  },
  webServer: {
    command: "node build",
    cwd: resolve(consumer),
    env: { PORT: String(port), HOST: "127.0.0.1" },
    url: `http://127.0.0.1:${port}/`,
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: "pipe",
  },
});
