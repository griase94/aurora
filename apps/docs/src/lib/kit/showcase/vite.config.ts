// Atlas: the Aurora showcase. A standalone Vite + Svelte 5 app that
// renders the real kit components against the real tokens. It never ships in
// the app bundle: src/app.css fences `./lib/kit/**` and `*.showcase.svelte`,
// and the output lands in storybook-static/showcase/ (gitignored).
//
//   pnpm kit:showcase:dev      dev server (PORT, default 6110)
//   pnpm kit:showcase:build    multi-file static build (beside the Handbuch)
//   pnpm kit:showcase:single   one self-contained index.html (artifact)
//
// Everything the kit measures (status, callers, history, token lines, the
// agent index) is kit:gen's output: run `pnpm kit:gen` first (the scripts do).
//
// This file is this repository's values: its layout and the env switches.
// The config itself is atlas-config.ts (`createAtlasConfig`). The manifest
// pass (plugins/kit-manifest.ts) loads this file again with
// SHOWCASE_MANIFEST_PASS=1.
import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createAtlasConfig, type AtlasOptions } from "./atlas-config";
import { BRAND_DIR } from "./plugins/brand-css";
import { EXAMPLE_APP_CSS } from "./plugins/kit-inventory";
import { COMPONENT_ROOTS, FACTS_DIR } from "./plugins/showcase-index";
import { auroraPackages } from "./install";
import { npmPublishFromEnv } from "../../../../../../scripts/lib/install-channel.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "../../../../../..");
const SINGLE = process.env["SHOWCASE_SINGLEFILE"] === "1";
/**
 * The public build (KIT_PUBLIC=1, `pnpm site:atlas`): what the world sees.
 * Maintainer content (provenance, history, callers, review findings, the
 * internal status ladder, chapters not built yet) stays in the internal
 * build only.
 */
const PUBLIC = process.env["KIT_PUBLIC"] === "1";

/**
 * Aurora's packages as the quick start names them: read
 * from their package.json at build time, so a scope rename is a one-line
 * change there and never a string in the Atlas (install.ts).
 */
function readPackage(dir: string) {
  return JSON.parse(readFileSync(join(REPO, dir, "package.json"), "utf8"));
}

/** The docs app this site belongs to (app#663): its kit site and its build output. */
const DOCS = join(REPO, "apps/docs");
const KIT = join(DOCS, "src/lib/kit");
/** Aurora's components and their specimens (app#659). */
const KIT_LIB = join(REPO, "packages/svelte/src/lib");

/** This repository's options (exported for the tests that vary one of them). */
export const atlasOptions: AtlasOptions = {
  root: HERE,
  repo: REPO,
  // Aurora's own components only, in its workspace package. An
  // application's specimens are its own (its workshop shows them).
  specimens: [join(KIT_LIB, "components/**/*.showcase.svelte")],
  componentRoots: COMPONENT_ROOTS.map((r) => join(REPO, r)),
  // It scans Aurora's package and this site only: no application file is an
  // Atlas specimen, and no application's stylesheet is read.
  tailwindSources: [
    join(KIT_LIB, "components/**/*.{svelte,ts}"),
    join(KIT, "showcase/**/*.{svelte,ts}"),
    // The docs-local stand-ins the hero, tour and patterns render.
    join(KIT, "stand-ins/**/*.{svelte,ts}"),
    join(KIT, "fixtures/**/*.ts"),
    // The anatomy tag the Handbuch and this site share.
    join(KIT, "handbuch/pin.ts"),
    // The screen templates the Templates pages render from the package.
    join(REPO, "packages/svelte/templates/**/*.{svelte,ts}"),
  ],
  brandsDir: join(REPO, BRAND_DIR),
  exampleAppCss: join(REPO, EXAMPLE_APP_CSS),
  // The workspace paths the site reads: the docs app, Aurora's packages and
  // the installed dependencies (hoisted to the workspace root).
  fsAllow: [DOCS, join(REPO, "packages"), join(REPO, "node_modules")],
  /**
   * Where the Handbook lives. Deployed, the showcase sits in
   * storybook-static/showcase/ beside the Handbook's index, so "../" is right.
   * The single-file artifact has no Handbook beside it: links are hidden rather
   * than dead, unless SHOWCASE_HANDBOOK_BASE names a real address.
   */
  handbook: process.env["SHOWCASE_HANDBOOK_BASE"] ?? (SINGLE ? "" : "../"),
  public: PUBLIC,
  single: SINGLE,
  // SHOWCASE_OUT (relative to apps/docs) puts the site somewhere else: the
  // deployed Aurora Atlas is the site root with the Handbook beside it
  // (`pnpm site:atlas`).
  outDir: join(
    DOCS,
    process.env["SHOWCASE_OUT"] ??
      (SINGLE
        ? "storybook-static/showcase-single"
        : "storybook-static/showcase"),
  ),
  // A module from outside Aurora's tree fails the build.
  treeGuard: true,
  configFile: join(HERE, "vite.config.ts"),
  // kit:gen's output; the scripts run kit:gen first, and a missing file
  // fails loudly here ("run `pnpm kit:gen` first").
  factsDir: join(REPO, FACTS_DIR),
  facts: "required",
  manifestPass: process.env["SHOWCASE_MANIFEST_PASS"] === "1",
  packages: auroraPackages(
    readPackage("packages/svelte"),
    readPackage("packages/tokens"),
    npmPublishFromEnv(),
  ),
};

export default defineConfig(createAtlasConfig(atlasOptions));
