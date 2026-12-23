#!/usr/bin/env node
// Atlas's size budgets, read from the builds:
//   storybook-static/showcase/         (`pnpm kit:showcase:build`)
//   storybook-static/showcase-single/  (`pnpm kit:showcase:single`)
//
//   initial JS   ≤ 250 KB gzip   the entry script and its modulepreloads
//   CSS share    ≤ baseline + 10 %, gzip: every stylesheet index.html links,
//                minus the kit's own sheet (@aurora/svelte/css with its fonts
//                and Tailwind, compiled here as an app of the kit compiles it)
//   single file  Atlas's share ≤ baseline + 10 % + 25 KB per specimen past
//                the baseline's count (below)
//   frame entry  JS ≤ 70 KB in at most 16 files, CSS ≤ 68 KB (below)
//
// The two shares grow with every specimen and page, and they protect only
// the docs site: each is its baseline in apps/docs/site-budgets.json plus a
// fixed room (site-budgets.mjs holds the rule), so a pull request that adds
// pages or specimens needs no raise file. Every line prints the room left. A
// change that uses the room up records a new baseline at CI's measure (CI's
// failing line prints the value), with its reason in the pull request. The
// fixed budgets have more room than that and print theirs too; one that fails
// gets a baseline the same way, and its failing line says so. Raise files' `atlas` parts
// (apps/docs/budget-raises/) are not counted any more; the check lists any
// that remain.
//
// What the shares measure. The CSS share is Atlas's own: the sheet it
// carries whole (the kit's, compiled as an app compiles it) is taken out, so a
// kit change that grows the kit's CSS does not count against Atlas; the total
// and the kit's part are printed beside it. The share is the difference of two
// gzipped sheets and moves by a few tenths with either.
//
// The single file's share is the file minus the inlined Inter faces (the
// kit's fonts) and minus the inlined change history (kit-changelog entries,
// git data: a full clone inlines up to 8 per folder, a shallow clone such as
// CI's none). The 3 MB total budget and the history are printed beside it.
// Each specimen past the baseline's count brings an allowance, so a kit change
// that adds a component with its specimen stays within budget; growth past it
// is Atlas's own. The allowance, measured on 94 specimens: a specimen's own
// chunk plus the code only it reaches is 3.7 KB at the median, 5.1 KB at p75
// and 21.6 KB at most; the component's own code lands in shared chunks. 25 KB
// covers the largest specimen with its component. A specimen whose field
// carries an engine of its own (a registry, domain lists) measures about 40 KB.
//
// Earlier anchors of these numbers, with their reasons, are in this file's git
// history.
//
// Frame entry (13.11): a stage frame boots frame.html, not the
// Atlas app, and the first 390 frame used to fetch 64 modulepreloads (about
// 327 KB gzip with CSS and the font). Measured now: 12 files, 63.3 KB of JS
// (the entry list of frame.html), CSS 64.8 KB (the app's own sheet, which the
// frame needs whole for the specimen). Its own budget so the Atlas strings, the
// measuring layers and the compose screen cannot creep back into a plain
// frame: JS 70 KB (measured plus 10 %), at most 16 files; CSS 68 KB.
//
// Exits 1 with one line per budget it breaks. A missing build is an error,
// never a pass. Usage: node apps/docs/scripts/check-atlas-budgets.mjs [repo]
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { atlasRaises } from "../../../scripts/budget-raises.mjs";
import { countSpecimens } from "./atlas-specimens.mjs";
import {
  BASELINE_PATH,
  grown,
  baselinesOrExit,
  rebaselineHint,
  roomNote,
} from "./site-budgets.mjs";

const REPO = resolve(
  process.argv[2] ?? fileURLToPath(new URL("../../..", import.meta.url)),
);
// Atlas builds into the docs app's storybook-static (app#663).
const MULTI = join(REPO, "apps/docs/storybook-static/showcase");
const SINGLE = join(
  REPO,
  "apps/docs/storybook-static/showcase-single/index.html",
);
const KB = 1000;
const FRAME = { js: 70 * KB, files: 16, css: 68 * KB };
const PER_SPECIMEN = 25 * KB;
const SPEC_SINGLE = 3000 * KB;
const SITE = baselinesOrExit(REPO).atlas;

