// Aurora's unit lane: the packages, the docs app, the moved kit tests and the
// workspace scripts' own tests. Nothing here knows an application.
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { availableParallelism } from "node:os";
import { defineConfig } from "vitest/config";
import { AURORA_DEDUPE } from "./scripts/aurora-entries.mjs";
import { ensureSlot, vitestMaxWorkers } from "./tests/_helpers/slot-guard.js";
import {
  APP_MOCKS,
  appMock,
  atlasAliases,
} from "./apps/docs/src/lib/kit/sandbox/app-css.js";

const grant = ensureSlot("vitest-fast");
const half = Math.max(1, Math.floor((availableParallelism() - 1) / 2));
// On a shared machine at most half the cores. A GitHub Actions runner is the
// job's own: every core but one, or VITEST_MAX_WORKERS. A plain `CI=1` on a
// shared machine keeps the cap.
const maxWorkers =
  process.env["GITHUB_ACTIONS"] === "true"
    ? (vitestMaxWorkers(grant) ?? Math.max(1, availableParallelism() - 1))
    : Math.min(vitestMaxWorkers(grant) ?? half, half);

export default defineConfig({
  plugins: [
    svelte({
      compilerOptions: {
        runes: ({ filename }: { filename: string }) =>
          filename.split(/[/\\]/).includes("node_modules") ? undefined : true,
      },
    }),
  ],
  resolve: {
    conditions: ["browser"],
    dedupe: AURORA_DEDUPE,
    // `$app/*` resolves to the kit's own stand-ins (the Atlas does the same):
    // a specimen that imports it renders, a test that mocks it still can.
    alias: [
      ...APP_MOCKS.map((m: string) => ({
        find: new RegExp(`^\\$app/${m}$`),
        replacement: appMock(import.meta.dirname, m),
      })),
      // Specimens import the Atlas contract and demo helpers as `$atlas/*`.
      ...atlasAliases(import.meta.dirname),
    ],
  },
  test: {
    // A missing snapshot fails here as it does in CI, instead of writing itself
    // and passing. `-u` on the command line writes it.
    update: "none",
    // Every test file of the workspace, spelled without braces so the
    // scripts' skills guard (scripts/lib/skills.mjs) can read the list.
    // The kit project inherits it; the scripts project has its own.
    include: [
      "packages/*/src/**/*.test.ts",
      "packages/*/src/**/*.test.js",
      "packages/*/src/**/*.spec.ts",
      "packages/*/src/**/*.spec.js",
      "apps/*/src/**/*.test.ts",
      "apps/*/src/**/*.test.js",
      "apps/*/src/**/*.spec.ts",
      "apps/*/src/**/*.spec.js",
      "tests/unit/**/*.test.ts",
      "tests/unit/**/*.test.js",
      "tests/unit/**/*.spec.ts",
      "tests/unit/**/*.spec.js",
      "scripts/**/*.test.ts",
    ],
    pool: "forks",
    maxWorkers,
    projects: [
      {
        // the kit: Svelte components in a DOM, the kit's own setup files
        extends: true,
        test: {
          name: "kit",
          environment: "happy-dom",
          globals: true,
          // the root list, minus the scripts' tests (a project inherits
          // and extends the root's arrays)
          exclude: [
            "**/node_modules/**",
            "**/dist/**",
            "**/build/**",
            "scripts/**",
          ],
          isolate: true,
          sequence: { shuffle: true },
          setupFiles: [
            "./tests/setup/bits-ui-body-scroll-lock-stub.ts",
            "./tests/setup/animation-finished-handled.ts",
          ],
        },
      },
      {
        // the workspace scripts keep their tests beside the script: plain Node
        test: {
          name: "scripts",
          environment: "node",
          include: ["scripts/**/*.test.ts"],
          exclude: ["**/node_modules/**"],
        },
      },
    ],
  },
});
