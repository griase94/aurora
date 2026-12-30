import remarkGfm from "remark-gfm";
import remarkCodeBreaks from "./remark-code-breaks";
import remarkCurrentCitations from "./remark-current-citations";
import {
  publicDatasets,
  publicIndexers,
  publicStoryMeta,
  remarkPublicElide,
} from "./public-elide";
import { HANDBOOK_STORIES, publicStories } from "./handbook-stories";
import { splitBarrel } from "../scripts/barrel-split";
import { datasetChunkGuard, datasetOf } from "../scripts/dataset-chunks";
import { esc, HANDBOOK_DESCRIPTION } from "../scripts/site-meta";
import type { StorybookConfig } from "@storybook/svelte-vite";
import type { Indexer } from "storybook/internal/types";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// preview.css imports the Handbuch's Tailwind safelist (apps/docs/scripts/kit-safelist.ts).
// kit:dev and kit:build run kit:gen first, which generates it; a bare
// `storybook dev` may start before anyone ran kit:gen, and a missing @import
// is a hard build error, so an empty stub stands in.
const SAFELIST = fileURLToPath(
  new URL("../src/lib/kit/generated/kit-safelist.css", import.meta.url),
);
if (!existsSync(SAFELIST)) {
  mkdirSync(
    fileURLToPath(new URL("../src/lib/kit/generated", import.meta.url)),
    {
      recursive: true,
    },
  );
  writeFileSync(
    SAFELIST,
    "/* Stub: run pnpm kit:gen for the Handbuch's utilities. */\n",
  );
}

/** The docs app (apps/docs/.storybook → ..): Vite's root for the Handbook. */
const DOCS = fileURLToPath(new URL("..", import.meta.url));

// The agent index (scripts/agent-files.mjs) that `pnpm kit:gen`
// writes into the gitignored generated/public/. Served at the site root, so
// an agent finds /llms.txt where llmstxt.org says to look. Only when it
// exists: a bare `storybook dev` without a prior kit:gen must still start.
const AGENT_INDEX = fileURLToPath(
  new URL("../src/lib/kit/generated/public", import.meta.url),
);

/**
 * The manager's own head: what a crawler, a link preview and a reader on a
 * slow link get from `index.html` before any JavaScript runs.
 *
 *  - The Inter faces (HP-3). The manager used to `import "@fontsource-variable/inter"`,
 *    and the manager bundler inlined all seven subsets into manager-bundle.css
 *    as base64: 293 KB (219 KB brotli) of render-blocking CSS on every cold
 *    load. The chrome is English, so it declares only the latin and latin-ext
 *    faces of the SAME cut the preview uses (packages/svelte/src/lib/styles/fonts.css,
 *    read here and never retyped), served as files from `/fonts/` (staticDirs
 *    below), with the latin face preloaded so it loads beside the CSS.
 *  - A description and the agent index as `rel=alternate`. The
 *    `<title>` is set by the site compose step (scripts/site-compose.ts):
 *    Storybook's template prints `<title>` before this head, and a second
 *    `<title>` would lose.
 */
const FONTS_DIR = fileURLToPath(
  new URL("../../../packages/svelte/src/lib/styles/fonts", import.meta.url),
);
const MANAGER_FONT_FACES = (() => {
  const css = readFileSync(
    fileURLToPath(
      new URL(
        "../../../packages/svelte/src/lib/styles/fonts.css",
        import.meta.url,
      ),
    ),
    "utf8",
  );
  const faces = (css.match(/@font-face\s*\{[^}]*\}/g) ?? []).filter((f) =>
    /inter-latin(-ext)?\.woff2/.test(f),
  );
  if (faces.length !== 2)
    throw new Error("fonts.css: expected the latin and latin-ext Inter faces");
  return faces.join("\n");
})();

