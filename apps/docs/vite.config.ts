/**
 * The Vite config of Aurora's docs app (app#663): the Kit-Handbuch's Storybook
 * (@storybook/svelte-vite reads this file, from the folder above
 * .storybook/) and nothing SvelteKit. The Atlas build has its own
 * config (src/lib/kit/showcase/vite.config.ts).
 *
 * - No `$app/*` and no `$env/*`: a Handbuch page that reaches either is a
 *   build error, which is the point. Aurora's components read the URL
 *   through the AuroraContext router (app#648), and the Handbuch provides one
 *   (src/lib/kit/fixtures/router.svelte.ts).
 * - No `$lib`: the docs app renders Aurora and its own files only, so it
 *   builds from a tree with no application in it (the Aurora repository).
 *   `tests/unit/docs-app-reach.test.ts` fails on any import that leaves
 *   apps/docs, packages/ and node_modules. Where a page needs an
 *   application part around the kit (a page header, a ledger row), it uses a
 *   docs-local stand-in (src/lib/kit/stand-ins). The Handbuch's own files
 *   reach each other by relative path or `$kit`.
 * - `resolve.dedupe` and the tree-shaking rules are the app's (AURORA_DEDUPE,
 *   auroraSideEffectRules), so a story compiles the kit the way the app does.
 */
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import {
  AURORA_DEDUPE,
  auroraSideEffectRules,
} from "../../scripts/aurora-entries.mjs";
import { kitTreeGuard } from "./scripts/kit-tree";
import { atlasAliases } from "./src/lib/kit/sandbox/app-css";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "../..");

export default defineConfig({
  // kitTreeGuard: a module from outside Aurora's tree fails the build.
  plugins: [kitTreeGuard(REPO), tailwindcss(), svelte()],
  resolve: {
    alias: [
      // `$atlas/contract` and `$atlas/demo/*`, as a specimen imports them.
      ...atlasAliases(REPO),
      // The docs app's own parts, for the stories and pages that live beside
      // the components in packages/ (a 7-level `../` otherwise).
      // `$kit/handbuch/Stage.svelte` is a Svelte specimen part,
      // `$kit/kit-parameters` the page contract;
      // `$kit-blocks` is the React doc blocks of a page.
      {
        find: /^\$kit-blocks$/,
        replacement: join(HERE, ".storybook/blocks/index.ts"),
      },
      {
        find: /^\$kit(?=\/)/,
        replacement: join(HERE, "src/lib/kit"),
      },
    ],
    dedupe: AURORA_DEDUPE,
  },
  // The workspace paths the Handbook reads: this app, Aurora's packages and
  // the installed dependencies (hoisted to the workspace root).
  server: {
    fs: {
      allow: [HERE, join(REPO, "packages"), join(REPO, "node_modules")],
    },
  },
  build: {
    rolldownOptions: {
      treeshake: { moduleSideEffects: auroraSideEffectRules() },
    },
  },
});
