#!/usr/bin/env node
// The public site carries no maintainer content: maintainer content ships in
// internal builds only.
//
// A `{#if INTERNAL}` hides markup, but a module the page imports still ships:
// the git history of every component and the review findings were once loaded
// by every public visitor (about 0.5 MB, 2026-11-14 review). The public build
// now swaps those modules for empty stand-ins (vite.config.ts `publicStubs`),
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
import { namesSource, privateConfig } from "./private-names.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DIR = resolve(
  process.argv[2] ?? join(HERE, "../storybook-static/atlas-site"),
);

/**
 * Markers that may appear in no file of the public build: the maintainers'
 * own work. The maintainers' names are a prose class below (PROSE), read from
 * the injected list. (The maintainer chapters' markup stays in ComponentPage's
 * chunk, hidden by `{#if INTERNAL}`: the bundler hoists a template and does
 * not drop it. What the page draws is design-pass's "public build" check,
 * which asserts no provenance, history or props chapter exists in the DOM.)
 */
const MARKERS = ["Studio decision"];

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
];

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
const PROSE = [
  ["a bare issue number", /(?<![\w&#/=:.$"'`-])#\d{2,4}(?![\w-])/],
  [
    "a spelled-out issue number",
    // Aurora's own issue, linked by name ("Aurora issue 103"), is public
    /(?<!\bAurora[ \u00a0])\b(?:[Ii]ssues?|PRs?|[Pp]ull requests?)[ \u00a0]+\d{2,5}\b/,
  ],
  [
    "a decision code",
    new RegExp(
      [
        String.raw`\b[CD]\d{1,2}(?: = | )[A-F]\b(?![\w-])`,
        String.raw`\bD\d{1,2}:[ \u00a0]*option[ \u00a0]+[A-F]\b`,
        String.raw`\bdecision[ \u00a0]+D\d{1,2}\b`,
        // in prose: "the D2 focus ring", "Under D5", "(24px inset, D7)", "D3: the info blue"
        String.raw`\bthe\s+D\d{1,2}\s+(?:focus|info|blue|ring|look|neighbour)\b`,
        String.raw`\b[Uu]nder\s+D\d\b`,
        String.raw`,[ \u00a0]+D\d{1,2}\)`,
        String.raw`\bfoundation\s+D\d\b`,
        String.raw`(?:^|[\s(*/!-])D\d{1,2}:\s`,
      ].join("|"),
    ),
  ],
  [
    // an audit's finding or family code: "(S17)", "C05-stacking", "I12 (a)",
    // "R3 + R11", a decision slug with its option, the German ruling jargon
    "a finding code",
    new RegExp(
      [
        String.raw`(?<=\s)\(I\d{1,2}(?:\s*\+\s*I\d{1,2})?\)`,
        String.raw`\bI\d{1,2}(?:\s+\([a-z]\)|\s+—|,\s+second\s+half)`,
        String.raw`\bR\d{1,2}\s*\+\s*R\d{1,2}\b`,
        String.raw`(?<=\s)\(R\d{1,2}\)`,
        String.raw`\bthe\s+R\d\s+pick\b`,
        String.raw`\bsince\s+Q\d\b`,
        String.raw`(?<=\s)\(S\d{2}\b`,
        String.raw`(?<=[\s/])S\d{2}[:),/]`,
        String.raw`\bC\d{2}-[a-z]+`,
        String.raw`\bPool#\d+`,
        String.raw`\bratifiziert\b`,
        String.raw`\bKEBAB-RULING\b`,
        String.raw`\bg\d+-[a-z]+(?:-[a-z]+)+[ \t]+[A-F]\b`,
      ].join("|"),
    ),
  ],
  // in prose: after a space or a bracket, before an option letter or a
  // bracket (a quoted option key in code, `ws("WS-5")`, is not prose)
  [
    "a decision board's id",
    /(?<=[(\s])(?:WS|SI|TF|SV|CS|W2[A-Z])-\d+[a-z]?(?=[ \u00a0]+[A-F]\b|\))/,
  ],
  [
    "a private tool's name",
    new RegExp(
      [
        // by its descriptive name as well as its product name
        String.raw`\b[Dd]ecision[-\s]+tools?\b|\b[Dd]esign\s+[Ss]tudio\b`,
        String.raw`\bAurora\s+Studio\b`,
        String.raw`\b(?:the|in|from|to|by|a|for|on|until)\s+Studio\b(?![ -](?:knobs?|looks?|comparison|exploration|capture))`,
        String.raw`\bStudio['’]s\b`,
        String.raw`\b(?:Handbuch|Handbook)[\s,]+(?:and\s+|und\s+)?Studio\b`,
        String.raw`\bStudio[\s,]+(?:and\s+)?(?:Handbuch|Handbook)\b`,
        String.raw`\bStudio\s+(?:option|only|decision)\b`,
        String.raw`\b[Ss]tudio\s+decision\b`,
        String.raw`\bstudio:pull\b`,
      ].join("|"),
    ),
  ],
  [
    // a section sign and a number with no law after it (`§ 64 AO`, `§ 5 Abs. 1
    // Nr. 9 KStG`) and no standard before it (`W3C WOFF2 §5.1`): a pointer
    // into a private spec ("the airbag (§3.4)", "Flow G §2.6"). The same rule
    // as `section-ref` in the private denylist.
    "a section pointer",
    new RegExp(
      String.raw`(?<!(?:\bWOFF2?|\bRFC\s?\d+|\bISO(?:\/IEC)?\s?\d+(?:-\d+)?|\bWCAG\s?\d(?:\.\d)?|\bv\d+(?:\.\d+)+(?:\s\([^()\n]{1,40}\))?,?)\s*)§{1,2}\s*\d+[a-z]?(?:\.\d+)*(?:\s*[-–]\s*\d+[a-z]?)?(?!\w|\.\d|\s*[-–]\s*\d)(?!(?:\s+(?:Abs\.|Satz|Nr\.|S\.|Alt\.)\s*\d+[a-z]?)*\s+(?:(?:AO|AEAO|EStG|KStG|UStG|GewStG|BGB|HGB|GG|DSGVO|BDSG|SGB\s?[IVX]+)\b|(?:des|der)\s+\S*(?:gesetz|ordnung)\w*))|§[A-Z](?=\d|\s+[A-Z]\d)`,
    ),
  ],
  // a private ticket code: "issue draft AUR-sample-slug", "AUR2-S9-sample", a plan code
  ["a ticket code", /\b[Aa][Uu][Rr]\d*-[A-Za-z0-9][\w-]*|\b[Kk][Ii][Tt]-\d+\b/],
  // a lane of the campaign named as a process label (an article, a label word and
  // the word, or the word and a lane id), title-cased or hyphenated too; a lane
  // with no label word and the repo's test lanes (fast, DB, kit) are quiet
  [
    "a lane label",
    new RegExp(
      String.raw`\b(?:[Tt]he|[Aa]|[Tt]his|[Tt]hat|[Ii]ts|[Tt]heir|[Ee]ach)\s+(?!(?:fast|slow|DB|db|kit|swim|unit|test|px|agent|own|other|same|next|first|second|one|two|three|ten|many|several|both|all|parallel|whole|cross)[\s-])[A-Za-z][\w-]*?(?:\s+|-)[Ll]anes?\b|\b(?!(?:DB|The|A|An|Another|This|That|Each|Every|One|Two|Three|Ten|Many|Several|Both|All|Parallel|Per|Fast|Kit|YOUR|Your|Our)\b)[A-Z][\w-]*\s+[Ll]anes?\b|\b[Ll]anes?\s+[A-Z]{1,3}\d[\w.]*`,
    ),
  ],
  [
    "a process label",
    new RegExp(
      [
        String.raw`\bW\d-[A-F]\b`,
        String.raw`\bW-[A-Z]{2,}(?:-[A-Z]+)*\b`,
        String.raw`\b(?:until|in|removed in|since|carry-over)\s+B\d\b(?!\.\d)`,
        String.raw`\b[AB]\d\s+round\s+\d`,
        String.raw`(?<![\w-])(?:review\s+)?r\d:`,
        String.raw`\bround\s+\d:`,
        String.raw`\b[Rr]uling[- \u00a0]+(?:[A-Z]\d?|\d)\b`,
        String.raw`\b[CD]-\d{1,2}\b`,
        String.raw`\bH[PD]-\d{2}\b`,
        String.raw`\bP\d\.\d\b`,
        String.raw`\b(?:[Ll]essons?|LESSONS?)\s+\d+`,
        String.raw`(?<![\w/.$-])(?:kit|feat|fix|chore|ci|deps|release|phase)\/[a-z0-9]+(?:-[a-z0-9]+)+(?![\w/-]|\.\w)`,
        String.raw`\brun\s+\d{8,}\b`,
        // a phase as a subject, a possessive or a qualifier: "B5 deletes the
        // band", "B1's values", "the F1 hit-area utility", "owner: B3"
        String.raw`\b[ABF]\d['’]s\b`,
        String.raw`\bB\d\s+(?:deletes|moves|removes|retires|turns|changed|folded|owns|moved|stepped|deleted|rewrites)\b`,
        String.raw`\b(?:before|review|[Oo]wner:)\s*B\d\b`,
        String.raw`\b[Rr]ound\s+\d\s+of\s+[AB]\d\b`,
        String.raw`\b[AB]\d\s+(?:critique|carry-over|role\s+layer|RE-PIN|\([a-z]\))`,
        String.raw`,[ \u00a0]+[ABF]\d\)`,
        String.raw`(?<=\s)\([ABF]\d[,:)]`,
        String.raw`\bthe\s+F\d\s+(?!keys?\b)`,
        String.raw`\bkit's\s+F\d\b`,
        String.raw`\bF\d\s+(?:shared|primitives?|hit-area|token)\b`,
        String.raw`\b(?:family|foundation)\s+F\d\b`,
        // a review round with its finding: "review r3", "r4 critique A", "round 1 drew"
        String.raw`\breview\s+r\d\b`,
        String.raw`\b[Rr]\d\s+(?:#\w|K\d|minor|major|blocker|nit|[mMnN]\d|code|critiques?|audit|sweep|rule|ruling|buttons|e-mail|date)\b`,
        String.raw`\bround\s+\d\s+(?:found|had|drew|shipped|painted|targeted|listed|showed)\b`,
        String.raw`\b[Rr]ound\s+\d\s+\(r\d`,
        // a section of a private spec, plan or guideline: "SPEC §10.1", "spec §2.2"
        String.raw`\b(?:SPEC|DESIGN-GUIDELINES|GUIDELINES|[Gg]uidelines|PLAN|REVIEW|COPY-SIGNOFF|ART-DIRECTION)(?:\.md)?\s*§`,
        String.raw`\b(?:[Ss]pec|[Mm]aster(?:\s+plan)?|foundation|frozen|brief|kit|plan)\s+§\s*[\dF.]`,
        // the private mockup folder and its plates
        String.raw`(?<![\w/.$-])_kit/`,
        String.raw`\b[a-z]+-v3\b`,
        // a private commit sha in prose (a third-party pin says "upstream commit")
        String.raw`\b(?:(?<!upstream\s)commit|at|on\s+main)\s+(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,12}\b`,
      ].join("|"),
    ),
  ],
  // a branch slug (also a one-word slug) with its review round, an audit
  // round's code, in any case: "(sample-branch r1)", "audit P3-2", "code m3",
  // "Round 3 (audit"
  [
    "a process label",
    new RegExp(
      [
        String.raw`\([a-z0-9]+(?:[-\/][a-z0-9]+)+,?[\s*#\/]+r\d+\)`,
        String.raw`\([a-z][a-z0-9]{2,}\s+r\d+\)`,
        String.raw`\baudit\s+P\d+-\d+\b`,
        String.raw`\bcode\s+[mn]\d\b`,
        String.raw`\bround\s+\d+\s+\(audit\b`,
      ].join("|"),
      "i",
    ),
  ],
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
 * (handbook/) and the agent index at the root (kit.json, llms*.txt, the c/
 * and p/ pages, kit-atlas.json). A dated known gap is public there (the
 * Handbook's Known gaps block shows it, and kit.json gives it to agents);
 * the Atlas's own bundle has no use for one, so there it is a leak.
 */
const AGENT_INDEX =
  /^(?:kit\.json|kit-atlas\.json|llms(?:-full)?\.txt|[cp]\/[^/]+\.md)$/;
const notAtlas = (rel) =>
  rel.split(sep)[0] === "handbook" ||
  AGENT_INDEX.test(rel.split(sep).join("/"));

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
console.log(`check-atlas-public: ${files} files, no maintainer content`);
