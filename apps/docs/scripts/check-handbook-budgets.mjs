#!/usr/bin/env node
// The Handbook's size budgets, read from a Handbook build: the composed site's
// handbook/ folder (`pnpm site:atlas`, the Vercel build of main) or a plain
// `storybook build` (`--handbook storybook-static`, which the kit-build job runs
// after `pnpm kit:build`: on a Nightly, a release and a forced full run, not on
// an ordinary pull request), beside check-atlas-budgets.mjs, which holds the
// Atlas's. A pull request gets tests/unit/kit-handbook-budgets.test.ts, which
// runs this script on a fixture build.
// They exist because the Handbook is Storybook plus our own bundle, and every
// regression was invisible: a base64 font in the manager CSS, a 1 MB data chunk
// on every docs page and a repository-wide Tailwind scan each cost a reader
// 100 to 250 KB (brotli) on a cold load and nobody saw the diff (audit
// 12.11.2026: HP-2, HP-3, HP-6).
//
//   manager CSS       sb-addons/*/manager-bundle.css, render-blocking in the
//                     manager's <head>. HP-3: 293 KB of it was seven base64
//                     Inter subsets. Budget on the bytes AND no `data:font` at all.
//   preview CSS       assets/iframe-*.css, render-blocking in every preview and
//                     every Stage frame. HP-6: 455 KB while Tailwind scanned the
//                     whole repository.
//   preview entry     assets/iframe-*.js, Storybook's preview runtime.
//   largest page chunk  the biggest other JS file in assets/ (not the preview
//                     entry, not axe-core, which loads on demand). HP-2: one
//                     1010 KB `generated-*.js` was pulled into every docs page.
//   Atlas record      no Handbook chunk may carry kit-components.json, the
//                     Atlas's record (HP-2: 740 KB the Handbook never reads).
//   datasets          each generated dataset is its own `kit-data-<name>-*.js`
//                     chunk (main.ts DATASET_CHUNKS); no chunk carries two, no
//                     other chunk (the preview entry included) carries one, the
//                     preview entry's static imports reach none, the Welcome page
//                     reaches no usage or history, and no page reaches more than
//                     a component page's five (HP-2: one 402 KB chunk of five
//                     datasets was imported by 12 chunks, so a Button story
//                     fetched all; the barrel reaches all ten). The authority is
//                     dataset-chunks.ts, which reads the bundle's module ids
//                     during the build; this reads the built text (both key
//                     spellings Rolldown prints) and the import graph.
//   Tailwind sources  the preview CSS holds sentinel utilities of the product
//                     components Patterns renders (PageShell, DetailHero,
//                     SphereBadge): the narrowed scan once dropped 85 of them (HP-6).
//   caching           check-site.ts holds the headers; not repeated here.
//
// Budgets are raw bytes of the built files (what the browser parses). The
// preview CSS, the preview entry and the largest page chunk grow with every
// component, story and page and protect only the docs site: each is its baseline
// in apps/docs/site-budgets.json plus a fixed room (site-budgets.mjs holds the
// rule), and a change that uses the room up records a new baseline at CI's
// measure (CI's failing line prints the value), with its reason in the pull
// request. A budget that is still a fixed number (the manager CSS) gets a
// baseline the same way when it fails, and its failing line says so. Every line
// prints the room left.
// Exits 1 with one line per budget it breaks. A missing build is an error.
// Usage: node apps/docs/scripts/check-handbook-budgets.mjs [site-dir]
//        node apps/docs/scripts/check-handbook-budgets.mjs --handbook <storybook-static>
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants } from "node:zlib";
import {
  grown,
  baselinesOrExit,
  rebaselineHint,
  roomNote,
} from "./site-budgets.mjs";

const KB = 1000;
const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = baselinesOrExit(join(HERE, "../../..")).handbook;
const ARGS = process.argv.slice(2);
const ALONE = ARGS[0] === "--handbook";
const HB = ALONE
  ? resolve(ARGS[1] ?? join(HERE, "../storybook-static"))
  : join(
      resolve(ARGS[0] ?? join(HERE, "../storybook-static/atlas-site")),
      "handbook",
    );

// The manager CSS was anchored on the review-round build that added it. The preview CSS stood at a
// fixed 432 KB until the components' own styles had filled it (24.12.2026); its baseline is CI's
// measure of that build.
const BUDGET = {
  managerCss: 20 * KB,
  previewCss: grown(SITE.previewCss.bytes),
  previewJs: grown(SITE.previewJs.bytes),
  pageChunk: grown(SITE.pageChunk.bytes),
  dataChunk: 140 * KB,
};
/** The budgets with a baseline, by their BUDGET key. */
const BASELINED = {
  previewCss: SITE.previewCss,
  previewJs: SITE.previewJs,
  pageChunk: SITE.pageChunk,
};

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );
}

if (!existsSync(join(HB, "index.html"))) {
  console.error(
    `✗ no Handbook build at ${HB}: run ${ALONE ? "pnpm kit:build" : "pnpm site:atlas"}`,
  );
  process.exit(1);
}

