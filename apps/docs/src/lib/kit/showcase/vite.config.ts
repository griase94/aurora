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
import { defineConfig, type Plugin } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  APP_MOCKS,
  appMock,
  atlasAliases,
  kitFontsCss,
  writeKitCss,
} from "../sandbox/app-css";
import {
  AURORA_DEDUPE,
  auroraSideEffectRules,
} from "../../../../../../scripts/aurora-entries.mjs";
import { kitInventory } from "./plugins/kit-inventory";
import { kitManifest } from "./plugins/kit-manifest";
import { kitIcons } from "./plugins/kit-icons";
import { deriveBrandCss, showcaseBrands } from "./plugins/brand-css";
import { showcaseIndex } from "./plugins/showcase-index";
import { bootHtml } from "./plugins/boot-html";
import { kitTreeGuard } from "../../../../scripts/kit-tree";
import { auroraPackages } from "./install";
import { npmPublishFromEnv } from "../../../../../../scripts/lib/install-channel.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "../../../../../..");
const here = (p: string) => join(HERE, p);
const SINGLE = process.env["SHOWCASE_SINGLEFILE"] === "1";
const MANIFEST_PASS = process.env["SHOWCASE_MANIFEST_PASS"] === "1";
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
/**
 * Where the Handbook lives. Deployed, the showcase sits in
 * storybook-static/showcase/ beside the Handbook's index, so "../" is right.
 * The single-file artifact has no Handbook beside it: links are hidden rather
 * than dead, unless SHOWCASE_HANDBOOK_BASE names a real address.
 */
const HANDBOOK = process.env["SHOWCASE_HANDBOOK_BASE"] ?? (SINGLE ? "" : "../");

// The site's CSS through the kit sandbox: the kit's CSS entry as an app
// imports it, the scan explicit (apps/docs/src/lib/kit/sandbox/app-css.ts).
// It scans Aurora's package and this site only: no application file is an
// Atlas specimen, and no application's stylesheet is read.
/** The docs app this site belongs to (app#663): its kit site and its build output. */
const DOCS = join(REPO, "apps/docs");
const KIT = join(DOCS, "src/lib/kit");
/** Aurora's components and their specimens (app#659). */
const KIT_LIB = join(REPO, "packages/svelte/src/lib");
const APP_CSS = writeKitCss(join(REPO, "node_modules/.cache/atlas/app.css"), {
  repo: REPO,
  label: "atlas",
  sources: [
    join(KIT_LIB, "components/**/*.{svelte,ts}"),
    join(KIT, "showcase/**/*.{svelte,ts}"),
    // The docs-local stand-ins the hero, tour and patterns render.
    join(KIT, "stand-ins/**/*.{svelte,ts}"),
    join(KIT, "fixtures/**/*.ts"),
    // The anatomy tag the Handbuch and this site share.
    join(KIT, "handbuch/pin.ts"),
  ],
});
const BRAND_CSS = deriveBrandCss(REPO);

/**
 * Single file: the app's own Inter cut (packages/svelte/src/lib/styles/fonts.css, the subset
 * with the character variants), but only its latin and latin-ext faces, so the
 * artifact does not carry Cyrillic, Greek and Vietnamese it never shows. The
 * faces are read from fonts.css, never retyped.
 */
