#!/usr/bin/env node
// The public site carries no maintainer content: maintainer content ships in
// internal builds only.
//
// A `{#if INTERNAL}` hides markup, but a module the page imports still ships:
// the git history of every component and the review findings were once loaded
// by every public visitor (about 0.5 MB, 2026-11-14 review). The public build
// now swaps those modules for empty stand-ins (atlas-config.ts `publicStubs`),
// and this check reads the built files to prove it. It fails with one line per
// problem, so a regression (a new import that bypasses the stubs, a marker
// that returns to the markup) cannot merge green.
//
// Static: no server, no browser. Usage:
//   node scripts/check-atlas-public.mjs [dir]
// `dir` is a KIT_PUBLIC=1 Atlas build, or the composed public site. Default
// storybook-static/atlas-site: `pnpm site:atlas` runs this twice, on the Atlas
// alone and, after site-compose, on the whole site (the Handbook under
// handbook/, the agent index at the root: kit.json, llms*.txt, c/ and p/).
// `pnpm showcase:public` builds storybook-static/showcase-public for the atlas
// CI job.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { AGENT_FILES } from "./agent-files.mjs";
import { loadRules } from "./atlas-public-rules.mjs";
import { namesSource, privateConfig } from "./private-names.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
/**
 * The generic word rules (MARKERS, PROSE) come from atlas-public-rules.json,
 * or the file ATLAS_PUBLIC_RULES names (format: atlas-public-rules.mjs). A
 * missing or invalid file fails the check.
 */
let RULES;
try {
  RULES = loadRules();
} catch (error) {
  console.error(
    `check-atlas-public: ${error instanceof Error ? error.message : error}`,
  );
  process.exit(1);
}
/**
 * Markers that may appear in no file of the public build: the maintainers'
 * own work. The maintainers' names are a prose class below (PROSE), read from
 * the injected list. (The maintainer chapters' markup stays in ComponentPage's
 * chunk, hidden by `{#if INTERNAL}`: the bundler hoists a template and does
 * not drop it. What the page draws is design-pass's "public build" check,
 * which asserts no provenance, history or props chapter exists in the DOM.)
 */
const MARKERS = RULES.markers;

/**
 * What no sentence of the public site may say, read in prose only (a hex
 * colour, an id selector or an option key in code is not a reference): a
 * bare issue or pull request number (a hash and two to four digits; the
 * reference app's are written with an `app` prefix, Aurora's own with
 * `aurora`), the same reference spelled out ("issue 412", "PR 845"), an
 * owner-decision code (a C or D, a digit and an option letter, with or
 * without the word "option"), a decision
 * board's id, a private tool by name, a bare section pointer, a
 * ticket code, a lane label, and the maintainers' process labels: campaign waves and phases, review rounds, numbered
 * rulings, plan codes, branch names and CI run ids.
 */
const PROSE = RULES.prose.map(({ kind, re }) => [kind, re]);
const DIR = resolve(
  process.argv[2] ?? join(HERE, "../storybook-static/atlas-site"),
);

/**
 * Names no emitted file may carry, in any form: read over the RAW text of
 * every file (a one-word string, a URL, a JSON value, an SVG, an extensionless
 * blob), because a name is never a code token. The maintainers' and the
 * private product's names come from the injected list (private-names.mjs):
 * its names and its denylist rules, which a repository that knows the real
 * names lists in kit.private.json. A consumer can inject any further private
 * word the same way; this file spells none of them.
 */
const PRIVATE = privateConfig();
const NAMES = [
  ["a private name", new RegExp(namesSource(PRIVATE.names))],
  ...PRIVATE.denylist.map(({ id, re }) => [`a private name (${id})`, re]),
  // The host copies its system variables under the bundler's public prefix
  // (`VITE_VERCEL_GIT_COMMIT_AUTHOR_NAME`): a commit's author, message and
  // branch. `envPrefix` in .storybook/main.ts and atlas-config.ts keeps them
  // out. A plain read of one variable is inlined as its value, without the
  // name: CI's `site` job sets one to `build-host-probe`, looked for here.
  ["a build host variable", /VERCEL_[A-Z][A-Z_]*|build-host-probe/],
];

/** Files the walk does not read as text: images, fonts, archives, media. */
const BINARY =
  /\.(?:png|jpe?g|webp|avif|gif|ico|woff2?|ttf|otf|eot|pdf|zip|gz|br|tgz|mp4|webm|mp3|wasm)$/i;

/**
 * The prose of one emitted file: Markdown and text outside fenced code, an
 * HTML page's text outside its script and style, and in a script, stylesheet
 * or JSON file the string literals and comments that read as a sentence
 * (two words or more, no CSS colour declaration).
 */
