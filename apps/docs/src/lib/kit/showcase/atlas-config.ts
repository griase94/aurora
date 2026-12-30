// The Atlas's Vite config as a factory: every path and switch comes in as an
// option, so the same code can build the Atlas over another tree. This
// repository's values (its layout and the env switches) are set in
// vite.config.ts beside this file.
import type { Plugin, UserConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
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
import { atlasSpecimens } from "./plugins/atlas-specimens";
import { atlasFacts } from "./plugins/atlas-facts";
import { bootHtml } from "./plugins/boot-html";
import { kitTreeGuard } from "../../../../scripts/kit-tree";
import type { AuroraPackages } from "./install";

/** Every path is absolute; globs are absolute globs. */
export interface AtlasOptions {
  /** The Atlas app's folder: Vite's root (index.html, frame.html). */
  root: string;
  /** The workspace root, for the helpers that read its layout (kit:gen output, aliases, fonts, mocks). */
  repo: string;
  /** The specimen files the registries load. */
  specimens: string[];
  /** The folders whose components the Atlas lists (inside `repo`). */
  componentRoots: string[];
  /** What Tailwind scans for class names. */
  tailwindSources: string[];
  /** The brand files' folder (inside `repo`). */
  brandsDir: string;
  /** The reference app stylesheet whose imports the install page shows. */
  exampleAppCss: string;
  /** The folders the dev server may serve. */
  fsAllow: string[];
  /** The Handbook's base URL; "" when no Handbook sits beside the build. */
  handbook: string;
  /** The public build: no maintainer content. */
  public: boolean;
  /** One self-contained index.html. */
  single: boolean;
  outDir: string;
  /** Fail the build on a module from outside the kit's tree. */
  treeGuard: boolean;
  /** The config file the manifest pass loads again (in SSR, with `manifestPass`). */
  configFile: string;
  /** This config is the manifest pass's second server. */
  manifestPass: boolean;
  /** Aurora's packages as the quick start names them (`__SC_PACKAGES__`). */
  packages: AuroraPackages;
  /** kit:gen's output folder: status, contrast, tokens, history, components, icons. */
  factsDir: string;
  /**
   * "required": a missing file fails ("run `pnpm kit:gen` first"), as in this
   * repository. "optional": a missing file is no facts, and an entry renders
   * without them (a tree that has no kit:gen run).
   */
  facts: "required" | "optional";
}

/**
 * Single file: the app's own Inter cut (packages/svelte/src/lib/styles/fonts.css, the subset
 * with the character variants), but only its latin and latin-ext faces, so the
 * artifact does not carry Cyrillic, Greek and Vietnamese it never shows. The
 * faces are read from fonts.css, never retyped.
 */
function singleFileCss(repo: string, appCss: string): string {
  const kitLib = join(repo, "packages/svelte/src/lib");
  const fonts = join(kitLib, "styles/fonts.css");
  const latin = readFileSync(fonts, "utf8")
    .match(/@font-face\s*\{[^}]*\}/g)!
    .filter((f) => /inter-latin(-ext)?\.woff2/.test(f))
    .map((f) =>
      f.replace(/url\("\.\/fonts\//g, `url("${join(kitLib, "styles/fonts")}/`),
    );
  if (latin.length !== 2)
    throw new Error("fonts.css: expected the latin and latin-ext Inter faces");
  const subset = join(repo, "node_modules/.cache/atlas/fonts-latin.css");
  writeFileSync(subset, latin.join("\n\n") + "\n");
  // The sandbox imports the package's fonts stylesheet by its absolute path.
  const css = readFileSync(appCss, "utf8").replace(
    `@import "${kitFontsCss(repo)}";`,
    `@import "${subset}";`,
  );
  if (!css.includes(subset))
    throw new Error("app.css no longer imports the kit's fonts.css");
  const out = join(repo, "node_modules/.cache/atlas/app-single.css");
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
 * `{#if INTERNAL}` alone only hides the markup). apps/docs/scripts/check-atlas-public.mjs
 * proves it on the built files.
 */
function publicStubs(root: string, isPublic: boolean): Plugin {
  const here = (p: string) => join(root, p);
  const SWAPS: Record<string, string> = {
    [here("maintainer.ts")]: here("maintainer-public.ts"),
    [here("findings.ts")]: here("findings-public.ts"),
  };
  return {
    name: "atlas:public-stubs",
    enforce: "pre",
    apply: () => isPublic,
    resolveId(source, importer) {
      if (!importer || !/(^|\/)(maintainer|findings)(\.ts)?$/.test(source))
        return null;
      const target = join(dirname(importer.split("?")[0]!), source);
      return SWAPS[target.endsWith(".ts") ? target : target + ".ts"] ?? null;
    },
  };
}

export function createAtlasConfig(o: AtlasOptions): UserConfig {
  const here = (p: string) => join(o.root, p);
  const factsRequired = o.facts === "required";
  const componentRoots = o.componentRoots.map((r) => relative(o.repo, r));
  // The site's CSS through the kit sandbox: the kit's CSS entry as an app
  // imports it, the scan explicit (apps/docs/src/lib/kit/sandbox/app-css.ts).
  const appCss = writeKitCss(
    join(o.repo, "node_modules/.cache/atlas/app.css"),
    { repo: o.repo, label: "atlas", sources: o.tailwindSources },
  );
  const brandCss = deriveBrandCss(o.repo, o.brandsDir);
  return {
    root: o.root,
    base: "./",
    // The Atlas reads no environment variable of its own. Vite's default prefix
    // `VITE_` would let the build host's in (.storybook/main.ts says how).
    envPrefix: "ATLAS_CLIENT_",
    logLevel: o.manifestPass ? "error" : "info",
    define: {
      __SC_SINGLE__: JSON.stringify(o.single),
      __SC_HANDBOOK__: JSON.stringify(o.handbook),
      __SC_PUBLIC__: JSON.stringify(o.public),
      __SC_PACKAGES__: JSON.stringify(o.packages),
    },
    plugins: [
      // A module from outside Aurora's tree fails the build.
      ...(o.treeGuard ? [kitTreeGuard(o.repo)] : []),
      publicStubs(o.root, o.public),
      bootHtml(),
      tailwindcss(),
      // The docs app's Svelte config: the same runes rule as an application
      // (runes everywhere but node_modules), so every kit component compiles as
      // it does in production.
      svelte({ configFile: join(o.repo, "apps/docs/svelte.config.js") }),
      kitInventory({
        repo: o.repo,
        componentRoots,
        exampleAppCss: o.exampleAppCss,
        public: o.public,
        factsDir: o.factsDir,
      }),
      kitIcons({ repo: o.repo, factsDir: o.factsDir }),
      showcaseBrands({ repo: o.repo, brandsDir: o.brandsDir }),
      showcaseIndex({
        repo: o.repo,
        public: o.public,
        componentRoots,
        facts: { dir: o.factsDir, required: factsRequired },
      }),
      atlasSpecimens({ root: o.root, specimens: o.specimens }),
      atlasFacts({
        root: o.root,
        factsDir: o.factsDir,
        required: factsRequired,
      }),
      ...(o.manifestPass
        ? []
        : [
            kitManifest({
              repo: o.repo,
              configFile: o.configFile,
              handbook: o.handbook,
              public: o.public,
            }),
          ]),
      ...(o.single
        ? [viteSingleFile({ removeViteModuleLoader: true })]
        : [preloadInter()]),
    ],
    resolve: {
      alias: [
        {
          find: /^atlas:app-css$/,
          replacement: o.single ? singleFileCss(o.repo, appCss) : appCss,
        },
        { find: /^atlas:brands$/, replacement: brandCss },
        // `@aurora/svelte/<family>` needs no alias: the workspace packages
        // resolve through their `exports` (app#659), as in the app.
        ...APP_MOCKS.map((m) => ({
          find: new RegExp(`^\\$app/${m}$`),
          replacement: appMock(o.repo, m),
        })),
        // Specimens import the Atlas contract and demo helpers as `$atlas/*`.
        ...atlasAliases(o.repo),
        // $env/* is deliberately NOT mocked: a kit component reading env must
        // fail this build instead of quietly getting a stand-in value.
      ],
      dedupe: AURORA_DEDUPE,
    },
    server: { fs: { allow: o.fsAllow } },
    optimizeDeps: { entries: [here("index.html"), ...o.specimens] },
    build: {
      outDir: o.outDir,
      emptyOutDir: true,
      target: "es2022",
      reportCompressedSize: false,
      chunkSizeWarningLimit: 2000,
      // As the docs app's build (apps/docs/vite.config.ts): a specimen that imports an
      // `@aurora/svelte/<family>` entry carries only what it uses (app#646).
      rolldownOptions: {
        treeshake: { moduleSideEffects: auroraSideEffectRules(o.repo) },
        // A stage frame boots frame.html: its own entry with no shell, so a
        // viewport frame does not download and run the whole Atlas app. The
        // single file has one document, so it keeps one input.
        ...(o.single
          ? {}
          : {
              input: { index: here("index.html"), frame: here("frame.html") },
            }),
      },
      ...(o.single
        ? { assetsInlineLimit: Number.MAX_SAFE_INTEGER, cssCodeSplit: false }
        : {}),
    },
  };
}