const files = walk(HB);
const rel = (f) => f.slice(HB.length);
const size = (f) => statSync(f).size;
const br = (f) =>
  brotliCompressSync(readFileSync(f), {
    params: { [constants.BROTLI_PARAM_QUALITY]: 9 },
  }).length;
const pick = (re) => files.filter((f) => re.test(rel(f)));
const biggest = (list) =>
  list.reduce((a, b) => (size(b) > size(a) ? b : a), list[0]);

const fail = [];
/** One budget line; `key` names a BUDGET entry. */
const line = (name, f, key) => {
  const bytes = size(f);
  const budget = BUDGET[key];
  const base = BASELINED[key];
  const detail = base
    ? ` = baseline ${(base.bytes / KB).toFixed(1)} KB + 10 %`
    : "";
  const text = `${name}: ${(bytes / KB).toFixed(1)} KB raw, ${(br(f) / KB).toFixed(1)} KB brotli, of ${Number((budget / KB).toFixed(1))} KB${detail} (${rel(f)}); ${roomNote(bytes, budget, base?.bytes)}`;
  if (bytes <= budget) console.log(`✓ ${text}`);
  else if (base)
    fail.push(`${text}; ${rebaselineHint(`handbook.${key}`, { bytes })}`);
  else
    fail.push(
      `${text}; a fixed budget: give it a baseline at CI's measure (apps/docs/site-budgets.json and the SHAPE in site-budgets.mjs), and say why in the pull request`,
    );
};

// With the Inter faces out of the manager there is no manager CSS file at all
// (it held nothing else); one that comes back must stay small.
const managerCss = pick(/^\/sb-addons\/[^/]+\/manager-bundle\.css$/);
const previewCss = pick(/^\/assets\/iframe-[\w-]+\.css$/);
const previewJs = pick(/^\/assets\/iframe-[\w-]+\.js$/);
if (!previewCss.length || !previewJs.length)
  fail.push(
    "the preview CSS or JS file is missing: the filename patterns no longer match the build",
  );
else {
  if (managerCss.length) line("manager CSS", biggest(managerCss), "managerCss");
  else
    console.log(
      "✓ manager CSS: none (no render-blocking stylesheet in the manager head)",
    );
  line("preview CSS", biggest(previewCss), "previewCss");
  line("preview entry JS", biggest(previewJs), "previewJs");
}

