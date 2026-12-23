#!/usr/bin/env node
// Atlas's size budgets, read from the builds:
//   storybook-static/showcase/         (`pnpm kit:showcase:build`)
//   storybook-static/showcase-single/  (`pnpm kit:showcase:single`)
//
//   initial JS   ≤ 250 KB gzip   the entry script and its modulepreloads
//   CSS share    ≤ 23.1 KB gzip   every stylesheet index.html links, minus
//                                the kit's own sheet (@aurora/svelte/css with
//                                its fonts and Tailwind, compiled here as an
//                                app of the kit compiles it)
//
// A pull request that grows Atlas's own share past a budget adds a raise
// file, apps/docs/budget-raises/<slug>.json with an `atlas` part (`js`,
// `cssShare`, `singleShare`; scripts/budget-raises.mjs), instead of editing
// the numbers here: each budget below is its base plus the raises, printed
// as `base + raises (slugs)`. The numbers here are re-anchored only when the
// raises are folded in, a pull request of its own; the history below records
// those re-anchors.
//
// CSS measures Atlas's own share since 30.10: the
// total was 65.9 KB, of which the app's sheet, which Atlas carries
// whole, was 51.6 KB and Atlas's chrome, utilities and proposals
// 14.3 KB. A kit PR that grows the app's CSS no longer turns this job red;
// only Atlas's own growth does. The total is printed beside it.
// Re-anchor the same way: measured value, date and reason, in this comment.
//   single file  Atlas's share ≤ 3200 KB + 25 KB per specimen past 67
//                (the file minus the inlined Inter faces, which are the
//                kit's fonts, and minus the inlined change history, which
//                is git data; the 3 MB total budget is printed beside it)
//
// The single-file guard measures Atlas's own share since 30.10: the
// total was 3019.6 KB of 3000 (95 specimens, fonts 371 KB), and a kit PR that
// adds a component with its specimen would turn the job red without touching
// Atlas. Each new specimen brings its allowance; a growth past it is
// Atlas's own, and the line says so. The allowance, measured on the
// 30.10 build: a specimen's own chunk plus the code only it reaches is
// 3.7 KB at the median, 5.1 KB at p75 and 21.6 KB at most (94 specimens);
// the component's own code lands in shared chunks. 25 KB covers the largest
// specimen with its component; an earlier "30 to 60 KB" was an estimate.
//
// Re-anchored 30.10: 2971.5 KB with 97 specimens, after merging
// main's list query layer (app#483, app#484: the shared matcher, QueryRow and its
// facets) and DetailHero, which the share carries as kit code; the anchor
// was 2666 KB with 95. The rule from here: the measured share plus 5 %
// headroom (3120 KB), dated, with its reason, in this comment.
//
// Re-anchored 31.10 (merge stage): 3447.2 KB with 102 specimens, after
// merging main's smart inputs (app#539: SmartField, EmailField, IbanField,
// MoneyField, PostcodeCity). Their five specimens are each about 40 KB, over
// the 25 KB allowance, because each carries its field's own engine (the IBAN
// registry, the e-mail domain lists, the sum parser), and the kit facts grew
// with the five pages. Measured share plus 5 % headroom: 3620 KB.
//
// Re-anchored 09.11 (app#659, the workspace move): 3609.3 KB on main, 3648.4 KB
// after the kit moved to packages/svelte, with the same 102 specimens and the
// same code. The kit facts the file inlines name 1846 repo paths, each now 16
// bytes longer (`packages/svelte/` in front): 29.5 KB. The other 9.3 KB is
// the move commit at the top of 62 change histories, which its squash
// merge's `Kit-History: skip` trailer drops. No headroom added: 3650 KB.
//
// Re-anchored 09.11 (Aurora Atlas rename, app#862): main measured 3654.9 KB and
// CSS 18.4 KB with the old name before this PR touched it, so the 3650 and
// 18 anchors had been overtaken by the repo-layout commits after app#659 (the
// docs-app move app#859 alone is +2.1 KB: the css-hash and path strings of 788
// moved files; the rest sits in the commits between). No specimen was added.
// The shorter package import lines in the usage snippets (app#862) took 3.5 KB
// back: 3651.4 KB and CSS 18.4 KB measured on this PR's head.
// Measured plus under 1 %: 3660 KB, CSS 18.5 KB.
//
// Re-anchored 13.11 (stage runtime): 3662.5 KB and CSS 19.7 KB measured,
// where main measured 3651.4 KB and 18.4 KB. What the stage gained: a frame
// entry with its typed message protocol and host (frame/), route prefetch
// (pages/prefetch.ts), the wall's paced work queue, the device frame and the
// skeleton, the zoom control, and the layout classes that keep a frame at true
// size (stage/layout.ts: container-query variants, which is most of the CSS).
// Measured plus under 1 %: 3680 KB, CSS 20 KB.
//
// Re-anchored 22.11 (Atlas styles itself from the kit's CSS entry, not an
// app's src/app.css): the share is now measured against the kit's own sheet,
// not the reference app's (about 52 KB). Utilities Atlas shares with the app
// but not with the kit's package used to hide in the app's sheet; they are
// Atlas's own now. Measured in a tree that holds the kit alone, with Tailwind
// resolved from apps/docs: total 59.6 KB, kit 37.6 KB, share 22.0 KB, with no
// Atlas code changed. CSS 22.5 KB: the share is the difference of two
// compiled sheets and moves by a few tenths with either, so it keeps 2 %.
// Raised with the AppShell and BottomNav specimens, whose utilities are
// Atlas's own: share measured 22.9 KB on top of the Sheet, plus about 1 %: 23.1 KB.
// The single file's share dropped with the switch (its inlined sheet is the
// kit's now): 3215.8 KB measured with the full git history (a shallow clone
// carries none and measures about 3010 KB). Measured plus under 1 %: 3245 KB.
// The specimen count reads packages/ only: 67 specimens, the new anchor, so a
// new specimen adds its allowance again.
//
// Re-anchored 22.11: the share leaves out the change history
// the file inlines (kit-changelog entries, up to 8 per folder). It is git
// data, not Atlas code: a full-history run measured 3215.8 KB and then
// 3230.3 KB within one round with no Atlas change, while a shallow clone
// (CI) inlines none. Measured on this head: 3230.5 KB with 58.4 KB of history
// (325 entries), so 3172.1 KB without it. Measured plus under 1 %: 3200 KB.
// The history is printed beside the share.
//
// CSS 22.6 KB (16.12, pinned regions): the kit grew (chrome-pinned and the
// pinned fades in its CSS entry) and the share, a difference of two gzipped
// sheets, moved with it: 22.519 KB measured with no Atlas code changed (total
// 61.387 KB, kit 38.868 KB). Measured plus under 1 %: 22.6 KB.
//
// CSS 22.8 KB (16.12, the Sheet): the Sheet specimen and the overlay
// surfaces' chrome moved the two sheets again: 22.701 KB measured (total
// 60.727 KB, kit 38.026 KB). Measured plus under 1 %: 22.8 KB.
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
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { atlasRaises } from "../../../scripts/budget-raises.mjs";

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
const ANCHOR = { specimens: 67, share: 3200 * KB, perSpecimen: 25 * KB };
const SPEC_SINGLE = 3000 * KB;