/**
 * One output chunk per generated dataset (HP-2).
 *
 * Each `generated/kit-<name>.json` is read by its own module under
 * src/lib/kit/handbuch/data/ through an eager glob, and the bundler merged every
 * eager JSON, and the reading modules with them, into one 402 KB
 * `generated-*.js` that 12 chunks imported: the Welcome page and a Button story
 * paid for changelog, usage, status and the rest. Naming the chunk after the
 * dataset, for the JSON AND the module that reads it (`data/<name>.ts`), makes a
 * page ship the datasets its blocks import and nothing else, and a dataset that
 * builds on another (the chooser reads the titles) imports that one's chunk.
 * `splitBarrel` (scripts/barrel-split.ts) makes the blocks import those
 * modules directly: through the handbuch/generated.ts barrel every importer
 * initialised every dataset.
 * `datasetChunkGuard` (scripts/dataset-chunks.ts) fails the build when a
 * dataset's module sits in any other chunk or a chunk carries two;
 * apps/docs/scripts/check-handbook-budgets.mjs reads the built text and the
 * import graph: the preview entry imports no dataset, the Welcome page pulls no
 * usage or history, no chunk imports every dataset.
 */
const DATASET_CHUNKS = {
  // The default pulls a group's dependencies in with it: the chooser's group
  // swallowed the titles it reads, and one chunk carried two datasets.
  includeDependenciesRecursively: false,
  name: (id: string) => {
    const name = datasetOf(id);
    return name ? `kit-data-${name}` : null;
  },
};

/**
 * The public build (`KIT_PUBLIC=1`, `pnpm site:atlas`): the Workshop's pages
 * stay out of the index, and the preview learns it through
 * `STORYBOOK_KIT_PUBLIC`, so maintainer chapters (usage, provenance, review
 * findings) and maintainer filters render only in the internal build
 * (`src/lib/kit/handbuch/build.ts`).
 */
const KIT_PUBLIC = process.env["KIT_PUBLIC"] === "1";