function singleFileCss(appCss: string): string {
  const fonts = join(KIT_LIB, "styles/fonts.css");
  const latin = readFileSync(fonts, "utf8")
    .match(/@font-face\s*\{[^}]*\}/g)!
    .filter((f) => /inter-latin(-ext)?\.woff2/.test(f))
    .map((f) =>
      f.replace(/url\("\.\/fonts\//g, `url("${join(KIT_LIB, "styles/fonts")}/`),
    );
  if (latin.length !== 2)
    throw new Error("fonts.css: expected the latin and latin-ext Inter faces");
  const subset = join(REPO, "node_modules/.cache/atlas/fonts-latin.css");
  writeFileSync(subset, latin.join("\n\n") + "\n");
  // The sandbox imports the package's fonts stylesheet by its absolute path.
  const css = readFileSync(appCss, "utf8").replace(
    `@import "${kitFontsCss(REPO)}";`,
    `@import "${subset}";`,
  );
  if (!css.includes(subset))
    throw new Error("app.css no longer imports the kit's fonts.css");
  const out = join(REPO, "node_modules/.cache/atlas/app-single.css");
  writeFileSync(out, css);
  return out;
}

/**
 * Multi-file build: preload the latin Inter face from the HTML head. Without
 * it the browser finds the font only once the CSS has parsed, paints the
 * metric-matched fallback first, and the swap ~180 ms later rewraps a line
 * of the hero and the page headers (CLS 0.11 to 0.19 on a cold visit, the
 * sweep's limit is 0.02). The single file inlines the face, so it needs none.
 */
function preloadInter(): Plugin {
  return {
    name: "atlas:preload-inter",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(_html, ctx) {
        const face = Object.keys(ctx.bundle ?? {}).find((f) =>
          /(^|\/)inter-latin-[\w-]{8}\.woff2$/.test(f),
        );
        if (!face)
          throw new Error("preload-inter: no inter-latin face in the bundle");
        return [
          {
            tag: "link",
            attrs: {
              rel: "preload",
              as: "font",
              type: "font/woff2",
              crossorigin: "",
              href: "./" + face,
            },
            injectTo: "head-prepend",
          },
        ];
      },
    },
  };
}

/**
 * The public build ships no maintainer data: the git
 * history, the callers and the review findings are swapped for empty
 * stand-ins at resolve time, so their JSON never enters the bundle (a
 * `{#if INTERNAL}` alone only hides the markup). scripts/check-atlas-public.ts
 * proves it on the built files.
 */
function publicStubs(): Plugin {
  const SWAPS: Record<string, string> = {
    [here("maintainer.ts")]: here("maintainer-public.ts"),
    [here("findings.ts")]: here("findings-public.ts"),
  };
  return {
    name: "atlas:public-stubs",
    enforce: "pre",
    apply: () => PUBLIC,
    resolveId(source, importer) {
      if (!importer || !/(^|\/)(maintainer|findings)(\.ts)?$/.test(source))
        return null;
      const target = join(dirname(importer.split("?")[0]!), source);
      return SWAPS[target.endsWith(".ts") ? target : target + ".ts"] ?? null;
    },
  };
}

export default defineConfig({
  root: HERE,
  base: "./",
  logLevel: MANIFEST_PASS ? "error" : "info",
  define: {
    __SC_SINGLE__: JSON.stringify(SINGLE),
    __SC_HANDBOOK__: JSON.stringify(HANDBOOK),
    __SC_PUBLIC__: JSON.stringify(PUBLIC),
    __SC_PACKAGES__: JSON.stringify(
      auroraPackages(
        readPackage("packages/svelte"),
        readPackage("packages/tokens"),
        npmPublishFromEnv(),
      ),
    ),
  },
  plugins: [
    // A module from outside Aurora's tree fails the build.
    kitTreeGuard(REPO),
    publicStubs(),
    bootHtml(),
    tailwindcss(),
    // The docs app's Svelte config: the same runes rule as an application
    // (runes everywhere but node_modules), so every kit component compiles as
    // it does in production.
    svelte({ configFile: join(DOCS, "svelte.config.js") }),
    kitInventory({ repo: REPO }),
    kitIcons({ repo: REPO }),
    showcaseBrands({ repo: REPO }),
    showcaseIndex({ repo: REPO, public: PUBLIC }),
    ...(MANIFEST_PASS
      ? []
      : [
          kitManifest({
            repo: REPO,
            configFile: here("vite.config.ts"),
            handbook: HANDBOOK,
            public: PUBLIC,
          }),
        ]),
    ...(SINGLE
      ? [viteSingleFile({ removeViteModuleLoader: true })]
      : [preloadInter()]),
  ],
  resolve: {
    alias: [
      {
        find: /^atlas:app-css$/,
        replacement: SINGLE ? singleFileCss(APP_CSS) : APP_CSS,
      },
      { find: /^atlas:brands$/, replacement: BRAND_CSS },
      // `@aurora/svelte/<family>` needs no alias: the workspace packages
      // resolve through their `exports` (app#659), as in the app.
      ...APP_MOCKS.map((m) => ({
        find: new RegExp(`^\\$app/${m}$`),
        replacement: appMock(REPO, m),
      })),
      // Specimens import the Atlas contract and demo helpers as `$atlas/*`.
      ...atlasAliases(REPO),
      // $env/* is deliberately NOT mocked: a kit component reading env must
      // fail this build instead of quietly getting a stand-in value.
    ],
    dedupe: AURORA_DEDUPE,
  },
  // The workspace paths the site reads: the docs app, Aurora's packages and
  // the installed dependencies (hoisted to the workspace root).
  server: {
    fs: {
      allow: [DOCS, join(REPO, "packages"), join(REPO, "node_modules")],
    },
  },
  optimizeDeps: {
    entries: [
      here("index.html"),
      join(KIT_LIB, "components/**/*.showcase.svelte"),
    ],
  },
  build: {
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
    emptyOutDir: true,
    target: "es2022",
    reportCompressedSize: false,
    chunkSizeWarningLimit: 2000,
    // As the app build (vite.config.ts): a specimen that imports an
    // `@aurora/svelte/<family>` entry carries only what it uses (app#646).
    rolldownOptions: {
      treeshake: { moduleSideEffects: auroraSideEffectRules(REPO) },
      // A stage frame boots frame.html: its own entry with no shell, so a
      // viewport frame does not download and run the whole Atlas app. The
      // single file has one document, so it keeps one input.
      ...(SINGLE
        ? {}
        : { input: { index: here("index.html"), frame: here("frame.html") } }),
    },
    ...(SINGLE
      ? { assetsInlineLimit: Number.MAX_SAFE_INTEGER, cssCodeSplit: false }
      : {}),
  },
});