/** Specimens in the kit: one *.showcase.svelte each. */
function specimens(dir) {
  return readdirSync(dir, { withFileTypes: true }).reduce(
    (n, e) =>
      n +
      (e.isDirectory()
        ? specimens(join(dir, e.name))
        : e.name.endsWith(".showcase.svelte")
          ? 1
          : 0),
    0,
  );
}
// The kit's specimens, beside its components in packages/ (app#659).
const count = [join(REPO, "packages")]
  .filter((d) => existsSync(d))
  .reduce((n, d) => n + specimens(d), 0);
const BASE = {
  js: 250 * KB,
  cssShare: 23.1 * KB,
  single:
    ANCHOR.share + Math.max(0, count - ANCHOR.specimens) * ANCHOR.perSpecimen,
};
// The raise files' `atlas` parts (one file per pull request).
const RAISES = atlasRaises(join(REPO, "apps/docs/budget-raises"));
const BUDGET = {
  js: BASE.js + RAISES.js.bytes,
  cssShare: BASE.cssShare + RAISES.cssShare.bytes,
  single: BASE.single + RAISES.singleShare.bytes,
};
/** `base + raises (slugs)` for a budget with raises, "" without. */
const raised = (base, raise) =>
  raise.bytes
    ? ` = ${Number((base / KB).toFixed(1))} KB + raises ${(raise.bytes / KB).toFixed(1)} KB (${raise.slugs.join(", ")})`
    : "";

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
  [
    "initial JS (gzip)",
    jsBytes,
    BUDGET.js,
    js.length,
    raised(BASE.js, RAISES.js),
  ],
  [
    `CSS, Atlas's share (gzip; total ${(cssBytes / KB).toFixed(1)} KB, the kit's ${(kitCss / KB).toFixed(1)} KB)`,
    cssShare,
    BUDGET.cssShare,
    css.length,
    raised(BASE.cssShare, RAISES.cssShare),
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
    raised(BASE.single, RAISES.singleShare),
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
for (const [name, bytes, budget, files, raise = ""] of rows) {
  // A budget prints as written: 22.5 KB, not "23 KB"; 3680 KB, not "3680.0".
  const of = Number((budget / KB).toFixed(1));
  const line = `${name}: ${(bytes / KB).toFixed(1)} KB of ${of} KB${raise} (${files} file${files === 1 ? "" : "s"})`;
  if (bytes > budget) fail.push(line);
  else console.log(`✓ ${line}`);
}
console.log(
  `· single file total: ${(singleTotal / KB).toFixed(1)} KB (fonts ${(fontBytes / KB).toFixed(1)} KB); the budget is ${(SPEC_SINGLE / KB).toFixed(0)} KB`,
);
for (const f of fail) console.error(`✗ over budget: ${f}`);
process.exit(fail.length ? 1 : 0);