const config: StorybookConfig = {
  // One rule: a story lives beside the thing it documents. The kit site's
  // own pages (Start, Foundations, Patterns, Workshop) live in this app
  // under src/lib/kit; component stories live in the component's folder, so
  // a component and its page move and delete together: Aurora's in
  // packages/svelte (app#659). The product's stories stay with the product in
  // the app's src/lib and its own Storybook (`pnpm workshop`, app#663).
  // The public build leaves the maintainer's Workshop out (handbook-stories.ts).
  stories: KIT_PUBLIC ? publicStories() : HANDBOOK_STORIES,
  env: (config) => ({
    ...config,
    STORYBOOK_KIT_PUBLIC: KIT_PUBLIC ? "1" : "0",
  }),
  // Readers see the public status words in the Tag filters menu and in
  // handbook/index.json, never the coverage rungs or tooling tags.
  ...(KIT_PUBLIC
    ? {
        experimental_indexers: async (existing: Indexer[] | undefined) =>
          publicIndexers(existing ?? []),
      }
    : {}),
  // The grid, background and outline tools do nothing for a reader: the Stage
  // owns theme and width, and the theme toolbar stays.
  features: { backgrounds: false, outline: false, measure: false },
  addons: [
    "@storybook/addon-svelte-csf",
    "@storybook/addon-a11y",
    "@storybook/addon-themes",
    {
      // Storybook's MDX ships WITHOUT GitHub-flavoured markdown, so a pipe
      // table renders as a paragraph of `|` — measured on a built page. The
      // thirteen-chapter contract leans on tables in four chapters (the
      // when/then contract table with its Beleg column, Sizes & canon, Tokens,
      // Provenance & guards), and one lane alone has pipe tables in 21 of 23 pages.
      // Rewriting them all as raw HTML is the wrong trade: the plugin is 4.0.1,
      // exact-pinned, and does nothing but restore what everyone already
      // assumes Markdown does.
      name: "@storybook/addon-docs",
      options: {
        mdxPluginOptions: {
          mdxCompileOptions: {
            // remark-current-citations: a `file:line` whose lines moved renders
            // at their current place (see the plugin's header). remark-code-breaks
            // runs after it, on the final text: inline code breaks only after `/`.
            // remarkPublicElide: the public build compiles no maintainer
            // block (public-elide.ts).
            remarkPlugins: [
              [remarkPublicElide, { enabled: KIT_PUBLIC }],
              remarkGfm,
              remarkCurrentCitations,
              remarkCodeBreaks,
            ],
          },
        },
      },
    },
  ],
  framework: { name: "@storybook/svelte-vite", options: {} },
  // The specimen Belege (a generated JPEG and a tiny PDF, never a real
  // Beleg) are served at the URL a Beleg preview builds itself,
  // `/api/files/<id>/blob`; the product's BelegViewer stories use them from
  // the app's workshop Storybook, which serves this folder too.
  // Nothing outside this app is served: no Handbook page renders an asset
  // of the app's static/ (the mail pattern, with its logos, is the app
  // workshop's).
  staticDirs: [
    { from: "../src/lib/kit/fixtures/files", to: "/api/files" },
    // The manager chrome's Inter faces for `storybook dev` (managerHead above).
    // A build does not ship this folder: site-compose points the manager at
    // the preview's content-hashed copies of the same two faces under
    // /assets/ (one download, immutable, shared by both frames) and removes it.
    { from: FONTS_DIR, to: "/fonts" },
    ...(existsSync(AGENT_INDEX) ? [{ from: AGENT_INDEX, to: "/" }] : []),
  ],
  managerHead: (head = "") => `${head}
    <meta name="description" content="${esc(HANDBOOK_DESCRIPTION)}" />
    <link rel="alternate" type="text/markdown" href="./llms.txt" title="Aurora Handbook for language models" />
    <link rel="alternate" type="application/json" href="./kit.json" title="Aurora kit index" />
    <link rel="preload" as="font" type="font/woff2" crossorigin href="./fonts/inter-latin.woff2" />
    <style>
${MANAGER_FONT_FACES}
    </style>`,
  // Storybook's preview template styles its loading skeleton, the "preparing
  // story" block and the error screen in Nunito Sans, so every frame (and every
  // Stage frame) downloaded two Nunito faces (92 KB) to paint a skeleton the
  // reader sees for a moment. They take the page's own face instead; the
  // template's @font-face stays declared and is never used, so never fetched.
  // A story opened on a phone as a page of its own reaches the screen's edges, as an app does.
  previewHead: (head = "") => `${head}
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <style>
      .sb-wrapper, .sb-wrapper *, .sb-loader, .sb-errordisplay, .sb-errordisplay * {
        font-family: "Inter Variable", Inter, ui-sans-serif, system-ui, sans-serif !important;
      }
    </style>`,
  docs: {
    // Every component page is a hand-written MDX chapter set, so the generated
    // autodocs entry is the fallback, not the destination.
    defaultName: "Docs",
  },
  // Tailwind's automatic class scan starts at Vite's `root`. Under
  // @storybook/sveltekit the root was the repository, so the preview CSS held
  // every class the repository's files use (455 KB), the product's routes and
  // the whole tests/ folder included, although the Handbook renders none of
  // them (HP-6). The root is now this app, and the kit entry that preview.css
  // imports (`@aurora/svelte/css`) scans Aurora's components itself;
  // preview.css adds `@source` for this app and the package's stories, MDX
  // and demos, which the kit entry fences out, plus kit:gen's safelist. The
  // product workshop (/.storybook) has its own Vite root and its own CSS.
  // This is also what Aurora needs once it lives in its own repository.
  viteFinal(config) {
    const build = config.build as { rolldownOptions?: object } | undefined;
    return {
      ...config,
      root: DOCS,
      // `import.meta.env?.["…"]` (handbuch/build.ts) makes Vite inline the whole
      // env object, and its default prefix `VITE_` is where Vercel repeats its
      // own variables: a commit's author, message, branch and URLs. The
      // Handbook reads STORYBOOK_ only.
      envPrefix: "STORYBOOK_",
      plugins: [
        // Before the Svelte CSF plugin reads a stories file (public-elide.ts).
        ...(KIT_PUBLIC ? [publicStoryMeta()] : []),
        splitBarrel(
          fileURLToPath(
            new URL("../src/lib/kit/handbuch/generated.ts", import.meta.url),
          ),
        ),
        ...(config.plugins ?? []),
        ...(KIT_PUBLIC ? [publicDatasets()] : []),
        datasetChunkGuard(),
      ],
      resolve: {
        ...config.resolve,
        // The package's stories and MDX (packages/svelte) import the
        // Storybook addons, which this app declares and the package does
        // not: dedupe looks them up from this root, so they resolve to the
        // one copy the Handbook's addons use.
        dedupe: [
          ...(config.resolve?.dedupe ?? []),
          "@storybook/addon-docs",
          "@storybook/addon-svelte-csf",
        ],
      },
      build: {
        ...build,
        rolldownOptions: {
          ...build?.rolldownOptions,
          output: { codeSplitting: { groups: [DATASET_CHUNKS] } },
        },
      },
    };
  },
};

export default config;