function proseOf(file, text) {
  if (/\.(md|txt)$/.test(file))
    return [text.replace(/^```[\s\S]*?^```[ \t]*$/gm, "")];
  if (/\.(?:html|svg)$/.test(file))
    return [
      text
        .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ")
        .replace(/<[^>]+>/g, " "),
    ];
  const out = [];
  // a stylesheet's prose is its comments only: its strings are selectors,
  // urls and content values
  if (/\.css$/.test(file)) {
    for (const m of text.matchAll(/\/\*([\s\S]*?)\*\//g)) out.push(m[1]);
    for (const m of text.matchAll(
      /\bcontent\s*:\s*(["'])((?:(?!\1)[^\\\n]|\\.)*)\1/g,
    ))
      out.push(m[2]);
    return out;
  }
  const literal =
    /"((?:[^"\\\n]|\\.){6,})"|'((?:[^'\\\n]|\\.){6,})'|`((?:[^`\\]|\\.){6,})`|\/\*([\s\S]*?)\*\//g;
  for (const m of text.matchAll(literal)) {
    const s = m[1] ?? m[2] ?? m[3] ?? m[4] ?? "";
    if (!/[A-Za-z]{2,}[ \u00a0]+[A-Za-z]{2,}/.test(s)) continue;
    if (
      /(?:color|background|border|fill|stroke|shadow)[\w-]*\s*:|#[0-9a-f]{3,8}\s*[;,)]|var\(--/i.test(
        s,
      )
    )
      continue;
    out.push(s);
  }
  return out;
}

/**
 * Markers for the files a visitor or a crawler reads as text: the static
 * summary in index.html and frame.html. The script bundle holds these words
 * too, as the chrome's string table and as each specimen's registry paths;
 * what the page DRAWS from them is the rendered public check's (design-pass
 * "public build", which CI runs against this same build).
 */
const TEXT_MARKERS = [
  "Unreviewed",
  "Proposed",
  "src/lib/",
  "$lib/",
  "tests/unit/",
  "aurora.css:",
];

/**
 * The SHAPE of the maintainers' data, whatever its content: a history entry
 * (`{date, subject, sha}`) and a changelog row (`{folder, entries}`). The
 * data check below reads kit:gen's files, and on a shallow clone (CI and
 * Vercel check out at depth 1) kit:gen writes `unavailable: true` and no
 * commit entries, so there it has no subjects to look for; a shape does not
 * depend on the clone. Bundled JSON loses its quotes around keys, so both
 * spellings are matched.
 */