// The kit's specimens, beside its components in packages/ (app#659), build
// output left out (atlas-specimens.mjs says why).
const count = countSpecimens(join(REPO, "packages"));
const newSpecimens = Math.max(0, count - SITE.singleShare.specimens);
const BUDGET = {
  js: 250 * KB,
  cssShare: grown(SITE.cssShare.bytes),
  single: grown(SITE.singleShare.bytes) + newSpecimens * PER_SPECIMEN,
};
/** How a budget with a baseline is made up, as printed after its number. */
const fromBaseline = (bytes, specimens = 0) =>
  ` = baseline ${(bytes / KB).toFixed(1)} KB + 10 %${specimens ? ` + ${specimens} specimen${specimens === 1 ? "" : "s"} × ${PER_SPECIMEN / KB} KB` : ""}`;
// Raise files' `atlas` parts are not counted any more: listed, so the last
// ones can be removed once the pull requests that carry them have landed.
const IGNORED = atlasRaises(join(REPO, "apps/docs/budget-raises"));

const fail = [];
const index = join(MULTI, "index.html");
if (!existsSync(index))
  fail.push(`no build at ${index}: run pnpm kit:showcase:build`);
if (!existsSync(SINGLE))
  fail.push(`no build at ${SINGLE}: run pnpm kit:showcase:single`);
if (fail.length) {
  for (const f of fail) console.error(`✗ ${f}`);
  process.exit(1);
}