for (const f of managerCss)
  if (/data:font\//.test(readFileSync(f, "utf8")))
    fail.push(
      `${rel(f)} inlines a font as a data: URI (HP-3): serve it as a file from /fonts/ and preload the latin face`,
    );

const scripts = pick(/^\/assets\/[^/]+\.js$/).filter(
  (f) => !/^\/assets\/axe-/.test(rel(f)),
);
const chunks = scripts.filter((f) => !/^\/assets\/iframe-/.test(rel(f)));
if (chunks.length) line("largest page chunk JS", biggest(chunks), "pageChunk");

// kit-components.json's rows carry these keys together; the Handbook reads none of them.
const ATLAS_RECORD = ["lineage:", "statusReason:", "whenNot:", "hasLocalTest:"];
for (const f of chunks) {
  const text = readFileSync(f, "utf8");
  if (ATLAS_RECORD.every((k) => text.includes(k)))
    fail.push(
      `${rel(f)} carries the Atlas's component record (kit-components.json), which the Handbook never reads (HP-2): read datasets one by one in handbuch/generated.ts`,
    );
}

// --- Datasets (HP-2) -------------------------------------------------------
// What only one dataset's rows carry, in both spellings Rolldown prints: a large
// JSON as JSON.parse(`[{"sha":"…"}]`) (quoted keys) and a small one as an object
// literal (`{name:`check`,callers:56}`, bare keys). `min` is the number of hits
// that makes a chunk "hold" the dataset, so one stray `light:` in code does not.
// citations has none: its rows are keyed by whatever text moved, and it is empty
// in a build without moved citations; the module-id guard (dataset-chunks.ts)
// holds it. choose-missing needs more hits because a choose row nests five of
// its `component, docsId, group` runs.
const Q = "[`\"']";
const DATASET_KEYS = {
  changelog: { re: new RegExp(`"?sha"?:${Q}[0-9a-f]{7,40}${Q}`, "g"), min: 5 },
  contrast: { re: /"?lcPin"?:/g, min: 5 },
  choose: { re: /"?importLine"?:/g, min: 5 },
  status: { re: /"?hasStory"?:/g, min: 5 },
  usage: { re: /"?callers"?:\[/g, min: 5 },
  icons: {
    re: new RegExp(`\\{"?name"?:${Q}[\\w-]+${Q},"?callers"?:\\d+\\}`, "g"),
    min: 5,
  },
  "choose-missing": {
    re: /"?component"?:[^,]{1,80},"?docsId"?:[^,]{1,80},"?group"?:/g,
    min: 8,
  },
  tokens: { re: /"?darkLine"?:/g, min: 5 },
  titles: {
    re: new RegExp(`\\.stories\\.\\w+${Q},"?docsId"?:`, "g"),
    min: 5,
  },
};
const datasetsIn = (text) =>
  Object.entries(DATASET_KEYS)
    .filter(([, { re, min }]) => (text.match(re) ?? []).length >= min)
    .map(([name]) => name);
const dataChunks = chunks.filter((f) =>
  /^\/assets\/kit-data-[\w-]+-[\w-]{8}\.js$/.test(rel(f)),
);
// The preview entry is scanned too: it is the one chunk every story loads, and a
// dataset appended there fits in its headroom.
for (const f of scripts) {
  const own = /^\/assets\/kit-data-([\w-]+?)-[\w-]{8}\.js$/.exec(rel(f))?.[1];
  const found = datasetsIn(readFileSync(f, "utf8"));
  if (own === undefined && found.length)
    fail.push(
      `${rel(f)} carries the ${found.join(" and ")} dataset inline (HP-2): every dataset is its own kit-data-<name> chunk (main.ts DATASET_CHUNKS)`,
    );
  else if (own !== undefined && found.some((n) => n !== own))
    fail.push(
      `${rel(f)} carries two datasets (${found.join(", ")}) (HP-2): one chunk per dataset`,
    );
  if (own !== undefined && size(f) > BUDGET.dataChunk)
    fail.push(
      `${rel(f)}: ${(size(f) / KB).toFixed(1)} KB, over the ${BUDGET.dataChunk / KB} KB a single dataset may weigh: key it per component`,
    );
}
if (!dataChunks.length)
  fail.push(
    "no kit-data-* chunk in the build: DATASET_CHUNKS (main.ts) no longer matches the datasets",
  );

// The chunks a chunk imports at load time (not `import()`).
const staticImports = (f) =>
  [...readFileSync(f, "utf8").matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g)]
    .map((m) => join(dirname(f), m[1]))
    .filter((p) => existsSync(p));
function reach(f) {
  const seen = new Set();
  const queue = [f];
  while (queue.length) {
    const next = queue.pop();
    if (seen.has(next)) continue;
    seen.add(next);
    queue.push(...staticImports(next));
  }
  return seen;
}
const dataName = (f) =>
  /^\/assets\/kit-data-([\w-]+?)-[\w-]{8}\.js$/.exec(rel(f))?.[1];
const loads = (entry) =>
  [...reach(entry)].map(dataName).filter((n) => n !== undefined);
for (const entry of previewJs) {
  const hit = loads(entry);
  if (hit.length)
    fail.push(
      `${rel(entry)} imports the ${hit.join(", ")} dataset(s) at load: every story would pay for them (HP-2)`,
    );
}
// A page loads the datasets its blocks use. The Welcome page uses titles (the
// task doors) and citations; the usage and history rows belong to component
// pages. Rooted at the MDX chunk (Start-*.js, which imports the stories chunk)
// and at the stories chunk.
for (const f of pick(/^\/assets\/Start(?:\.stories)?-[\w-]+\.js$/)) {
  const hit = loads(f).filter((n) => ["usage", "changelog"].includes(n));
  if (hit.length)
    fail.push(
      `${rel(f)} (Welcome) pulls the ${hit.join(", ")} dataset(s), which only component pages read (HP-2)`,
    );
}
// A component page reads usage, tokens, changelog, status and citations. A chunk
// that reaches more imports the barrel (handbuch/generated.ts), which initialises
// all of them: barrel-split.ts makes that a build error, this is the backstop.
const PAGE_DATASETS = 5;
for (const f of scripts) {
  const hit = [...new Set(loads(f))];
  if (hit.length > PAGE_DATASETS)
    fail.push(
      `${rel(f)} reaches ${hit.length} datasets at load (${hit.sort().join(", ")}), more than the ${PAGE_DATASETS} a component page reads: an import through handbuch/generated.ts pulls all of them (HP-2)`,
    );
}
if (dataChunks.length)
  console.log(
    `✓ datasets: ${dataChunks.map((f) => `${dataName(f)} ${(size(f) / KB).toFixed(1)} KB`).join(", ")}; one chunk each, none in the preview entry`,
  );

// --- Tailwind sources (HP-6) ------------------------------------------------
// Utilities of the product components the Patterns pages render from the
// repository's src/lib (PageShell: md:pt-8, me-auto; DetailHero: @2xl:flex-row;
// SphereBadge: bg-sphere-*-tint). Missing = preview.css no longer scans them.
const SENTINELS = [
  [".md\\:pt-8", "PageShell"],
  [".me-auto", "PageShell"],
  [".\\@2xl\\:flex-row", "DetailHero"],
  [".bg-sphere-ideeller-tint", "SphereBadge"],
];
if (previewCss.length) {
  const css = readFileSync(biggest(previewCss), "utf8");
  for (const [sentinel, who] of SENTINELS)
    if (!css.includes(sentinel))
      fail.push(
        `the preview CSS has no ${sentinel} (${who}'s utility): preview.css must scan the product folders the Handbook renders (HP-6)`,
      );
}

for (const f of fail) console.error(`✗ over budget: ${f}`);
process.exit(fail.length ? 1 : 0);