const SHAPES = [
  ["a history entry (sha key)", /["']?\bsha["']?\s*:\s*["'][0-9a-f]{7,40}["']/],
  [
    "a changelog row (folder and entries)",
    /["']?\bfolder["']?\s*:\s*["'][^"']+["']\s*,\s*["']?entries["']?\s*:/,
  ],
];

/**
 * The SHAPE of the status ladder's evidence, in any shipped file (JS, CSS,
 * HTML, JSON): a caller count or caller list, a guard list, a component's own
 * rung, a test file's path, and the reasons kit:gen writes ("needs 2 more app
 * callers"). The public build carries each component's level only (kit:gen's
 * stand-in rows, KIT_PUBLIC=1); this is what proves it.
 */
const EVIDENCE = [
  ["a caller list", /["']?\bcallers["']?\s*:\s*\[\s*["'`]/],
  ["a guard list", /["']?\bguards["']?\s*:\s*\[\s*["'`]/],
  ["a component's own rung", /["']?\bown["']?\s*:\s*\{\s*["']?story["']?\s*:/],
  [
    "a maintainer reason",
    /\b\d+ dated known gaps? on the page\b|\bneeds \d+ more app callers?\b|\bstory, (?:\d+ guards?|a test beside it) and \d+ app callers?\b/,
  ],
];

/**
 * A repository path outside the kit's two shipped trees (`packages/`,
 * `apps/docs/`): an app's sources, tests and tools, the repo's scripts and
 * docs. A public file names no such path, quoted or in prose. The path starts
 * at a path boundary (not inside `apps/docs/src/...`, a URL or a package
 * name); `pathOf` trims the sentence's punctuation off its end.
 */
const OUTSIDE_PATH =
  /(?<![\w./@$-])((?:src|tests|tools|scripts|docs|drizzle|static|e2e|\.storybook|\.github)\/[\w@.$()[\]+-]+(?:\/[\w@.$()[\]*+-]*)*)/g;

/** A matched path without the punctuation that ends its sentence or bracket. */
function pathOf(match) {
  let path = match.replace(/[.,:;]+$/, "");
  const open = (c) => path.split(c).length - 1;
  while (
    /[)\]]$/.test(path) &&
    open(path.endsWith(")") ? "(" : "[") < open(path.at(-1))
  )
    path = path.slice(0, -1).replace(/[.,:;]+$/, "");
  return path;
}

/**
 * Paths that may stand in a public file although they start like one above:
 * the kit's own root tests (apps/docs/kit.config.json `rootTests`, a positive
 * list: a specimen's "proved by" names them), and the file names of a
 * consumer's app in the install snippets (`src/app.css`).
 */
const ROOT_TESTS = JSON.parse(
  readFileSync(join(HERE, "../kit.config.json"), "utf8"),
).rootTests.map(
  (glob) =>
    new RegExp(
      `^${glob
        .split("*")
        .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
        .join("[^/]*")}$`,
    ),
);
/**
 * The root files that move with the kit (apps/docs/scripts/kit-tree.ts
 * `KIT_ROOT_FILES`: the contrast helpers a page cites, the entry table),
 * read from that list's source so the two cannot drift.
 */
const KIT_ROOT_FILES = [
  ...(
    /KIT_ROOT_FILES\s*=\s*\[([\s\S]*?)\]/.exec(
      readFileSync(join(HERE, "kit-tree.ts"), "utf8"),
    )?.[1] ?? ""
  ).matchAll(/"([^"]+)"/g),
].map(([, f]) => f);
const ALLOWED_OUTSIDE = [
  ...ROOT_TESTS,
  (path) => KIT_ROOT_FILES.includes(path),
  /^src\/(?:app\.(?:css|html|d\.ts)|routes\/\+(?:page|layout)\.svelte)$/,
].map((rule) => (rule instanceof RegExp ? (p) => rule.test(p) : rule));

/**
 * Storybook's own bundles in the Handbook (its manager, addons and common
 * assets): a vendor's source paths (`src/client-logger/index.ts`), not ours.
 */
const VENDOR = /^handbook\/sb-(?:manager|addons|common-assets)\//;

/**
 * A caller count in a status row, whatever the key order: `callers: <n>` in
 * an object literal that also names a `folder`. (The Atlas's own code holds
 * `callers: 0` in a public status object; it has no folder.)
 */
function callerCount(text) {
  for (const m of text.matchAll(/["']?\bcallers["']?\s*:\s*\d+/g)) {
    let from = m.index;
    for (let depth = 0; from > 0 && from > m.index - 4000; from--) {
      const c = text[from - 1];
      if (c === "}") depth++;
      else if (c === "{" && depth-- === 0) break;
    }
    let to = m.index;
    for (let depth = 0; to < text.length && to < m.index + 4000; to++) {
      const c = text[to];
      if (c === "{") depth++;
      else if (c === "}" && depth-- === 0) break;
    }
    const object = text.slice(from, to);
    if (/["']?\bfolder["']?\s*:/.test(object)) return m[0];
  }
  return null;
}

/**
 * The facts chunk (`virtual:kit-facts`, loaded by showcase/facts.ts) holds
 * Aurora's components only: no key, slug or path of the reference app's
 * parts, whose stories kit:gen also reads (showcase-index.ts `buildFacts`).
 * A path that starts at `src/lib/` is the app's; the kit's start at
 * `packages/`. The status rows and caller lists are checked in every file
 * (EVIDENCE above); this reads the facts chunk alone.
 */
const FACTS_CHUNK = /^facts-[\w-]+\.js$/;
const APP_PATH = /["'`]src\/lib\//;

/**
 * Data the maintainers keep, read from kit:gen's own files: a commit subject
 * of any component's history, a dated gap's text. None may appear in any
 * public file. A marker list can miss a new word; the data cannot. The commit
 * subjects exist only on a full clone (see SHAPES for the shallow case); the
 * dated gaps come from the stories and are there on every checkout.
 */
function maintainerData() {
  const gen = join(HERE, "../src/lib/kit/generated");
  const out = [];
  const read = (name) => {
    const f = join(gen, name);
    return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : [];
  };
  for (const r of read("kit-changelog.json"))
    for (const e of r.entries ?? []) out.push(["commit subject", e.subject]);
  for (const c of read("kit-components.json"))
    for (const k of c.knownIssues ?? []) out.push(["known gap", k.what]);
  // 40 characters are enough to be unique and short enough to survive the
  // bundler's escaping; the first 40 of a sentence rarely hold a quote.
  return out
    .filter(([, t]) => typeof t === "string" && t.length >= 40)
    .map(([kind, t]) => [kind, t.slice(0, 40)])
    .filter(([, t]) => !/["'`\\<>&]/.test(t));
}

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

/**
 * The files of the composed site that are not the Atlas's own: the Handbook
 * (handbook/) and the agent index at the root (AGENT_FILES, the c/ and p/
 * pages, kit-atlas.json). A dated known gap is public there (the
 * Handbook's Known gaps block shows it, and kit.json gives it to agents);
 * the Atlas's own bundle has no use for one, so there it is a leak.
 */
const AGENT_INDEX = [...AGENT_FILES, "kit-atlas.json"];
const AGENT_PAGE = /^[cp]\/[^/]+\.md$/;
const notAtlas = (rel) =>
  rel.split(sep)[0] === "handbook" ||
  AGENT_INDEX.includes(rel) ||
  AGENT_PAGE.test(rel.split(sep).join("/"));

const problems = [];
if (!existsSync(DIR)) {
  console.error(`check-atlas-public: ${DIR} is missing: build it first`);
  process.exit(1);
}
const DATA = maintainerData();
let files = 0;
let factsChunks = 0;
for (const file of walk(DIR)) {
  if (BINARY.test(file)) continue;
  files++;
  const rel = relative(DIR, file);
  const atlas = !notAtlas(rel);
  const text = readFileSync(file, "utf8");
  for (const [kind, re] of NAMES) {
    const m = re.exec(text);
    if (m)
      problems.push(
        `${rel}: carries ${kind}  ...${text
          .slice(Math.max(0, m.index - 40), m.index + m[0].length + 40)
          .replace(/\s+/g, " ")}...`,
      );
  }
  // the checks below read the formats the build emits as code and prose
  if (!/\.(?:js|css|html|svg|json|mjs|txt|md)$/.test(file)) continue;
  const near = (m) => {
    const i = text.indexOf(m);
    return text
      .slice(Math.max(0, i - 40), i + m.length + 40)
      .replace(/\s+/g, " ");
  };
  const markers =
    atlas && /\.html$/.test(file) ? [...MARKERS, ...TEXT_MARKERS] : MARKERS;
  for (const m of markers)
    if (text.includes(m))
      problems.push(`${rel}: contains ${JSON.stringify(m)}  ...${near(m)}...`);
  if (/\.(js|mjs|json)$/.test(file))
    for (const [kind, re] of SHAPES)
      if (re.test(text)) problems.push(`${rel}: carries ${kind}`);
  const count = callerCount(text);
  if (count)
    problems.push(`${rel}: carries a caller count  ...${near(count)}...`);
  for (const [kind, re] of EVIDENCE) {
    const m = re.exec(text);
    if (m) problems.push(`${rel}: carries ${kind}  ...${near(m[0])}...`);
  }
  const vendor = VENDOR.test(rel.split(sep).join("/"));
  for (const m of vendor ? [] : text.matchAll(OUTSIDE_PATH))
    if (!ALLOWED_OUTSIDE.some((allowed) => allowed(pathOf(m[1])))) {
      problems.push(
        `${rel}: names a path outside packages/ and apps/docs  ...${near(m[0])}...`,
      );
      break;
    }
  const told = new Set();
  for (const prose of proseOf(file, text))
    for (const [kind, re] of PROSE) {
      const m = told.has(kind) ? null : re.exec(prose);
      if (m && told.add(kind))
        problems.push(
          `${rel}: carries ${kind}  ...${prose
            .slice(Math.max(0, m.index - 40), m.index + m[0].length + 40)
            .replace(/\s+/g, " ")}...`,
        );
    }
  for (const [kind, t] of DATA)
    if ((atlas || kind !== "known gap") && text.includes(t))
      problems.push(`${rel}: carries a ${kind}: ${JSON.stringify(t)}...`);
  if (atlas && FACTS_CHUNK.test(basename(file))) {
    factsChunks++;
    const m = APP_PATH.exec(text);
    if (m)
      problems.push(`${rel}: the facts carry an app path  ...${near(m[0])}...`);
  }
}
// A renamed chunk would make the facts check pass on nothing.
if (files && !factsChunks)
  problems.push(
    "no facts chunk (assets/facts-*.js): the facts check read nothing",
  );
if (!files) {
  console.error(`check-atlas-public: no files under ${DIR}`);
  process.exit(1);
}
if (problems.length) {
  console.error(`check-atlas-public: ${problems.length} problem(s) in ${DIR}`);
  for (const p of problems) console.error("  " + p);
  process.exit(1);
}
console.log(
  `check-atlas-public: ${files} files, no maintainer content` +
    (process.env.ATLAS_PUBLIC_RULES
      ? ` (rules: ${resolve(process.env.ATLAS_PUBLIC_RULES)})`
      : ""),
);