const html = readFileSync(index, "utf8");
const gz = (rel) =>
  gzipSync(readFileSync(join(MULTI, rel.replace(/^\.\//, "")))).length;
const attr = (re) => [...html.matchAll(re)].map((m) => m[1]);
const js = [
  ...attr(/<script[^>]+type="module"[^>]+src="([^"]+)"/g),
  ...attr(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g),
];
const css = attr(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g);
const jsBytes = js.reduce((n, f) => n + gz(f), 0);
const cssBytes = css.reduce((n, f) => n + gz(f), 0);

/**
 * The kit's own sheet, gzip: what an app of the kit imports
 * (examples/sveltekit/src/app.css: the CSS entry, the fonts, Tailwind), with
 * the scan the entry declares for its own package. Tailwind is the docs app's
 * own dependency (@tailwindcss/vite), resolved from apps/docs.
 */
async function kitCssBytes() {
  const docs = join(REPO, "apps/docs");
  const viaVite = createRequire(
    createRequire(join(docs, "package.json")).resolve("@tailwindcss/vite"),
  );
  const { compile, optimize } = await import(
    viaVite.resolve("@tailwindcss/node")
  );
  const { Scanner } = await import(viaVite.resolve("@tailwindcss/oxide"));
  const text = [
    '@import "@aurora/svelte/css";',
    '@import "@aurora/svelte/fonts.css";',
    '@import "tailwindcss" source(none);',
  ].join("\n");
  const from = join(docs, "kit-sheet.css");
  const c = await compile(text, { base: docs, from, onDependency() {} });
  const out = c.build(new Scanner({ sources: c.sources }).scan());
  return gzipSync(optimize(out, { minify: true }).code).length;
}
/** The frame entry's own first load: frame.html's module script, its modulepreloads and its sheets. */
function frameEntry() {
  const file = join(MULTI, "frame.html");
  if (!existsSync(file)) return null;
  const text = readFileSync(file, "utf8");
  const pick = (re) => [...text.matchAll(re)].map((m) => m[1]);
  return {
    js: [
      ...pick(/<script[^>]+type="module"[^>]+src="([^"]+)"/g),
      ...pick(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g),
    ],
    css: pick(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g),
  };
}
const frame = frameEntry();
const kitCss = await kitCssBytes();
const cssShare = cssBytes - kitCss;
const singleText = readFileSync(SINGLE, "utf8");
const fontBytes = [
  ...singleText.matchAll(/data:font\/[\w-]+[^,]*;base64,[A-Za-z0-9+/=]+/g),
].reduce((n, m) => n + m[0].length, 0);
/**
 * The inlined change history: kit-changelog's `{date, subject, sha}` entries,
 * as the JSON the build inlines. A shallow clone carries none, a full one up
 * to 8 per folder. If the build stops matching this shape the share counts the
 * history again, so the guard gets stricter, never looser.
 */
const HISTORY_ENTRY =
  /\{"date":"\d{4}-\d\d-\d\d","subject":"(?:[^"\\]|\\.)*","sha":"[0-9a-f]{7,40}"\},?/g;
const history = [...singleText.matchAll(HISTORY_ENTRY)];
const historyBytes = history.reduce((n, m) => n + Buffer.byteLength(m[0]), 0);
const singleTotal = statSync(SINGLE).size;
const singleBytes = singleTotal - fontBytes - historyBytes;

const rows = [
  ["initial JS (gzip)", jsBytes, BUDGET.js, js.length],
  [
    `CSS, Atlas's share (gzip; total ${(cssBytes / KB).toFixed(1)} KB, the kit's ${(kitCss / KB).toFixed(1)} KB)`,
    cssShare,
    BUDGET.cssShare,
    css.length,
    {
      key: "atlas.cssShare",
      baseline: SITE.cssShare.bytes,
      detail: fromBaseline(SITE.cssShare.bytes),
      measure: { bytes: cssShare },
    },
  ],
  ...(frame
    ? [
        [
          "frame entry JS (gzip)",
          frame.js.reduce((n, f) => n + gz(f), 0),
          FRAME.js,
          frame.js.length,
        ],
        [
          "frame entry CSS (gzip)",
          frame.css.reduce((n, f) => n + gz(f), 0),
          FRAME.css,
          frame.css.length,
        ],
      ]
    : []),
  [
    `single file, Atlas's share (${count} specimens; without ${history.length} history entries, ${(historyBytes / KB).toFixed(1)} KB)`,
    singleBytes,
    BUDGET.single,
    1,
    {
      key: "atlas.singleShare",
      baseline: SITE.singleShare.bytes,
      detail: fromBaseline(SITE.singleShare.bytes, newSpecimens),
      measure: { bytes: singleBytes, specimens: count },
    },
  ],
];
if (!frame)
  fail.push(
    `no ${join(MULTI, "frame.html")}: a stage frame has no entry of its own`,
  );
else if (frame.js.length > FRAME.files)
  fail.push(
    `frame entry preloads ${frame.js.length} files, more than ${FRAME.files}`,
  );
if (!js.length)
  fail.push(
    "index.html links no module script: the parser no longer matches the build",
  );
for (const [name, bytes, budget, files, base] of rows) {
  // A budget prints as written: 22.5 KB, not "23 KB"; 3680 KB, not "3680.0".
  const of = Number((budget / KB).toFixed(1));
  const room = roomNote(bytes, budget, base?.baseline);
  const line = `${name}: ${(bytes / KB).toFixed(1)} KB of ${of} KB${base?.detail ?? ""} (${files} file${files === 1 ? "" : "s"}); ${room}`;
  if (bytes <= budget) console.log(`✓ ${line}`);
  else if (base)
    fail.push(`${line}; ${rebaselineHint(base.key, base.measure)}`);
  else
    fail.push(
      `${line}; a fixed budget: give it a baseline at CI's measure (${BASELINE_PATH} and the SHAPE in site-budgets.mjs), and say why in the pull request`,
    );
}
console.log(
  `· single file total: ${(singleTotal / KB).toFixed(1)} KB (fonts ${(fontBytes / KB).toFixed(1)} KB); the budget is ${(SPEC_SINGLE / KB).toFixed(0)} KB`,
);
const ignored = Object.entries(IGNORED).filter(([, r]) => r.bytes);
if (ignored.length)
  console.log(
    `· not counted any more (room over the baseline replaces them), raise files' atlas parts: ${ignored.map(([k, r]) => `${k} ${(r.bytes / KB).toFixed(1)} KB (${r.slugs.join(", ")})`).join("; ")}`,
  );
for (const f of fail) console.error(`✗ over budget: ${f}`);
process.exit(fail.length ? 1 : 0);
