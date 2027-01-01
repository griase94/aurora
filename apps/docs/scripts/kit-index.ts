/**
 * The agent index of the Aurora Handbook: `kit.json`, `llms.txt`,
 * `llms-full.txt`, and the "Choose a component" table, all read from source.
 *
 * Called by `pnpm kit:gen` (apps/docs/scripts/kit-gen.ts). Nothing here is typed by
 * hand: a component's name, status, purpose and import line come from its
 * story's `parameters.kit` and PageHeader; its props, variants and sizes from
 * the component file (TypeScript's own parser over the `<script>` blocks); its
 * "when to use / instead" from chapter 03 of its MDX page; tokens from
 * packages/tokens/src/lib/aurora.css and the Tailwind mapping in
 * packages/tokens/src/lib/tailwind.css (app#660).
 *
 * What it cannot read, it leaves out rather than guesses: a prop type it cannot
 * print is "unknown", a page without chapter 03 has empty lists. The test
 * tests/unit/kit-index.test.ts holds the shape and the coverage (every ui/
 * folder appears).
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { renderModeBlocks } from "../../../packages/tokens/src/lib/generate.js";
import {
  DEPRECATED_ALIASES,
  LOOK_AXES,
  TOKENS,
  token as findToken,
  type LookAxis,
} from "../../../packages/tokens/src/lib/tokens/index.js";
import { basename, dirname, join, posix, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { kebab, pageSlug } from "../src/lib/kit/slug.js";
import {
  exampleFor,
  storyCode,
  type DoDontFact,
  type StoryExample,
} from "./kit-examples.js";
import {
  installSection,
  packageFacts,
  type PackageFacts,
} from "./kit-package.js";
import { publicStatus } from "../src/lib/kit/status-ladder.js";
import {
  HANDBOOK_STORIES,
  INTERNAL_KIT_DIRS,
} from "../.storybook/handbook-stories.js";
import { TITLE_MAP } from "../src/lib/kit/workshop/title-map.js";
import {
  SVELTE_LIB,
  entryFile,
  underEntryRoot,
} from "../../../scripts/aurora-entries.mjs";
import {
  buildPublicMap,
  resolveSpec,
} from "../../../scripts/codemods/aurora-exports.mjs";
import {
  createRewriter,
  rewriteLine,
} from "../../../scripts/codemods/aurora-imports.mjs";
import { publicMarkdown, publicSentence } from "./public-voice.js";
import { appLib } from "./kit-roots.js";
import { CHARTER_PATH, charterReference, charterSections } from "./kit-api.js";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
/** The consuming app's src/lib, read only with KIT_APP_ROOT (kit-roots.ts). */
const APP_LIB = appLib();
const rel = (p: string) => relative(REPO, p).split("\\").join("/");
/**
 * Where stories and pages live: the app's src/lib, Aurora's package (app#659)
 * and the Handbuch's own pages in its docs app (app#663).
 */
const LIB_ROOTS = [
  ...(APP_LIB ? [APP_LIB] : []),
  join(REPO, SVELTE_LIB),
  join(REPO, "apps", "docs", "src", "lib"),
];

/**
 * Files under every lib root, in the order one src/lib held them before the
 * move: by their path inside their lib, so the index reads as it did.
 */
/**
 * Whether the docs Handbuch collects a story or page of this repo path: the
 * globs it builds from (apps/docs/.storybook/handbook-stories.ts, read by its
 * main.ts too). The product's own stories (`src/lib/**`) live in the app's
 * workshop Storybook, so a Handbuch link to one is dead and none is given.
 */
const HANDBOOK_ROOTS = [
  ...new Set(
    HANDBOOK_STORIES.map(
      (g) =>
        relative(
          REPO,
          resolve(REPO, "apps/docs/.storybook", g.split("/**")[0]!),
        )
          .split("\\")
          .join("/") + "/",
    ),
  ),
];
/**
 * The public build (`KIT_PUBLIC=1`) carries no Workshop pages
 * (`INTERNAL_KIT_DIRS`, the same list main.ts reads), so nothing it emits may
 * link one.
 */
const INTERNAL_PREFIXES = INTERNAL_KIT_DIRS.map(
  (d) => `apps/docs/src/lib/kit/${d}/`,
);
export function inHandbook(
  file: string,
  publicBuild = process.env["KIT_PUBLIC"] === "1",
): boolean {
  if (publicBuild && INTERNAL_PREFIXES.some((p) => file.startsWith(p)))
    return false;
  return HANDBOOK_ROOTS.some((r) => file.startsWith(r));
}

/** A file's path inside its lib root (`components/ui/…`, `kit/…`). */
function inLib(p: string): string {
  const root = LIB_ROOTS.find((r) => p.startsWith(r + "/")) ?? "";
  return p.slice(root.length + 1);
}

function libFiles(match: (p: string) => boolean): string[] {
  // Segment by segment, as a depth-first walk of one folder meets them.
  const order = (a: string, b: string) => {
    const x = inLib(a).split("/");
    const y = inLib(b).split("/");
    for (let i = 0; i < Math.min(x.length, y.length); i++)
      if (x[i] !== y[i]) return x[i]! < y[i]! ? -1 : 1;
    return x.length - y.length;
  };
  return LIB_ROOTS.flatMap((root) => walk(root, match)).sort(order);
}

/**
 * A repo path as an app file names it in an import: `$lib/…` inside the
 * app, a path from the routes into Aurora's package (app#659). publicLine then
 * turns a public kit file into its `@aurora/*` entry.
 */
export function asImport(path: string): string {
  if (path.startsWith("src/lib/"))
    return `$lib/${path.slice("src/lib/".length)}`;
  // From a route of the app the line is written for: string math on repo
  // paths, no file of an app is read.
  return posix.relative("src/routes", path);
}

// ── shared helpers ─────────────────────────────────────────────────────────

function walk(dir: string, match: (p: string) => boolean): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full, match));
    else if (match(full)) out.push(full);
  }
  return out;
}

/** Storybook's id rule for a title (storybook/internal/csf `sanitize`). */
export function sanitize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ ’–—―′¿'`~!@#$%^&*()_|+\-=?;:'",.<>{}[\]\\/]/gi, "-")
    .replace(/-+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "");
}

export function docsIdOf(title: string): string {
  return `${title.split("/").map(sanitize).join("-")}--docs`;
}

/** The `<script>` blocks of a .svelte file, joined (module first). */
function scriptOf(file: string): string {
  const text = readFileSync(file, "utf8");
  return [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
    .map((m) => m[1] ?? "")
    .join("\n");
}

function sourceFile(file: string): ts.SourceFile {
  const text = file.endsWith(".svelte")
    ? scriptOf(file)
    : readFileSync(file, "utf8");
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
}

/** One-line, whitespace-collapsed text of a node. */
const flat = (s: string) => s.replace(/\s+/g, " ").trim();

/**
 * A type without its top-level `| undefined`: a callback's own
 * `(s: string | undefined) => void` keeps its parameter type.
 */
export function withoutUndefined(type: string): string {
  const parts: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of type) {
    if ("([{<".includes(ch)) depth++;
    // The `>` of an arrow `=>` closes nothing.
    else if (")]}>".includes(ch) && !(ch === ">" && cur.endsWith("="))) depth--;
    if (ch === "|" && depth === 0) {
      parts.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  parts.push(cur.trim());
  const kept = parts.filter((p) => p && p !== "undefined");
  return kept.length ? kept.join(" | ") : type;
}

/** First sentence of a JSDoc / prose block, without citations. */
export function firstSentence(s: string): string {
  const clean = stripRefs(flat(s));
  // The first [.!?] followed by a space or the end that closes a sentence:
  // not an abbreviation ("e.g.", "i.e.", "z. B.", "etc."), and not inside
  // parentheses. Cutting there left notes ending in "e.g." or "(e.g.".
  // A lone lower-case letter ("a.", "b.") is a list label; a capital one
  // ends a sentence ("Uses variant A. Then …").
  const ABBR_WORD = /\b(?:e\.g|i\.e|etc|vs|ca|bzw|d\.h|u\.a|z\.\s?B|z\.B)\.$/i;
  const ABBR_LETTER = /(?<![\w.])[a-z]\.$/;
  const ABBR = {
    test: (t: string) => ABBR_WORD.test(t) || ABBR_LETTER.test(t),
  };
  let depth = 0;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i]!;
    if (ch === "(") depth += 1;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (
      /[.!?]/.test(ch) &&
      depth === 0 &&
      (i + 1 === clean.length || /\s/.test(clean[i + 1]!))
    ) {
      if (ch === "." && ABBR.test(clean.slice(0, i + 1))) continue;
      return clean.slice(0, i + 1).trim();
    }
  }
  return clean.trim();
}

/**
 * Drop provenance from a sentence: `(button.svelte:155-160)`, `file:line`
 * code spans, PR numbers in parentheses. The index is guidance; provenance
 * lives on the page's chapter 13.
 */
export function stripRefs(s: string): string {
  return s
    .replace(
      /\s*\((?:[^()]*?\.(?:svelte|ts|css|md|mdx)(?::[\d, –-]+)?[^()]*?)\)/g,
      "",
    )
    .replace(/\s*\(#\d+[^)]*\)/g, "")
    .replace(/`[^`]*\.(?:svelte|ts|css|md|mdx):[\d, –-]+`/g, "")
    .replace(/\s+([.,;:])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

// ── stories: titles, kit parameters, import lines ─────────────────────────

export interface StoryFacts {
  file: string;
  title: string;
  docsId: string;
  mdx: string | null;
  /** The meta's tags include "autodocs": Storybook generates a docs page. */
  autodocs: boolean;
  /** The story file's name without `.stories.svelte`. */
  stem: string;
  purpose?: string;
  status?: string;
  lineage?: string;
  source?: string;
  importLine?: string;
  related: string[];
  keyboard: { keys: string; effect: string }[];
  /** `parameters.kit.anatomy`: the numbered parts and the selectors they point at. */
  anatomy: KitPart[];
  /** `parameters.kit.knownIssues`: dated gaps (and notes) the page shows. */
  knownIssues: KitIssue[];
  /** `parameters.kit.tokens`: the custom properties the component reaches for. */
  tokens: string[];
  /** `parameters.kit.slug`: the address of the page's `c/<slug>.md`, when it is not the title's kebab. */
  slug?: string;
  /** The page's do/don't pairs, as a consumer would write them. */
  doDont: DoDontFact[];
}

export interface KitPart {
  n: number;
  label: string;
  selector: string;
}

export interface KitIssue {
  date: string;
  what: string;
  where: string;
  kind: "gap" | "note";
}

/**
 * A property key in a story's source: `key:` or the JSON-style `"key":`
 * (several stories write their kit object that way).
 */
function keyRe(key: string): string {
  return `(?:["']${key}["']|\\b${key})\\s*:`;
}

function stringField(text: string, key: string): string | undefined {
  // `key: "…"`, possibly on the next line, possibly `"…" + "…"`.
  const m = new RegExp(
    `${keyRe(key)}\\s*((?:(?:"(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*'|\`[^\`]*\`)\\s*\\+?\\s*)+)`,
  ).exec(text);
  if (!m?.[1]) return undefined;
  const parts = [
    ...m[1].matchAll(/"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|`([^`]*)`/g),
  ].map((p) => p[1] ?? p[2] ?? p[3] ?? "");
  return flat(parts.join("").replace(/\\(["'\\])/g, "$1"));
}

/** Every `.stories.svelte` under src/lib and Aurora's package, with what its source states. */
export function storyFacts(): StoryFacts[] {
  const out: StoryFacts[] = [];
  for (const file of libFiles((p) => p.endsWith(".stories.svelte"))) {
    const text = readFileSync(file, "utf8");
    // The title ends at its own closing quote: "Workshop/Do and Don't" holds
    // an apostrophe, and cutting at it broke the page's docs id.
    const t =
      /defineMeta\(\s*\{[\s\S]*?\btitle:\s*(["'`])((?:(?!\1)[^\\\n])+)\1/.exec(
        text,
      );
    if (!t?.[2]) continue;
    const title = t[2];
    const stem = basename(file, ".stories.svelte");
    const metaAt = text.search(/defineMeta\(\s*\{/);
    const metaBody =
      metaAt >= 0 ? balanced(text, text.indexOf("{", metaAt), "{", "}") : "";
    const autodocs = /\btags\s*:\s*\[[^\]]*["'`]autodocs["'`]/.test(
      metaBody.replace(/\/\/[^\n]*/g, ""),
    );
    const mdxPath = join(dirname(file), `${stem}.mdx`);
    const kitAt = text.search(/\bkit\s*(?::\s*KitParameters\s*)?=\s*\{/);
    const kitText = kitAt >= 0 ? text.slice(kitAt) : "";
    // The kit object alone, so a later object in the file never lends it a field.
    const kitBody =
      kitAt >= 0 ? balanced(text, text.indexOf("{", kitAt), "{", "}") : "";

    // Import line: the IMPORT_LINE constant, else a literal at the
    // PageHeader. Comments are dropped first: several files explain the
    // attribute form in a comment ("importLine=\"import { X } from …\"").
    const code = text
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/<!--[\s\S]*?-->/g, "");
    let importLine: string | undefined;
    const c = /\bIMPORT_LINE\s*=\s*(?:'([^']+)'|"([^"]+)"|`([^`]+)`)/.exec(
      code,
    );
    if (c) importLine = c[1] ?? c[2] ?? c[3];
    if (!importLine || !/^import\s/.test(importLine)) {
      const lit =
        /importLine=(?:"([^"]+)"|\{\s*'([^']+)'\s*\}|\{\s*"([^"]+)"\s*\}|\{\s*`([^`]+)`\s*\})/.exec(
          code,
        );
      if (lit) importLine = lit[1] ?? lit[2] ?? lit[3] ?? lit[4];
    }
    // The kit object's own `importLine: '…'` (a family writes `import * as
    // Dialog from …`; deriving it would print the Root alone, which has no
    // `.Content`).
    if (!importLine || !/^import\s/.test(importLine)) {
      const own = kitBody ? stringField(kitBody, "importLine") : undefined;
      if (own && /^import\s/.test(own)) importLine = own;
    }
    // An attribute-form line was written with entities for its quotes
    // (`importLine="import X from &quot;…&quot;;"`); the index carries the
    // line as code, never as HTML (app#646).
    if (importLine) importLine = decodeEntities(importLine);
    if (importLine?.includes("…")) importLine = undefined;
    if (importLine && !/^import\s/.test(importLine)) importLine = undefined;

    const keyboard: StoryFacts["keyboard"] = [];
    const km = new RegExp(`${keyRe("keymap")}\\s*\\[`).exec(kitText);
    if (km) {
      const body = balanced(kitText, km.index + km[0].length - 1, "[", "]");
      for (const entry of objects(body)) {
        const keys = stringField(entry, "keys");
        const effect = stringField(entry, "effect");
        if (keys && effect) keyboard.push({ keys, effect });
      }
    }
    const related: string[] = [];
    const rm = new RegExp(`${keyRe("related")}\\s*\\[([^\\]]*)\\]`).exec(
      kitText,
    );
    if (rm?.[1]) {
      for (const r of rm[1].matchAll(/["'`]([^"'`]+)["'`]/g))
        related.push(r[1]!);
    }

    const arrayIn = (key: string): string[] => {
      const m = new RegExp(`${keyRe(key)}\\s*\\[`).exec(kitBody);
      return m
        ? objects(balanced(kitBody, m.index + m[0].length - 1, "[", "]"))
        : [];
    };
    const anatomy: KitPart[] = arrayIn("anatomy").flatMap((o) => {
      const n = Number(new RegExp(`${keyRe("n")}\\s*(\\d+)`).exec(o)?.[1]);
      const label = stringField(o, "label");
      const selector = stringField(o, "selector");
      return n && label && selector ? [{ n, label, selector }] : [];
    });
    const knownIssues: KitIssue[] = arrayIn("knownIssues").flatMap((o) => {
      const date = stringField(o, "date");
      const what = stringField(o, "what");
      if (!date || !what) return [];
      return [
        {
          date,
          what,
          where: stringField(o, "where") ?? "",
          kind: stringField(o, "kind") === "note" ? "note" : "gap",
        } as const,
      ];
    });
    const tokens: string[] = [];
    const tm = new RegExp(`${keyRe("tokens")}\\s*\\[([^\\]]*)\\]`).exec(
      kitBody,
    );
    if (tm?.[1]) {
      for (const t of tm[1].matchAll(/["'`](--[a-z0-9-]+)["'`]/g))
        tokens.push(t[1]!);
    }

    out.push({
      file: rel(file),
      title,
      docsId: docsIdOf(title),
      mdx: existsSync(mdxPath) ? rel(mdxPath) : null,
      autodocs,
      stem,
      purpose: kitText ? stringField(kitText, "purpose") : undefined,
      status: kitText ? stringField(kitText, "status") : undefined,
      lineage: kitText ? stringField(kitText, "lineage") : undefined,
      slug: kitBody ? stringField(kitBody, "slug") : undefined,
      source: kitText ? stringField(kitText, "source") : undefined,
      importLine,
      related,
      keyboard,
      anatomy,
      knownIssues,
      tokens,
      doDont: storyCode(text, (line) => publicLine(line, rel(file))).doDont,
    });
  }
  return out.sort((a, b) => a.title.localeCompare(b.title));
}

/** The text between the bracket at `from` and its partner (exclusive). */
function balanced(text: string, from: number, open: string, close: string) {
  let depth = 0;
  for (let i = from; i < text.length; i += 1) {
    if (text[i] === open) depth += 1;
    else if (text[i] === close) {
      depth -= 1;
      if (depth === 0) return text.slice(from + 1, i);
    }
  }
  return "";
}

/** Top-level `{ … }` entries of an array body. */
function objects(body: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let from = -1;
  for (let i = 0; i < body.length; i += 1) {
    if (body[i] === "{") {
      if (depth === 0) from = i;
      depth += 1;
    } else if (body[i] === "}") {
      depth -= 1;
      if (depth === 0 && from >= 0) out.push(body.slice(from, i + 1));
    }
  }
  return out;
}

// ── MDX: "When to use" and prose ───────────────────────────────────────────

export interface WhenToUse {
  yes: string[];
  no: string[];
  instead: { when: string; use: string }[];
  /** Questions about the use case that decide for or against the component. */
  ask: { question: string; decides: string }[];
  /** Search words that are not in the component's name. */
  alsoCalled: string[];
}

/** The chapter's five block headings; any other bold line is a problem. */
const BLOCKS = {
  Yes: "yes",
  No: "no",
  Instead: "instead",
  "Ask first": "ask",
  "Also called": "alsoCalled",
} as const satisfies Record<string, keyof WhenToUse>;
type BlockName = keyof typeof BLOCKS;
const BLOCK_HEAD = new RegExp(
  `^\\*\\*(${Object.keys(BLOCKS).join("|")})\\*\\*\\s*[:—–-]?\\s*(.*)$`,
);

/**
 * Where a JSX block tag that opens at `from` ends: after its `/>`, or after its
 * closing tag. Quotes and `{ … }` in the attributes are read over, so a `>` in
 * an arrow function does not end the tag.
 */
function jsxBlockEnd(text: string, from: number, tag: string): number {
  let depth = 0;
  let quote = "";
  for (let i = from; i < text.length; i += 1) {
    const ch = text[i]!;
    if (quote) {
      if (ch === quote) quote = "";
    } else if (ch === '"' || ch === "'" || ch === "`") quote = ch;
    else if (ch === "{") depth += 1;
    else if (ch === "}") depth -= 1;
    else if (ch === ">" && depth === 0) {
      if (text[i - 1] === "/") return i + 1;
      const close = text.indexOf(`</${tag}>`, i);
      return close < 0 ? i + 1 : close + tag.length + 3;
    }
  }
  return text.length;
}

/**
 * The part of the "When to use" chapter that holds its blocks, or null when the
 * page has no such chapter. The chapter's number differs from page to page and
 * may be missing; it runs to the next `## `. A deeper heading ends the blocks:
 * what follows it is the page's prose. Code fences, comments and JSX blocks
 * (`<Canvas … />`) are skipped wherever they stand, and never end the chapter.
 */
function whenChapter(mdx: string): string | null {
  // Fences first: a `## ` inside one is code, not the next chapter.
  const text = mdx.replace(
    /^[ \t]*(```+|~~~+)[^\n]*\n[\s\S]*?^[ \t]*\1[ \t]*$/gm,
    "",
  );
  const m =
    /^## (?:\d{1,2} )?When to use[ \t]*$([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(
      text,
    );
  if (!m) return null;
  let body = m[1]!.replace(/^[ \t]*\{\/\*[\s\S]*?\*\/\}/gm, "");
  const open = /^[ \t]*<([A-Z][\w.]*)/m;
  for (let tag = open.exec(body); tag; tag = open.exec(body)) {
    const start = tag.index + tag[0].length;
    body = `${body.slice(0, tag.index)}\n${body.slice(jsxBlockEnd(body, start, tag[1]!))}`;
  }
  return body.split(/^#{3,6} /m)[0]!;
}

/**
 * The text with its code spans and Markdown link targets overwritten at their
 * length: a mark found in the result is punctuation of the sentence, and its
 * position is the text's own.
 */
function proseOnly(text: string): string {
  const cover = (s: string) => "x".repeat(s.length);
  return text
    .replace(/(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g, cover)
    .replace(/\]\([^()]*(?:\([^()]*\)[^()]*)*\)/g, cover);
}

/** The chapter's blocks and what is wrong with them, read in one pass. */
function parseWhen(mdx: string): { when: WhenToUse; problems: string[] } {
  const when: WhenToUse = {
    yes: [],
    no: [],
    instead: [],
    ask: [],
    alsoCalled: [],
  };
  const problems: string[] = [];
  const seen = new Set<BlockName>();
  let block = null as BlockName | null;
  // After an unknown lead, which is reported once, its content stays silent.
  let unknownLead = false;
  let current = "";
  // What `current` began with; a line that follows directly continues it.
  let from = null as "lead" | "bullet" | "paragraph" | null;
  const flush = () => {
    const text = flat(mdxToMarkdown(current));
    const paragraph = from === "paragraph";
    current = "";
    from = null;
    if (!text) return;
    const start = stripRefs(text).slice(0, 80);
    if (!block) {
      if (!unknownLead)
        problems.push(`text outside a block (it is not read): "${start}"`);
      return;
    }
    const key = BLOCKS[block];
    // "Also called" is a comma list, which may be written as a paragraph.
    if (paragraph && key !== "alsoCalled")
      problems.push(
        `paragraph inside "**${block}**" (bullets only; prose goes under a "### " heading): "${start}"`,
      );
    if (key === "instead") {
      const parts: string[] = [];
      let at = 0;
      for (const m of proseOnly(text).matchAll(/;\s+(?=[^;]*→)/g)) {
        parts.push(text.slice(at, m.index));
        at = m.index + m[0].length;
      }
      parts.push(text.slice(at));
      for (const part of parts) {
        const arrow = proseOnly(part).indexOf("→");
        if (arrow >= 0) {
          when.instead.push({
            when: stripRefs(
              part.slice(0, arrow).replace(/^[-–—:]\s*/, ""),
            ).replace(/[.;,]$/, ""),
            use: stripRefs(part.slice(arrow + 1)),
          });
        } else {
          when.instead.push({ when: "", use: stripRefs(part) });
        }
      }
    } else if (key === "ask") {
      const row = stripRefs(text);
      const prose = proseOnly(row);
      if (prose.includes("→"))
        problems.push(
          `"Ask first" asks, it does not send anywhere ("→" belongs in "Instead"): "${row}"`,
        );
      const mark = prose.indexOf("?");
      if (mark < 0) {
        problems.push(`"Ask first" bullet without a question mark: "${row}"`);
        return;
      }
      const question = row.slice(0, mark + 1).trim();
      const decides = row.slice(mark + 1).trim();
      if (!decides)
        problems.push(
          `"Ask first" bullet does not say what the answer decides: "${row}"`,
        );
      when.ask.push({ question, decides });
    } else if (key === "alsoCalled") {
      // The full stop that ends the list is not part of its last word.
      for (const word of stripRefs(text).replace(/\.$/, "").split(",")) {
        const w = word.trim();
        if (w && !when.alsoCalled.includes(w)) when.alsoCalled.push(w);
      }
    } else {
      when[key].push(stripRefs(text));
    }
  };
  for (const raw of (whenChapter(mdx) ?? "").split("\n")) {
    const line = raw.trim();
    const head = BLOCK_HEAD.exec(line);
    if (head) {
      flush();
      block = head[1] as BlockName;
      if (seen.has(block)) problems.push(`block "**${block}**" appears twice`);
      seen.add(block);
      unknownLead = false;
      from = "lead";
      current = head[2] ?? "";
      continue;
    }
    const unknown = /^(\*\*(?:(?!\*\*).)+\*\*)\s*[:—–-]?$/.exec(line);
    if (unknown) {
      // Its bullets belong to no block: they never join the one before.
      flush();
      block = null;
      unknownLead = true;
      problems.push(`unknown block "${unknown[1]}"`);
      continue;
    }
    if (block && line.startsWith("|")) {
      flush();
      problems.push(
        `table row inside "**${block}**" (put the table under a "### " heading): "${line}"`,
      );
      continue;
    }
    if (/^- /.test(line)) {
      flush();
      from = "bullet";
      current = line.slice(2);
      continue;
    }
    if (line === "") {
      flush();
      continue;
    }
    from ??= "paragraph";
    current += ` ${line}`;
  }
  flush();
  return { when, problems };
}

/** The "When to use" chapter of a component page, split into its blocks. */
export function whenToUse(mdx: string): WhenToUse {
  return parseWhen(mdx).when;
}

/**
 * What the chapter holds that `whenToUse` cannot read as meant, one line per
 * problem; empty when it is clean (or the page has no such chapter).
 * tests/unit/kit-catalog.test.ts holds every page to an empty list, but for the
 * older prose its `KNOWN` map names.
 */
export function chapterProblems(mdx: string): string[] {
  return parseWhen(mdx).problems;
}

/**
 * The MDX prose with imports, Meta and block tags removed. A fenced code block
 * is kept as it stands: an `import` line inside one is the example, not the page's.
 */
/**
 * MDX's own syntax, as Markdown: a JSX comment (a slash-star comment in braces) goes, a link written as
 * JSX (`<a href><code><span>x</span></code></a>`) becomes `[`x`](href)`, an
 * `<code>` becomes a code span, and any other element tag goes with its
 * attributes (`className=`, `style={{ … }}`) while its text stays. Inline code
 * is left alone (`<Button>` in a sentence is a name, not a tag).
 */
export function mdxToMarkdown(text: string): string {
  return (
    text
      .split(/(`[^`\n]*`)/)
      .map((part, i) =>
        i % 2 === 1
          ? part
          : part
              .replace(/\{\/\*[\s\S]*?\*\/\}[ \t]*\n?/g, "")
              .replace(
                /<a\b[^>]*?\bhref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/g,
                (_m, href: string, inner: string) => {
                  const label = inner.replace(/<[^>]+>/g, "").trim();
                  return `[\`${label}\`](${href})`.replace("[``]", "[link]");
                },
              )
              .replace(/<code>([\s\S]*?)<\/code>/g, (_m, c: string) => {
                const t = c.replace(/<[^>]+>/g, "");
                return `\`${t}\``;
              })
              .replace(
                /<\/?(?:div|span|p|section|figure|figcaption|br)\b[^>]*>/g,
                "",
              ),
      )
      .join("")
      // A line the stripped tags left blank.
      .replace(/^[ \t]+$/gm, "")
  );
}

/**
 * `<KitInternalOnly>` and `<KitMaintainer>` wrap what only the internal build
 * shows: a public file drops the element with
 * its content, an internal one keeps the content without the tags.
 */
export function withoutMaintainerTags(
  mdx: string,
  publicBuild: boolean,
): string {
  return mdx.replace(
    /<(KitInternalOnly|KitMaintainer)\b[^>]*?(?:\/>|>([\s\S]*?)<\/\1>)/g,
    (_m, _tag: string, inner: string | undefined) =>
      publicBuild ? "" : (inner ?? ""),
  );
}

export function prose(mdx: string, publicBuild = false): string {
  const text = withoutMaintainerTags(mdx, publicBuild)
    .split(/(^```[^\n]*\n[\s\S]*?^```[ \t]*$)/m)
    .map((chunk, i) =>
      i % 2 === 1
        ? chunk
        : mdxToMarkdown(chunk)
            // An import may span lines once Prettier wraps a long name list.
            .replace(/^import\b[^;]*?\bfrom\s+["'][^"']+["'];?[ \t]*$/gm, "")
            .replace(/<Meta\b[^>]*\/>/g, "")
            .replace(
              /<(Canvas|Controls|ArgTypes|Source|Story|Primary|Stories|Kit[A-Z]\w*)\b[^>]*\/>/g,
              "",
            ),
    )
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return publicBuild ? publicMarkdown(text).trim() : text;
}

// ── component source: props, variants, sizes ──────────────────────────────

/**
 * What a prop every element takes means, for the one that has no JSDoc of its
 * own: these say the same thing on every component, so they are typed
 * once here, not 80 times in 60 files. A prop with a JSDoc never reads this.
 */
const PASSTHROUGH_DOCS: Record<string, string> = {
  class: "Extra classes merged onto the root element.",
  "data-testid": "A test hook, set on the root element.",
  ref: "A bindable reference to the root element.",
  children: "The content, as a snippet.",
  id: "The element's id.",
  portalProps:
    "Props for the portal that mounts the overlay, such as `to` for another container.",
  // The native attributes a component forwards to its element unchanged.
  disabled: "Disables the control: it keeps its place and takes no input.",
  required:
    "Marks the field required, for the browser and for assistive technology.",
  readonly: "The value shows and can be selected, but not edited.",
  placeholder: "Hint text while the field is empty.",
  "aria-label": "The accessible name, when no visible label names it.",
  ariaLabel: "The accessible name, when no visible label names it.",
  "aria-labelledby": "The id of the element that names this one.",
  "aria-invalid": "Marks the value as invalid for assistive technology.",
  "aria-describedby": "The id of the hint or error that describes this one.",
  href: "Makes it a link to this address, so it renders an `<a>`.",
  onclick: "Called when it is activated.",
  files: 'The selected files, for `type="file"`; bindable.',
  "data-slot":
    "Overrides the element's `data-slot` hook, for styling and tests.",
  role: "The ARIA role, when the default is not the one you need.",
  enterkeyhint: "The label a touch keyboard shows on its Enter key.",
  inputmode: "Which touch keyboard the browser shows.",
  autocomplete:
    "The HTML `autocomplete` token, so a browser offers the right saved value.",
  autocapitalize: "How a touch keyboard capitalizes what is typed.",
  describedBy:
    "The id of the hint or error that describes the field: pass the `describedBy` that FieldGroup hands to its children.",
  invalid:
    "Whether the field shows a problem: pass the `invalid` that FieldGroup hands to its children.",
  value: "The current value; bind it with `bind:value`.",
  type: 'The native `type` of the `<button>`. It defaults to `"button"`, so inside a `<form>` it does not submit: pass `type="submit"` on the one that should.',
  open: "Whether it is open; bind it with `bind:open`.",
  sideOffset: "The gap in pixels between the trigger and the surface.",
  align:
    "How the surface lines up with the trigger along the edge it opens on: `start`, `center` or `end`.",
  collisionPadding:
    "The space in pixels kept between the surface and the viewport edge.",
  richColors: "Tints each toast by its type (success, error, warning, info).",
};

/** Props every component takes the same way: never promoted into a table on their own. */
export const UNIVERSAL_PROPS = new Set(["ref", "class", "children"]);

/**
 * The element a type from `svelte/elements` stands for: `HTMLButtonAttributes`
 * is a `<button>`, `HTMLAttributes<HTMLDivElement>` a `<div>`. Anything else
 * (a bits-ui type, a local one) is not an element type.
 */
export function elementOfAttributes(name: string, arg?: string): string | null {
  const m = /^HTML(\w+)Attributes$/.exec(name);
  if (m) return m[1]!.toLowerCase() === "anchor" ? "a" : m[1]!.toLowerCase();
  if (name !== "HTMLAttributes") return null;
  const el = /^HTML(\w*?)Element$/.exec(arg ?? "")?.[1] ?? "";
  const tag: Record<string, string> = {
    Div: "div",
    Span: "span",
    Label: "label",
    Paragraph: "p",
    Heading: "h1",
    List: "ul",
    UList: "ul",
    OList: "ol",
    LI: "li",
    Table: "table",
    Form: "form",
    Image: "img",
    Fieldset: "fieldset",
    Legend: "legend",
  };
  return tag[el] ?? "div";
}

/** The type a promoted passthrough prop prints: what the element's own attribute takes. */
export function promotedType(
  name: string,
  elements: string[],
  shown?: string,
): string {
  if (name === "value")
    return elements.includes("select")
      ? "any"
      : elements.some((e) => e === "input" || e === "textarea")
        ? "string | number | readonly string[] | null"
        : "string";
  if (name === "open") return "boolean";
  if (name === "align" || name === "side")
    return name === "align"
      ? '"start" | "center" | "end"'
      : '"top" | "right" | "bottom" | "left"';
  if (name === "type")
    return elements.includes("button")
      ? '"button" | "submit" | "reset"'
      : "string";
  if (name === "href") return "string";
  // The rest read their type off the default they are given.
  if (shown === "true" || shown === "false") return "boolean";
  if (shown && /^-?\d+(\.\d+)?$/.test(shown)) return "number";
  if (shown?.startsWith('"')) return "string";
  return "unknown";
}

/** `<select>`, or `<button>` and `<a>`: the elements a component takes every attribute of. */
export function inheritsLine(elements: string[] | undefined): string | null {
  if (!elements?.length) return null;
  const tags = elements.map((e) => `\`<${e}>\``);
  const list =
    tags.length > 1
      ? `${tags.slice(0, -1).join(", ")} and ${tags[tags.length - 1]}`
      : tags[0]!;
  return `Also takes every ${list} attribute (\`onclick\`, \`aria-*\`, \`data-*\`, ...), forwarded to the element.`;
}

/** What a `@deprecated` tag says, as a row reads it: "Deprecated: use `value`." keeps the replacement. */
export function deprecatedNote(reason: string): string {
  const r = flat(reason);
  if (!r) return "Deprecated.";
  return /^use\b/i.test(r)
    ? `Deprecated: ${r.charAt(0).toLowerCase()}${r.slice(1)}`
    : `Deprecated. ${r}`;
}

/** The longest description a row keeps; more sentences are never added past it. */
const DESCRIPTION_MAX = 360;
/** A first sentence shorter than this ("ISO 4217.", "The verb.") says too little alone. */
const TOO_SHORT = 20;

/**
 * A prop's note from its JSDoc: the first sentence, plus the next while the
 * first says too little (a lone tag like `$bindable`, "ISO 4217.") or while
 * the prop has a value list and a later sentence names a value the note has
 * not (`md` (default): … `sm`: … `field`: …, so SegmentedControl's size keeps
 * all three). Never past DESCRIPTION_MAX, never into a second paragraph.
 */
export function describeParagraph(docs: string, values?: string[]): string {
  const para = docs.trim().split(/\n\s*\n/)[0] ?? "";
  let rest = stripRefs(flat(para));
  let out = firstSentence(rest);
  rest = rest.slice(out.length).trim();
  const named = (text: string, v: string) => text.includes(`\`${v}\``);
  while (rest) {
    const next = firstSentence(rest);
    const short = out.length < TOO_SHORT || /^`?\$\w+`?[.:]?$/.test(out);
    const listing =
      !!values &&
      values.length > 1 &&
      values.some((v) => !named(out, v)) &&
      values.some((v) => named(next, v));
    // A value list may run longer: a note that names three of five values is a stale one.
    const cap = listing ? DESCRIPTION_MAX + 200 : DESCRIPTION_MAX;
    if (!(short || listing) || `${out} ${next}`.length > cap) break;
    out = `${out} ${next}`;
    rest = rest.slice(next.length).trim();
  }
  return out;
}

/** The auto-built value list a prop without JSDoc gets: a fallback, not a description. */
export const VALUE_LIST_ONLY = /^One of `[^`]+`(?:, `[^`]+`)*\.?$/;

/**
 * A prop's description: its JSDoc's first paragraph, else the shared line for
 * a passthrough, else the value list an enum already has (never typed twice,
 * so it cannot go stale: Button's `variant` listed six of nine values by hand).
 */
function describe(
  name: string,
  docs: string | undefined,
  values: string[] | undefined,
): string | undefined {
  if (docs?.trim()) return describeParagraph(docs, values);
  const shared = PASSTHROUGH_DOCS[name];
  if (shared) return shared;
  if (values?.length && values.length <= 12)
    return `One of ${values.map((v) => `\`${v}\``).join(", ")}.`;
  return undefined;
}

export interface PropFacts {
  name: string;
  type: string;
  required: boolean;
  /** Required by the type, yet given a default in the destructuring: a kit gap. */
  defaultedRequired?: boolean;
  default?: string;
  /** Declared with `$bindable()`: the caller may `bind:` it. */
  bindable?: boolean;
  /**
   * Not in the props type's own members: the destructuring gives it a
   * default or `$bindable()` and the element's attributes supply the type.
   */
  passthrough?: boolean;
  values?: string[];
  /** Old names that still resolve, alias → canonical value (never valid in new code). */
  deprecatedValues?: Record<string, string>;
  description?: string;
  /**
   * A Studio exploration knob (`@studio` in the JSDoc): a decided or
   * still-open option that the Handbook flip to compare. It
   * is not API a consumer should reason about, so the public build leaves it
   * out of kit.json, llms-full.txt and c/<slug>.md.
   */
  studio?: boolean;
}

export interface SourceFacts {
  props: PropFacts[];
  variants: string[];
  sizes: string[];
  /** Every variant axis of the tv() call, by key: the canonical values only. */
  axes: Record<string, string[]>;
  /** Per axis, the deprecated aliases that still resolve (alias → canonical). */
  deprecatedAxes?: Record<string, Record<string, string>>;
  /**
   * The type `$props()` is annotated with, when its members could not be
   * listed (a bits-ui or HTML attribute type from outside the file).
   */
  propsType?: string;
  /** The elements whose attributes the props type spreads (`select`, `button`, `a`). */
  inherits?: string[];
}

/** The object literals an axis initializer stands for (a literal, a const, or a call over consts). */
function axisObjects(
  sf: ts.SourceFile,
  init: ts.Expression,
): ts.ObjectLiteralExpression[] {
  let e = init;
  while (
    ts.isAsExpression(e) ||
    ts.isSatisfiesExpression(e) ||
    ts.isParenthesizedExpression(e)
  )
    e = e.expression;
  if (ts.isObjectLiteralExpression(e)) return [e];
  if (ts.isIdentifier(e)) {
    let found: ts.Expression | undefined;
    const find = (n: ts.Node) => {
      if (
        ts.isVariableDeclaration(n) &&
        ts.isIdentifier(n.name) &&
        n.name.text === e.getText(sf) &&
        n.initializer
      )
        found = n.initializer;
      else ts.forEachChild(n, find);
    };
    find(sf);
    return found ? axisObjects(sf, found) : [];
  }
  // A call over consts (Button's `withAliases(VARIANT, ALIASES)`): the first
  // argument holds the canonical values; the rest are alias maps, read by
  // axisAliases and never listed as values.
  if (ts.isCallExpression(e) && e.arguments[0])
    return axisObjects(sf, e.arguments[0]);
  return [];
}

/** The alias maps a `withAliases(CANON, ALIASES)` axis carries: alias → canonical. */
function axisAliases(
  sf: ts.SourceFile,
  init: ts.Expression,
): Record<string, string> {
  let e = init;
  while (
    ts.isAsExpression(e) ||
    ts.isSatisfiesExpression(e) ||
    ts.isParenthesizedExpression(e)
  )
    e = e.expression;
  const out: Record<string, string> = {};
  if (!ts.isCallExpression(e)) return out;
  for (const arg of e.arguments.slice(1))
    for (const o of axisObjects(sf, arg))
      for (const p of o.properties)
        if (ts.isPropertyAssignment(p) && ts.isStringLiteral(p.initializer))
          out[p.name.getText(sf).replace(/["']/g, "")] = p.initializer.text;
  return out;
}

/** Keys of each variant axis in a `tv({ variants: { … } })` call. */
function tvAxes(sf: ts.SourceFile): {
  axes: Record<string, string[]>;
  deprecated: Record<string, Record<string, string>>;
} {
  const axes: Record<string, string[]> = {};
  const deprecated: Record<string, Record<string, string>> = {};
  // The public axes a component publishes beside its tv() call
  // (`buttonVariants = Object.assign(fn, { variants: { variant, tone, size } })`)
  // win over the internal ones: Button's tv() keys a private `look`.
  const published: Record<string, string[]> = {};
  const visit = (node: ts.Node) => {
    const isTv =
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "tv";
    const isAssign =
      ts.isCallExpression(node) &&
      node.expression.getText(sf) === "Object.assign";
    const options =
      isTv && ts.isCallExpression(node)
        ? [node.arguments[0]]
        : isAssign && ts.isCallExpression(node)
          ? node.arguments.slice(1)
          : [];
    for (const arg of options) {
      if (!arg || !ts.isObjectLiteralExpression(arg)) continue;
      const into = isAssign ? published : axes;
      for (const p of arg.properties) {
        if (
          ts.isPropertyAssignment(p) &&
          p.name.getText(sf) === "variants" &&
          ts.isObjectLiteralExpression(p.initializer)
        ) {
          for (const axis of p.initializer.properties) {
            if (!ts.isPropertyAssignment(axis)) continue;
            // An axis is an object literal, or a const in the same file that
            // holds one (Button's `withAliases(VARIANT, ALIASES)`: the
            // canonical names are the values, the aliases are listed apart
            // as deprecated, so an agent never picks one as valid).
            const objects = axisObjects(sf, axis.initializer);
            if (!objects.length) continue;
            const key = axis.name.getText(sf).replace(/["']/g, "");
            const old = axisAliases(sf, axis.initializer);
            if (Object.keys(old).length) deprecated[key] ??= old;
            into[key] ??= objects
              .flatMap((o) =>
                o.properties.map(
                  (k) => k.name?.getText(sf).replace(/["']/g, "") ?? "",
                ),
              )
              .filter(Boolean);
          }
        }
      }
    }
    // A deprecated alias table (`BUTTON_VARIANT_ALIASES`, `BUTTON_SIZE_ALIASES`):
    // old name → the value it renders, or `[variant, tone]` for a pair.
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      ts.getJSDocDeprecatedTag(node.parent.parent)
    ) {
      const m = /^[A-Z]+_([A-Z]+)_ALIASES$/.exec(node.name.text);
      const [o] = m ? axisObjects(sf, node.initializer) : [];
      if (m && o) {
        const map: Record<string, string> = {};
        for (const p of o.properties) {
          if (!ts.isPropertyAssignment(p)) continue;
          const name = p.name.getText(sf).replace(/["']/g, "");
          const v = p.initializer;
          if (ts.isStringLiteral(v)) map[name] = v.text;
          else if (ts.isArrayLiteralExpression(v)) {
            const [e, t] = v.elements.map((x) =>
              ts.isStringLiteral(x) ? x.text : "",
            );
            map[name] = !t || t === "neutral" ? e! : `${e} tone="${t}"`;
          }
        }
        deprecated[m[1]!.toLowerCase()] = map;
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return { axes: { ...axes, ...published }, deprecated };
}

/** The file a relative or `$lib/` import names (a .ts, an index, a .svelte), or null. */
function moduleFile(spec: string, from: string): string | null {
  const base = spec.startsWith("$lib/")
    ? APP_LIB && join(APP_LIB, spec.slice(5))
    : spec.startsWith(".")
      ? resolve(dirname(from), spec)
      : null;
  if (!base) return null;
  const stem = base.replace(/\.(js|ts)$/, "");
  for (const cand of [stem + ".ts", base, stem + "/index.ts", stem + ".svelte"])
    if (existsSync(cand) && statSync(cand).isFile()) return cand;
  return null;
}

/** Each name a file imports: the file it comes from and the name it has there. */
function importsOf(
  sf: ts.SourceFile,
  file: string,
): Map<string, { file: string; imported: string }> {
  const out = new Map<string, { file: string; imported: string }>();
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier))
      continue;
    const named = st.importClause?.namedBindings;
    if (!named || !ts.isNamedImports(named)) continue;
    const target = moduleFile(st.moduleSpecifier.text, file);
    if (!target) continue;
    for (const e of named.elements)
      out.set(e.name.text, {
        file: target,
        imported: (e.propertyName ?? e.name).text,
      });
  }
  return out;
}

/** Does the file declare `name` at the top level (a constant, a type or an interface)? */
function declares(sf: ts.SourceFile, name: string): boolean {
  return sf.statements.some(
    (st) =>
      ((ts.isTypeAliasDeclaration(st) || ts.isInterfaceDeclaration(st)) &&
        st.name.text === name) ||
      (ts.isVariableStatement(st) &&
        st.declarationList.declarations.some(
          (d) => ts.isIdentifier(d.name) && d.name.text === name,
        )),
  );
}

/**
 * The file that declares `name`, following `export { x } from` and
 * `export * from` (CONTINUATION reaches knobs.ts through two of them).
 */
export function findDeclaring(
  file: string,
  name: string,
  depth = 0,
): string | undefined {
  if (depth > 5) return undefined;
  const sf = sourceFile(file);
  if (declares(sf, name)) return file;
  for (const st of sf.statements) {
    if (
      !ts.isExportDeclaration(st) ||
      !st.moduleSpecifier ||
      !ts.isStringLiteral(st.moduleSpecifier)
    )
      continue;
    const target = moduleFile(st.moduleSpecifier.text, file);
    if (!target) continue;
    const clause = st.exportClause;
    if (!clause) {
      const hit = findDeclaring(target, name, depth + 1);
      if (hit) return hit;
    } else if (ts.isNamedExports(clause)) {
      const el = clause.elements.find((e) => e.name.text === name);
      if (el)
        return findDeclaring(
          target,
          (el.propertyName ?? el.name).text,
          depth + 1,
        );
    }
  }
  return undefined;
}

function literalUnion(
  type: ts.TypeNode,
  aliases: Map<string, ts.TypeNode>,
  axes: Record<string, string[]>,
  sf: ts.SourceFile,
  depth = 0,
  pull?: (name: string) => void,
): string[] | undefined {
  if (depth > 4) return undefined;
  if (ts.isUnionTypeNode(type)) {
    const vals: string[] = [];
    for (const t of type.types) {
      if (ts.isLiteralTypeNode(t) && ts.isStringLiteral(t.literal))
        vals.push(t.literal.text);
      else if (
        t.kind === ts.SyntaxKind.UndefinedKeyword ||
        (ts.isLiteralTypeNode(t) &&
          t.literal.kind === ts.SyntaxKind.NullKeyword)
      )
        continue;
      else {
        const inner = literalUnion(t, aliases, axes, sf, depth + 1, pull);
        if (!inner) return undefined;
        vals.push(...inner);
      }
    }
    return vals.length > 0 ? vals : undefined;
  }
  if (ts.isLiteralTypeNode(type) && ts.isStringLiteral(type.literal))
    return [type.literal.text];
  if (ts.isTypeReferenceNode(type)) {
    const refName = type.typeName.getText();
    if (!aliases.has(refName)) pull?.(refName);
    const alias = aliases.get(refName);
    // A deprecated alias in a union (`ButtonSize | LegacyButtonSize`) names
    // no valid value: its old names are listed apart, from the alias table.
    if (alias && ts.getJSDocDeprecatedTag(alias.parent)) return [];
    if (alias) return literalUnion(alias, aliases, axes, sf, depth + 1, pull);
  }
  if (ts.isIndexedAccessTypeNode(type)) {
    // VariantProps<typeof x>["variant"]
    const idx = type.indexType;
    if (ts.isLiteralTypeNode(idx) && ts.isStringLiteral(idx.literal)) {
      return axes[idx.literal.text];
    }
  }
  return undefined;
}

/** The props a component declares, its tv() variants and sizes. */
/**
 * A default written as a constant (`BUTTON_DONE_MS`) shown with its value
 * (`1600 (BUTTON_DONE_MS)`), read from the same file or one import away.
 * A reader cannot look a bare name up on the page.
 */
function resolveConstant(
  text: string,
  sf: ts.SourceFile,
  file: string,
): string {
  if (!/^[A-Z][A-Z0-9_]{2,}$/.test(text)) return text;
  const valueIn = (src: ts.SourceFile): string | undefined => {
    let out: string | undefined;
    const visit = (n: ts.Node) => {
      if (out) return;
      if (
        ts.isVariableDeclaration(n) &&
        ts.isIdentifier(n.name) &&
        n.name.text === text &&
        n.initializer
      ) {
        let init: ts.Expression = n.initializer;
        while (ts.isAsExpression(init) || ts.isSatisfiesExpression(init))
          init = init.expression;
        if (
          ts.isNumericLiteral(init) ||
          init.kind === ts.SyntaxKind.TrueKeyword ||
          init.kind === ts.SyntaxKind.FalseKeyword ||
          ts.isStringLiteral(init) ||
          ts.isNoSubstitutionTemplateLiteral(init) ||
          (ts.isPrefixUnaryExpression(init) &&
            ts.isNumericLiteral(init.operand))
        )
          out = flat(init.getText(src));
      }
      ts.forEachChild(n, visit);
    };
    visit(src);
    return out;
  };
  let value = valueIn(sf);
  if (value === undefined) {
    const from = importsOf(sf, file).get(text);
    const declaring = from && findDeclaring(from.file, from.imported);
    if (declaring) value = valueIn(sourceFile(declaring));
  }
  return value === undefined ? text : `${value} (${text})`;
}

/**
 * Every prop a component's script destructures from `$props()` with a default
 * or `$bindable()`, by name: what `llm:check` holds against the props tables
 * (read straight from the source, apart from `sourceFacts`).
 */
export function destructuredDefaults(file: string): string[] {
  if (!existsSync(file)) return [];
  const sf = sourceFile(file);
  const names: string[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      ts.isCallExpression(node.initializer) &&
      node.initializer.expression.getText() === "$props" &&
      ts.isObjectBindingPattern(node.name)
    )
      for (const el of node.name.elements)
        if (el.initializer && !el.dotDotDotToken)
          names.push(
            (el.propertyName ?? el.name).getText().replace(/["']/g, ""),
          );
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return names;
}

/** Per docs id, `destructuredDefaults` of the component's source and which of those are Studio knobs. */
export function destructuredByDocsId(): Map<
  string,
  { name: string; studio: boolean }[]
> {
  const out = new Map<string, { name: string; studio: boolean }[]>();
  for (const s of storyFacts()) {
    if (!s.source || !s.mdx) continue;
    const file = join(REPO, s.source);
    if (!existsSync(file)) continue;
    const studio = new Set(
      sourceFacts(file)
        .props.filter((p) => p.studio)
        .map((p) => p.name),
    );
    out.set(
      s.docsId,
      destructuredDefaults(file).map((name) => ({
        name,
        studio: studio.has(name),
      })),
    );
  }
  return out;
}

export function sourceFacts(file: string): SourceFacts {
  const empty: SourceFacts = { props: [], variants: [], sizes: [], axes: {} };
  if (!existsSync(file)) return empty;
  const sf = sourceFile(file);
  const { axes, deprecated: deprecatedAxes } = tvAxes(sf);
  const aliases = new Map<string, ts.TypeNode>();
  const interfaces = new Map<string, ts.InterfaceDeclaration>();
  let propsTypeName: string | null = null;
  let propsTypeNode: ts.TypeNode | null = null;
  const defaults = new Map<string, string>();
  // A JSDoc written on the destructuring (`/** … */ standalone = false,`)
  // rather than on the type: the note a reader sees for ErrorScreen and its
  // like, which documented their props there (17 of 19 rows blank).
  const bindingDocs = new Map<string, string>();
  const bindingStudio = new Set<string>();

  const visit = (node: ts.Node) => {
    if (ts.isTypeAliasDeclaration(node)) aliases.set(node.name.text, node.type);
    if (ts.isInterfaceDeclaration(node)) interfaces.set(node.name.text, node);
    if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      ts.isCallExpression(node.initializer) &&
      node.initializer.expression.getText() === "$props" &&
      (ts.isObjectBindingPattern(node.name) || ts.isIdentifier(node.name))
    ) {
      if (node.type) {
        propsTypeName = node.type.getText();
        propsTypeNode = node.type;
      }
      // `let props: Props = $props()` (a wrapper that passes everything on)
      // destructures nothing: the type alone names the props.
      for (const el of ts.isObjectBindingPattern(node.name)
        ? node.name.elements
        : []) {
        if (el.dotDotDotToken) continue;
        const name = (el.propertyName ?? el.name)
          .getText()
          .replace(/["']/g, "");
        if (el.initializer) defaults.set(name, flat(el.initializer.getText()));
        const doc = (
          ts.getLeadingCommentRanges(sf.text, el.getFullStart()) ?? []
        )
          .map((r) => sf.text.slice(r.pos, r.end))
          .filter((c) => c.startsWith("/**"))
          .pop();
        if (doc && /^\s*\*?\s*@studio\b/m.test(doc)) bindingStudio.add(name);
        if (doc)
          bindingDocs.set(
            name,
            doc
              .replace(/^\/\*\*|\*\/$/g, "")
              .split("\n")
              .map((l) => l.replace(/^\s*\*\s?/, ""))
              // "Deprecated." then the reason as its own sentence: a reason
              // that opens with a label ("No-op: …") read "Deprecated: No-op:".
              .map((l) =>
                /^\s*@deprecated\b/.test(l)
                  ? deprecatedNote(l.replace(/^\s*@deprecated\s*/, ""))
                  : l,
              )
              .filter((l) => !/^@/.test(l.trim()))
              .join("\n"),
          );
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);

  const WRAPPERS = new Set([
    "WithElementRef",
    "WithoutChild",
    "WithoutChildren",
    "WithoutChildrenOrChild",
    "Omit",
    "Pick",
    "Partial",
    "Required",
    "Readonly",
  ]);

  // A props type declared in another file (`FilterChipToggleProps` in a
  // sibling .svelte, `FacetBodyProps` in facet-body.ts): its declarations join
  // the local maps the first time a name is not found, with whatever it
  // imports in turn.
  const imports = importsOf(sf, file);
  const pulled = new Set<string>();
  const pullFrom = (declFile: string) => {
    if (pulled.has(declFile)) return;
    pulled.add(declFile);
    const fsf = sourceFile(declFile);
    for (const [k, v] of importsOf(fsf, declFile))
      if (!imports.has(k)) imports.set(k, v);
    for (const st of fsf.statements) {
      if (ts.isTypeAliasDeclaration(st) && !aliases.has(st.name.text))
        aliases.set(st.name.text, st.type);
      if (ts.isInterfaceDeclaration(st) && !interfaces.has(st.name.text))
        interfaces.set(st.name.text, st);
    }
  };
  const pull = (name: string) => {
    // A wrapper (`WithElementRef<T>`, `Omit<…>`) keeps its argument's props;
    // its own declaration would stand for nothing.
    if (WRAPPERS.has(name) || aliases.has(name) || interfaces.has(name)) return;
    const from = imports.get(name);
    const declFile = from && findDeclaring(from.file, from.imported);
    if (declFile) pullFrom(declFile);
  };

  /**
   * A type the list-query knobs file defines (`TriggerTone`, `MatchMark`, …):
   * knobs.ts says of itself "the owner's open picks ... product code never passes
   * them", so a prop typed by one is a Studio knob without a hand-written tag.
   */
  const KNOBS = /(^|\/)knobs\.ts$/;
  const fromKnobs = (type: ts.TypeNode, depth = 0): boolean => {
    let hit = false;
    const walk = (n: ts.Node) => {
      if (hit) return;
      if (ts.isTypeReferenceNode(n)) {
        const id = n.typeName.getText();
        const imp = imports.get(id);
        if (
          imp &&
          (KNOBS.test(imp.file) ||
            KNOBS.test(findDeclaring(imp.file, imp.imported) ?? ""))
        )
          hit = true;
        else {
          const alias = aliases.get(id);
          if (alias && depth < 3 && fromKnobs(alias, depth + 1)) hit = true;
        }
      }
      ts.forEachChild(n, walk);
    };
    walk(type);
    return hit;
  };

  // The props type as ARMS: a union is one arm per member, an intersection
  // combines its parts' arms. A prop is read across every arm it appears in,
  // so a discriminated union (Button's `charge` with `chargeFor?: undefined`
  // in the other arm) prints its real type, never the `undefined` or `never`
  // that only bars it from one arm, and is required only when every arm
  // requires it.
  // A member and whether a wrapper made it optional (Partial<…>).
  type Member = { m: ts.TypeElement; opt: boolean; req?: boolean };
  type Arm = Member[];
  const own = (els: readonly ts.TypeElement[]): Arm =>
    els.map((m) => ({ m, opt: false }));
  const keyOf = (m: ts.TypeElement) =>
    m.name ? m.name.getText().replace(/["']/g, "") : "";
  /** The string literals of a key-list argument (`"a" | "b"`). */
  // A key list, literal or through a local alias (`type Keys = "a" | "b"`).
  const keysIn = (t: ts.TypeNode | undefined, depth = 0): Set<string> => {
    if (
      t &&
      depth < 4 &&
      ts.isTypeReferenceNode(t) &&
      ts.isIdentifier(t.typeName) &&
      aliases.has(t.typeName.text)
    )
      return keysIn(aliases.get(t.typeName.text), depth + 1);
    return new Set(
      [...(t?.getText() ?? "").matchAll(/["'`]([^"'`]+)["'`]/g)].map(
        (x) => x[1]!,
      ),
    );
  };

  const MAX_ARMS = 32;
  const armsOf = (
    type: ts.TypeNode | undefined,
    depth: number,
    path: Set<string>,
  ): Arm[] => {
    // Deep enough for alias → union → alias → intersection → alias chains
    // (Button's charge props are seven steps down).
    if (!type || depth > 14) return [[]];
    if (ts.isTypeLiteralNode(type)) return [own(type.members)];
    if (ts.isParenthesizedTypeNode(type))
      return armsOf(type.type, depth + 1, path);
    if (ts.isUnionTypeNode(type))
      return type.types
        .flatMap((t) => armsOf(t, depth + 1, path))
        .slice(0, MAX_ARMS);
    if (ts.isIntersectionTypeNode(type)) {
      let acc: Arm[] = [[]];
      for (const t of type.types) {
        const next = armsOf(t, depth + 1, path);
        acc = acc
          .flatMap((a) => next.map((b) => [...a, ...b]))
          .slice(0, MAX_ARMS);
      }
      return acc;
    }
    if (ts.isTypeReferenceNode(type)) {
      const name = ts.isIdentifier(type.typeName)
        ? type.typeName.text
        : type.typeName.getText();
      if (path.has(name)) return [[]];
      const inner = new Set(path).add(name);
      pull(name);
      const iface = interfaces.get(name);
      if (iface) {
        let acc: Arm[] = [own(iface.members)];
        for (const h of iface.heritageClauses ?? [])
          for (const t of h.types) {
            const n = t.expression.getText();
            if (!interfaces.has(n) && !aliases.has(n)) continue;
            const next = armsOf(
              ts.factory.createTypeReferenceNode(n) as ts.TypeNode,
              depth + 1,
              inner,
            );
            acc = acc
              .flatMap((a) => next.map((b) => [...a, ...b]))
              .slice(0, MAX_ARMS);
          }
        return acc;
      }
      pull(name);
      const alias = aliases.get(name);
      if (alias) return armsOf(alias, depth + 1, inner);
      // A wrapper that keeps its argument's own props (WithElementRef<…>,
      // Omit<…>, WithoutChild<…>): read the argument. Input's props were
      // all inside WithElementRef<Omit<HTMLInputAttributes, "type"> & …>.
      // Each wrapper keeps its meaning: Omit and WithoutChild* drop their
      // keys, Pick keeps only its keys, Partial makes every member optional
      // (a local Omit<Props, "x"> listed x, Partial read required).
      if (WRAPPERS.has(name) && type.typeArguments?.[0]) {
        const args = armsOf(type.typeArguments[0], depth + 1, inner);
        const drop =
          name === "Omit"
            ? keysIn(type.typeArguments[1])
            : name === "WithoutChild"
              ? new Set(["child"])
              : name === "WithoutChildren"
                ? new Set(["children"])
                : name === "WithoutChildrenOrChild"
                  ? new Set(["child", "children"])
                  : null;
        // A key list given by an alias (Pick<P, Keys>) has no literals to
        // read: an empty set then means "unknown", so no filter applies
        // rather than dropping every prop. Required clears
        // the optional flag, as Partial sets it.
        const picked = name === "Pick" ? keysIn(type.typeArguments[1]) : null;
        const keep = picked && picked.size ? picked : null;
        return args.map((arm) =>
          arm
            .filter((x) => !drop?.has(keyOf(x.m)))
            .filter((x) => !keep || keep.has(keyOf(x.m)))
            .map((x) =>
              name === "Partial"
                ? { ...x, opt: true }
                : name === "Required"
                  ? { ...x, opt: false, req: true }
                  : x,
            ),
        );
      }
    }
    return [[]];
  };
  const typeName: string | null =
    propsTypeName ??
    (interfaces.has("Props") || aliases.has("Props") ? "Props" : null);
  const literal = propsTypeNode as ts.TypeNode | null;
  let arms: Arm[] = [[]];
  // A literal, or a reference with arguments (`Omit<Base, "x">`), is read
  // as written; a bare name goes through its declaration below.
  if (
    literal &&
    (!ts.isTypeReferenceNode(literal) || literal.typeArguments?.length)
  )
    arms = armsOf(literal, 0, new Set());
  else if (
    typeName &&
    (pull(typeName), true) &&
    (aliases.has(typeName) || interfaces.has(typeName))
  )
    arms = armsOf(
      ts.factory.createTypeReferenceNode(typeName) as ts.TypeNode,
      0,
      new Set(),
    );

  // Every occurrence of every prop, in first-seen order.
  const occ = new Map<
    string,
    { m: ts.PropertySignature; arm: number; opt: boolean; req?: boolean }[]
  >();
  // Every declaration of a prop, in any arm: its JSDoc may sit on a later one
  // than the first an arm lists (SegmentedControl's @deprecated `ariaLabel`
  // comes after the SegmentedName union's own).
  const everyMember = new Map<string, ts.PropertySignature[]>();
  arms.forEach((arm, i) => {
    for (const { m, opt, req } of arm) {
      if (!ts.isPropertySignature(m) || !m.name) continue;
      const name = keyOf(m);
      const seenMembers = everyMember.get(name) ?? [];
      if (!seenMembers.includes(m)) seenMembers.push(m);
      everyMember.set(name, seenMembers);
      const list = occ.get(name) ?? [];
      if (!list.some((o) => o.arm === i))
        list.push({ m, arm: i, opt, ...(req ? { req } : {}) });
      occ.set(name, list);
    }
  });
  const BARRED = /^(never|undefined)$/;
  const props: PropFacts[] = [];
  for (const [name, list] of occ) {
    const usable = list.filter(
      (o) => !o.m.type || !BARRED.test(flat(o.m.type.getText())),
    );
    // Barred in every arm it appears in: no value is ever accepted.
    if (!usable.length) continue;
    // An optional prop's `| undefined` says nothing the "optional" does not.
    const optional = list.some((o) => (o.m.questionToken && !o.req) || o.opt);
    const types = [
      ...new Set(
        usable.map((o) => {
          const t = o.m.type
            ? publicTypeRefs(flat(o.m.type.getText()), file)
            : "unknown";
          return optional ? withoutUndefined(t) : t;
        }),
      ),
    ];
    // `true` in one arm and `false` in another is a boolean to the caller.
    const merged =
      types.includes("true") && types.includes("false")
        ? ["boolean", ...types.filter((t) => t !== "true" && t !== "false")]
        : types;
    const type = merged.join(" | ");
    // Every arm's type: a discriminated union (Input's `type` is `"file"` in
    // one arm and any other HTML type in the next) lists only what ALL arms
    // allow, or nothing when one arm is not a literal union.
    const armValues = usable.map((o) =>
      o.m.type ? literalUnion(o.m.type, aliases, axes, sf, 0, pull) : undefined,
    );
    const values = armValues.every(Boolean)
      ? [...new Set(armValues.flatMap((v) => v!))]
      : undefined;
    // A prop whose values are a tv() axis carries that axis's old names apart.
    const axisKey = values
      ? Object.keys(axes).find(
          (k) =>
            axes[k]!.length === values!.length &&
            axes[k]!.every((v, i) => v === values![i]),
        )
      : undefined;
    const deprecatedValues = axisKey ? deprecatedAxes[axisKey] : undefined;
    // Prefer the props object's own JSDoc over a union member's: a prop that
    // sits in a shared union (SegmentedName) would otherwise take that
    // member's sentence.
    const ownerRank = (m: ts.TypeElement) => {
      const owner = m.parent;
      const named = ts.isInterfaceDeclaration(owner)
        ? owner.name.text
        : ts.isTypeLiteralNode(owner) && ts.isTypeAliasDeclaration(owner.parent)
          ? owner.parent.name.text
          : "";
      return named && named === typeName ? 0 : 1;
    };
    const ranked = (everyMember.get(name) ?? usable.map((o) => o.m))
      .map((m) => ({ m }))
      .sort((a, b) => ownerRank(a.m) - ownerRank(b.m));
    const deprecatedTag = ranked
      .map((o) => ts.getJSDocDeprecatedTag(o.m))
      .find(Boolean);
    const docs = deprecatedTag
      ? deprecatedNote(ts.getTextOfJSDocComment(deprecatedTag.comment) ?? "")
      : (ranked
          .map((o) =>
            ts
              .getJSDocCommentsAndTags(o.m)
              // A comment with a {@link} is a node list, not a string
              // (EmptyState's `character` once read blank).
              .map((d) => ts.getTextOfJSDocComment(d.comment) ?? "")
              .join(" ")
              // {@link NAME} reads as the code name.
              .replace(/\{@link(?:code|plain)?\s+([^}|\s]+)[^}]*\}/g, "`$1`"),
          )
          .find((d) => d.trim()) ?? bindingDocs.get(name));
    const raw = defaults.get(name);
    const bindable = raw !== undefined && /^\$bindable\(/.test(raw);
    const inner = bindable
      ? raw!.replace(/^\$bindable\(([\s\S]*)\)$/, "$1").trim()
      : raw;
    const resolved = inner ? resolveConstant(inner, sf, file) : undefined;
    // `undefined` as a default is no default.
    // One quote style for every string default: `'neutral'` reads `"neutral"`.
    const shown =
      resolved === "undefined"
        ? undefined
        : resolved?.replace(/^'([^'"]*)'$/, '"$1"');
    // Required by the TYPE: a caller that omits it fails svelte-check even
    // when the destructuring gives it a default (TaskRow.railKind,
    // SegmentedControl.value read optional). The default still shows, and
    // `defaultedRequired` marks the mismatch for the kit to resolve.
    const required =
      list.length === arms.length &&
      usable.length === list.length &&
      list.every((o) => (!o.m.questionToken || o.req) && !o.opt);
    props.push({
      name,
      type: type.length > 140 ? `${type.slice(0, 137)}...` : type,
      required,
      ...(required && raw !== undefined ? { defaultedRequired: true } : {}),
      ...(shown ? { default: shown } : {}),
      ...(bindable ? { bindable: true } : {}),
      ...(values ? { values } : {}),
      ...(deprecatedValues ? { deprecatedValues } : {}),
      ...(describe(name, docs, values)
        ? { description: describe(name, docs, values) }
        : {}),
      ...(bindingStudio.has(name) ||
      usable.some(
        (o) =>
          ts.getJSDocTags(o.m).some((t) => t.tagName.text === "studio") ||
          (o.m.type && fromKnobs(o.m.type)),
      )
        ? { studio: true }
        : {}),
    });
  }
  // The element attributes the props type spreads (`HTMLSelectAttributes`,
  // `HTMLAttributes<HTMLDivElement>`), read through local aliases: an agent
  // that reads only the Markdown learns every native attribute is welcome.
  const elements: string[] = [];
  const seenTypes = new Set<string>();
  const scanType = (node: ts.Node | undefined, depth: number) => {
    if (!node || depth > 8) return;
    const named = (text: string, arg: string | undefined) => {
      const el = elementOfAttributes(text, arg);
      if (el) {
        if (!elements.includes(el)) elements.push(el);
      } else if (!seenTypes.has(text)) {
        seenTypes.add(text);
        scanType(aliases.get(text) ?? interfaces.get(text), depth + 1);
      }
    };
    if (ts.isTypeReferenceNode(node))
      named(node.typeName.getText(), node.typeArguments?.[0]?.getText());
    if (ts.isInterfaceDeclaration(node))
      for (const h of node.heritageClauses ?? [])
        for (const t of h.types)
          named(t.expression.getText(), t.typeArguments?.[0]?.getText());
    ts.forEachChild(node, (c) => scanType(c, depth + 1));
  };
  scanType(
    propsTypeNode ??
      aliases.get(typeName ?? "") ??
      interfaces.get(typeName ?? ""),
    0,
  );

  // A prop the destructuring gives a default or `$bindable()` but the props
  // type takes from an element's attributes (Button `type` and `href`, the
  // fields' `value`): the type's own members never list it, so the Markdown an
  // agent reads would not say it exists.
  const declaredNames = new Set(props.map((p) => p.name));
  for (const [name, raw] of defaults) {
    if (declaredNames.has(name) || UNIVERSAL_PROPS.has(name)) continue;
    const bindable = /^\$bindable\(/.test(raw);
    const inner = bindable
      ? raw.replace(/^\$bindable\(([\s\S]*)\)$/, "$1").trim()
      : raw;
    const resolved = inner ? resolveConstant(inner, sf, file) : undefined;
    const shown =
      !resolved || resolved === "undefined"
        ? undefined
        : resolved.replace(/^'([^'"]*)'$/, '"$1"');
    const note = describe(name, bindingDocs.get(name), undefined);
    props.push({
      name,
      type: promotedType(name, elements, shown),
      required: false,
      ...(shown ? { default: shown } : {}),
      ...(bindable ? { bindable: true } : {}),
      ...(note ? { description: note } : {}),
      ...(bindingStudio.has(name) ? { studio: true } : {}),
      passthrough: true,
    });
  }
  return {
    props,
    ...(elements.length ? { inherits: elements } : {}),
    ...(!props.some((p) => !p.passthrough) && propsTypeName
      ? { propsType: flat(propsTypeName) }
      : {}),
    variants: axes["variant"] ?? axes["tone"] ?? [],
    sizes: axes["size"] ?? [],
    axes,
    ...(Object.keys(deprecatedAxes).length ? { deprecatedAxes } : {}),
  };
}

// ── tokens ─────────────────────────────────────────────────────────────────

export interface TokenFacts {
  name: string;
  layer: "core" | "brand" | "product";
  role: string;
  utility: string[];
  light: string;
  dark: string;
  description?: string;
}

const PRODUCT_TOKEN =
  /^--(type-|sphere|dataviz|st-|cta-(ausgabe|einnahme|spende)|paper|ausgabe|einnahme|spende|neutral-open|open-ink|money|chart-)/;

/** Declarations of a CSS block body, multi-line values joined. */
function declarations(
  body: string,
): { name: string; value: string; section: string; note?: string }[] {
  const out: { name: string; value: string; section: string; note?: string }[] =
    [];
  let section = "";
  // Walk statements: comments and `--x: …;` (values may span lines).
  const re = /\/\*([\s\S]*?)\*\/|(--[a-z0-9-]+)\s*:\s*([^;]*);/gi;
  let lastComment = "";
  for (const m of body.matchAll(re)) {
    if (m[1] !== undefined) {
      const c = m[1].trim();
      const head = /^[─—-]{2,}\s*(.+?)\s*[─—-]{2,}/.exec(c);
      if (head?.[1]) section = head[1].replace(/\s*[─—-]+\s*$/, "").trim();
      lastComment = c;
      continue;
    }
    const name = m[2]!;
    const value = flat(m[3] ?? "");
    out.push({
      name,
      value,
      section,
      ...(lastComment && lastComment.length < 160 && !/[─]{2}/.test(lastComment)
        ? { note: flat(lastComment) }
        : {}),
    });
    lastComment = "";
  }
  return out;
}

/** The body of the first rule whose selector line matches. */
export function cssBlock(css: string, selector: RegExp): string {
  const m = selector.exec(css);
  if (!m) return "";
  const open = css.indexOf("{", m.index);
  return balanced(css, open, "{", "}");
}

/** The layer of a token: the list's own tier and owner say it. */
function tokenLayer(name: string): "core" | "brand" | "product" {
  const t = findToken(name);
  if (!t) return PRODUCT_TOKEN.test(name) ? "product" : "core";
  if (t.tier === "product") return "product";
  return t.owner === "brand" ? "brand" : "core";
}

export function tokenFacts(): TokenFacts[] {
  // The token list as two plain mode blocks: the stylesheet writes a colour
  // once, as light-dark(light, dark), and an index row needs both values.
  const aurora = renderModeBlocks(TOKENS);
  // The Tailwind mapping, `@theme inline` (app#660: it moved from src/app.css).
  const app = readFileSync(
    join(REPO, "packages/tokens/src/lib/tailwind.css"),
    "utf8",
  );
  const light = declarations(
    cssBlock(aurora, /^[ \t]*\[data-theme="aurora"\]\s*\{/m),
  );
  const darkMap = new Map(
    declarations(
      cssBlock(aurora, /^[ \t]*\[data-theme="aurora"\]\.dark\s*\{/m),
    ).map((d) => [d.name, d.value]),
  );
  const theme = cssBlock(app, /@theme inline\s*\{/);
  const utilities = new Map<string, string[]>();
  for (const m of theme.matchAll(
    /--([a-z0-9-]+)\s*:\s*var\((--[a-z0-9-]+)\)/g,
  )) {
    const key = m[1]!;
    const token = m[2]!;
    const list = utilities.get(token) ?? [];
    const color = /^color-(.+)$/.exec(key);
    if (color)
      list.push(`bg-${color[1]}`, `text-${color[1]}`, `border-${color[1]}`);
    else if (/^radius-/.test(key)) list.push(`rounded-${key.slice(7)}`);
    else if (/^shadow-/.test(key)) list.push(`shadow-${key.slice(7)}`);
    else if (/^font-/.test(key)) list.push(`font-${key.slice(5)}`);
    else list.push(`(${key})`);
    utilities.set(token, list);
  }
  // A deprecated name is the same token: it lists its token's utilities.
  for (const [alias, name] of Object.entries(DEPRECATED_ALIASES)) {
    const shared = utilities.get(`--${name}`);
    if (shared && !utilities.has(`--${alias}`))
      utilities.set(`--${alias}`, shared);
  }
  const seen = new Set<string>();
  return light
    .filter((d) => (seen.has(d.name) ? false : (seen.add(d.name), true)))
    .map((d) => ({
      name: d.name,
      layer: tokenLayer(d.name),
      role: d.section,
      utility: utilities.get(d.name) ?? [],
      light: d.value,
      dark: darkMap.get(d.name) ?? d.value,
      ...(d.note ? { description: d.note } : {}),
    }));
}

// ── components ─────────────────────────────────────────────────────────────

/** The same facts without the Studio knobs: what the public build publishes. */
export function withoutStudioKnobs<T extends ComponentFacts>(c: T): T {
  const keep = (props: PropFacts[]) => props.filter((p) => !p.studio);
  return {
    ...c,
    props: keep(c.props),
    ...(c.parts
      ? { parts: c.parts.map((p) => ({ ...p, props: keep(p.props) })) }
      : {}),
  };
}

/** One prop as the page's parts tables need it: what a row shows, nothing the agent files add. */
export interface PartPropDoc {
  name: string;
  type: string;
  required: boolean;
  default?: string;
  description?: string;
}

/** One part of a family as the Handbook page shows it (the `parts` of `kit-props`). */
export interface PartDoc {
  name: string;
  /** The props type of a part whose props the source cannot list (a bits-ui re-export). */
  propsType?: string;
  props: PartPropDoc[];
}

/** What the API chapter reads for one component source. */
export interface PropsEntry {
  /** Every prop the source declares itself, the Studio knobs included: the rest of a docgen table is inherited. */
  declared: string[];
  /** The default of each declared prop, resolved to a value (the docgen prints `...` for a `$bindable(false)`). */
  defaults?: Record<string, string>;
  /** The Studio knobs the public build leaves out of every table; absent in the internal build. */
  hidden?: string[];
  /** A family's parts, each with its own props, the Studio knobs already filtered in a public build. */
  parts?: PartDoc[];
}

/**
 * The `kit-props` dataset, by the component's source file: the doc blocks split
 * Aurora's own rows from inherited HTML attributes with `declared` (the docgen
 * files every row of an intersection type under the component), drop `hidden`
 * in the public build, and draw one table per part from `parts` (the docgen
 * knows only the page's Root).
 *
 * `all` is the facts as read; `shown` is what the build publishes (the same
 * list, Studio knobs removed in a public build).
 */
export function propsDataset(
  all: ComponentFacts[],
  shown: ComponentFacts[],
  isPublic: boolean,
): Record<string, PropsEntry> {
  const out: Record<string, PropsEntry> = {};
  all.forEach((c, i) => {
    if (!c.source) return;
    // The app's own components have no page in the public build, and their
    // paths into `src/` must not reach it.
    if (isPublic && !c.source.startsWith("packages/")) return;
    const parts = shown[i]?.parts;
    const hidden = isPublic
      ? [
          ...c.props.filter((p) => p.studio).map((p) => p.name),
          ...(c.parts ?? []).flatMap((p) =>
            p.props.filter((x) => x.studio).map((x) => x.name),
          ),
        ]
      : [];
    if (c.props.length === 0 && !parts?.length) return;
    // A family's page documents its Root, but `source` names another file
    // (Dialog's is dialog-content.svelte): the Root's props are the page's own.
    const root = (c.parts ?? []).find((p) => p.name.endsWith(".Root"));
    const owned = root ? root.props : c.props;
    const defaults = Object.fromEntries(
      owned.filter((p) => p.default).map((p) => [p.name, p.default!]),
    );
    out[c.source] = {
      declared: root
        ? root.props.length
          ? [...root.props.map((p) => p.name), "children"]
          : []
        : c.props.map((p) => p.name),
      ...(Object.keys(defaults).length ? { defaults } : {}),
      ...(hidden.length ? { hidden: [...new Set(hidden)] } : {}),
      ...(parts?.length
        ? {
            parts: parts.map((p) => ({
              name: p.name,
              ...(p.propsType ? { propsType: p.propsType } : {}),
              props: p.props.map((x) => ({
                name: x.name,
                type: x.type,
                required: x.required,
                ...(x.default ? { default: x.default } : {}),
                ...(x.description ? { description: x.description } : {}),
              })),
            })),
          }
        : {}),
    };
  });
  return out;
}

/** One part of a compound family: its own file, its own props. */
export interface KitPartFacts {
  /** `Dialog.Content`: how a consumer writes it after `import * as Dialog` or `import { Dialog }`. */
  name: string;
  /** The part's export name in the family entry (`DialogContent`), the import a consumer can use. */
  export: string;
  source: string;
  props: PropFacts[];
  propsType?: string;
  /** The elements whose attributes the part forwards. */
  inherits?: string[];
  /** The bits-ui primitive this part passes its props to, with its docs. */
  primitive?: { name: string; docs: string };
}

/** The anatomy order of a family's parts; a part this list does not name keeps its place after them. */
const PART_ORDER = [
  "Root",
  "Trigger",
  "Portal",
  "Overlay",
  "Content",
  "Header",
  "Title",
  "Description",
  "Footer",
  "Close",
];

/**
 * A part that passes bits-ui's props straight through
 * (`DialogPrimitive.RootProps`): the primitive's name and docs, and for a Root
 * the props a caller uses (`open`, `onOpenChange`, …) read from bits-ui's own
 * declarations, with the file's `$bindable` defaults.
 */
function bitsPrimitive(
  file: string,
  propsType: string | undefined,
):
  | { primitive: { name: string; docs: string }; props: PropFacts[] }
  | undefined {
  const m = /^(\w+)\.(\w+)Props$/.exec(propsType ?? "");
  if (!m) return undefined;
  const source = readFileSync(file, "utf8");
  const imp = [
    ...source.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']bits-ui["']/g),
  ]
    .flatMap((x) => x[1]!.split(","))
    .map((x) => /^\s*(\w+)\s+as\s+(\w+)\s*$/.exec(x))
    .find((x) => x?.[2] === m[1]);
  const prim = imp?.[1];
  if (!prim) return undefined;
  const part = m[2]!;
  const dir = prim.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
  const out = {
    primitive: {
      name: `bits-ui ${prim}.${part}`,
      docs: `https://bits-ui.com/docs/components/${dir}`,
    },
    props: [] as PropFacts[],
  };
  if (part !== "Root") return out;
  const bindable = new Map(
    [...source.matchAll(/\b(\w+)\s*=\s*\$bindable\(([^)]*)\)/g)].map((x) => [
      x[1]!,
      x[2]!.trim(),
    ]),
  );
  for (const [folder, name] of [
    [dir, `${prim}RootPropsWithoutHTML`],
    ["menu", "MenuRootPropsWithoutHTML"],
  ] as const) {
    const decl = join(
      REPO,
      "node_modules/bits-ui/dist/bits",
      folder,
      "types.d.ts",
    );
    if (!existsSync(decl)) continue;
    const sf = sourceFile(decl);
    const alias = sf.statements.find(
      (st): st is ts.TypeAliasDeclaration =>
        ts.isTypeAliasDeclaration(st) && st.name.text === name,
    );
    if (!alias) continue;
    let literal: ts.TypeLiteralNode | undefined;
    const find = (n: ts.Node) => {
      if (!literal && ts.isTypeLiteralNode(n)) literal = n;
      else ts.forEachChild(n, find);
    };
    find(alias.type);
    for (const mem of literal?.members ?? []) {
      if (!ts.isPropertySignature(mem) || !mem.type) continue;
      const pname = mem.name.getText();
      if (!/^(open|onOpenChange|onOpenChangeComplete)$/.test(pname)) continue;
      const doc = ts
        .getJSDocCommentsAndTags(mem)
        .map((d) => ts.getTextOfJSDocComment(d.comment) ?? "")
        .join(" ");
      const type = flat(mem.type.getText()).replace(
        /^OnChangeFn<(.+)>$/,
        "(value: $1) => void",
      );
      out.props.push({
        name: pname,
        type,
        required: false,
        ...(bindable.has(pname)
          ? { bindable: true, default: bindable.get(pname) || undefined }
          : {}),
        // bits-ui words one shared callback comment for every primitive.
        description: flat(doc).replace(
          /\bthe popover's\b/,
          `the ${prim.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()}'s`,
        ),
      } as PropFacts);
    }
    break;
  }
  return out;
}

/**
 * The parts of a compound family, read from its entry: an `index.ts` that
 * exports `Root as Dialog` and then each part unaliased (`Content`, `Title`,
 * …) is a family, and every part is a component of its own with props of its
 * own. A page whose meta names only `Dialog.Root` shows five rows; the parts
 * that carry the surface (Content, Footer, Header) were in no table.
 */
export function familyParts(folder: string, name: string): KitPartFacts[] {
  const index = join(REPO, folder, "index.ts");
  if (!existsSync(index)) return [];
  const sf = ts.createSourceFile(
    index,
    readFileSync(index, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const files = new Map<string, string>();
  const exported: { local: string; as: string }[] = [];
  for (const st of sf.statements) {
    if (
      ts.isImportDeclaration(st) &&
      st.importClause?.name &&
      ts.isStringLiteral(st.moduleSpecifier) &&
      st.moduleSpecifier.text.endsWith(".svelte")
    )
      files.set(st.importClause.name.text, st.moduleSpecifier.text);
    if (
      ts.isExportDeclaration(st) &&
      !st.moduleSpecifier &&
      st.exportClause &&
      ts.isNamedExports(st.exportClause)
    )
      for (const el of st.exportClause.elements)
        exported.push({
          local: (el.propertyName ?? el.name).text,
          as: el.name.text,
        });
  }
  // A family aliases every part under the family's name (`Content as
  // DialogContent`); a folder that merely exports `Root as Button` is a
  // component, and `FormGateLine` beside `GateLine` is a sibling, not a part.
  const aliasOf = (local: string) =>
    exported.find((x) => x.local === local && x.as === `${name}${local}`)?.as;
  const out: KitPartFacts[] = [];
  if (!exported.some((e) => e.local !== "Root" && aliasOf(e.local))) return [];
  for (const e of exported) {
    // The unaliased list names each part once; the aliased list repeats them.
    if (e.local !== e.as) continue;
    const file = files.get(e.local);
    const alias = e.local === "Root" ? name : aliasOf(e.local);
    if (!file || !alias) continue;
    const source = rel(join(REPO, folder, file));
    const facts = sourceFacts(join(REPO, source));
    // A part whose members come from a primitive's type (a Root passing
    // everything to bits-ui) lists only the props its destructuring promotes:
    // the primitive's own props are still the table, with those defaults.
    const declaredHere = facts.props.filter((p) => !p.passthrough);
    const bits = declaredHere.length
      ? undefined
      : bitsPrimitive(join(REPO, source), facts.propsType);
    const promoted = new Map(
      facts.props.filter((p) => p.passthrough).map((p) => [p.name, p]),
    );
    const bitsProps = bits?.props.map((p) => {
      const mine = promoted.get(p.name);
      return mine
        ? {
            ...p,
            ...(mine.default ? { default: mine.default } : {}),
            ...(mine.bindable ? { bindable: true } : {}),
          }
        : p;
    });
    out.push({
      name: `${name}.${e.local}`,
      export: alias,
      source,
      props: bitsProps?.length ? bitsProps : facts.props,
      ...("propsType" in facts && facts.propsType
        ? { propsType: facts.propsType }
        : {}),
      ...("inherits" in facts && facts.inherits
        ? { inherits: facts.inherits }
        : {}),
      ...(bits ? { primitive: bits.primitive } : {}),
    });
  }
  // Anatomy order: Root first (it carries `open`, the one prop every consumer
  // binds), then the trigger, the surface and its slots, the close.
  const rank = (n: string) => {
    const i = PART_ORDER.indexOf(n.split(".").pop() ?? "");
    return i < 0 ? PART_ORDER.length : i;
  };
  return out
    .map((part, i) => ({ part, i }))
    .sort((a, b) => rank(a.part.name) - rank(b.part.name) || a.i - b.i)
    .map((x) => x.part);
}

export interface ComponentFacts {
  name: string;
  title: string | null;
  docsId: string | null;
  /** The docs Handbuch serves that page (see inHandbook); a link is emitted only then. */
  inHandbook: boolean;
  folder: string;
  source: string | null;
  layer: "core" | "brand" | "product";
  group: string;
  status: string;
  statusReason?: string;
  /** The component's source marks itself `@deprecated`: both sites say Deprecated. */
  deprecated?: boolean;
  lineage?: string;
  purpose?: string;
  importLine?: string;
  props: PropFacts[];
  propsType?: string;
  /** The elements whose attributes the component forwards (`button`, `a`): every native attribute is welcome. */
  inherits?: string[];
  variants: string[];
  sizes: string[];
  /** Old variant and size names that still resolve (alias → canonical). */
  deprecatedVariants?: Record<string, string>;
  deprecatedSizes?: Record<string, string>;
  whenToUse: string[];
  whenNot: string[];
  /** `targets`: the components `use` names, in order; empty when it points outside the library. */
  instead: { when: string; use: string; targets: string[] }[];
  /** Questions to answer about the use case before choosing the component. */
  ask: { question: string; decides: string }[];
  /** Search words for the component that are not in its name. */
  alsoCalled: string[];
  keyboard: { keys: string; effect: string }[];
  related: string[];
  /** The page's numbered parts (`parameters.kit.anatomy`). */
  anatomy?: KitPart[];
  /** Dated gaps and notes the page records (`parameters.kit.knownIssues`). */
  knownIssues?: KitIssue[];
  /** The custom properties the page says the component reaches for. */
  tokens?: string[];
  /** A compound's parts (`Dialog.Content`, …), each with its own props. */
  parts?: KitPartFacts[];
  /** `parameters.kit.slug` of the page, when its Markdown twin is not the title's kebab. */
  pageSlug?: string;
  /** One minimal, copyable example (Svelte, with its imports): apps/docs/examples/<slug>.svelte. */
  examples?: StoryExample[];
  /** Do/don't pairs with the page's two sentences and both sides as code. */
  doDont?: DoDontFact[];
  /**
   * The message families the component speaks (AuroraContext packs), each
   * with its keys: what a `messages` prop or a pack can override.
   */
  messages?: MessageFacts[];
}

export interface MessageFacts {
  family: string;
  keys: string[];
}

const KIT_LIB = join(REPO, "packages/svelte/src/lib");
let familyTable: Map<string, MessageFacts> | null = null;

/**
 * Every message family of the kit, by the name of the variable that defines
 * it (`overlayMessages` -> `{ family: "overlay", keys: [...] }`): read from
 * the `defineFamily("name", en)` / `defineMessages("name", en)` calls and the
 * keys of the English object they name.
 */
export function messageFamilies(): Map<string, MessageFacts> {
  if (familyTable) return familyTable;
  const table = new Map<string, MessageFacts>();
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (
        /messages\.ts$|date-chrome\.ts$/.test(name) &&
        !name.endsWith(".test.ts")
      )
        files.push(p);
    }
  };
  walk(join(KIT_LIB, "components"));
  const english = new Map<string, string[]>();
  const defs: { variable: string; family: string; en: string }[] = [];
  for (const file of [
    ...files,
    join(KIT_LIB, "components/ui/date-field/smart-date.ts"),
  ]) {
    const sf = ts.createSourceFile(
      file,
      readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
      true,
    );
    for (const st of sf.statements) {
      if (!ts.isVariableStatement(st)) continue;
      for (const d of st.declarationList.declarations) {
        if (!ts.isIdentifier(d.name) || !d.initializer) continue;
        const init = d.initializer;
        if (ts.isObjectLiteralExpression(init)) {
          const keys: string[] = [];
          for (const prop of init.properties) {
            if (ts.isSpreadAssignment(prop)) {
              keys.push(`...${prop.expression.getText(sf)}`);
            } else if (
              prop.name &&
              (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name))
            ) {
              keys.push(prop.name.text);
            }
          }
          english.set(d.name.text, keys);
        } else if (
          ts.isCallExpression(init) &&
          ts.isIdentifier(init.expression) &&
          /^define(Family|Messages)$/.test(init.expression.text) &&
          init.arguments[0] &&
          ts.isStringLiteral(init.arguments[0]) &&
          init.arguments[1] &&
          ts.isIdentifier(init.arguments[1])
        ) {
          defs.push({
            variable: d.name.text,
            family: init.arguments[0].text,
            en: init.arguments[1].text,
          });
        }
      }
    }
  }
  // An English pack that spreads another (`...dateChromeEn`) lists that one's keys too.
  const keysOf = (name: string, seen = new Set<string>()): string[] => {
    if (seen.has(name)) return [];
    seen.add(name);
    return (english.get(name) ?? []).flatMap((k) =>
      k.startsWith("...") ? keysOf(k.slice(3), seen) : [k],
    );
  };
  for (const d of defs) {
    table.set(d.variable, {
      family: d.family,
      keys: [...new Set(keysOf(d.en))].sort(),
    });
  }
  familyTable = table;
  return table;
}

/**
 * The families a component's source reads (`useMessages(x)`, `x.provided()`,
 * `useWords("family", …)`; `useListFormat()` reads the list family,
 * `getFieldMessages()` the field family, `messageKey("form", …)` the family it names). A wrapper that hands its `messages` prop to a child component
 * (`<SmartDateField {messages} />`) lists the child's families too, one
 * level deep, so DateField says which keys it takes. Pass the component's
 * path (from the repo root) to follow its children.
 */
export function componentMessages(
  source: string,
  file?: string,
): MessageFacts[] {
  const table = messageFamilies();
  const used = new Set<string>();
  const read = (code: string) => {
    for (const m of code.matchAll(
      /\buseMessages\(\s*(\w+)|\b(\w+)\.provided\(\)/g,
    )) {
      used.add((m[1] ?? m[2])!);
    }
    if (/\buseListFormat\(/.test(code)) used.add("listMessages");
    if (/\bgetFieldMessages\(/.test(code)) used.add("fieldMessages");
    // `messageKey("form", "done", …)` reads one key of a family by its name.
    for (const m of code.matchAll(/\bmessageKey\(\s*["'](\w+)["']/g))
      for (const [v, f] of table) if (f.family === m[1]) used.add(v);
    for (const m of code.matchAll(/\buseWords\(\s*["'](\w+)["']/g)) {
      for (const [v, f] of table) if (f.family === m[1]) used.add(v);
    }
  };
  read(source);
  if (file) {
    for (const m of source.matchAll(
      /import\s+(\w+)(?:\s*,\s*\{[^}]*\})?\s+from\s+["'](\.{1,2}\/[^"']+\.svelte)["']/g,
    )) {
      const [, name, path] = m as unknown as [string, string, string];
      // The child gets the wrapper's messages: `{messages}` or `messages=`.
      const tag = new RegExp(
        `<${name}\\b[^>]*?(\\{messages\\}|\\bmessages=)`,
        "s",
      );
      if (!tag.test(source)) continue;
      const child = join(REPO, dirname(file), path);
      if (existsSync(child)) read(readFileSync(child, "utf8"));
    }
  }
  return [...used]
    .map((v) => table.get(v))
    .filter((f): f is MessageFacts => !!f)
    .sort((a, b) => a.family.localeCompare(b.family));
}

export interface StatusLike {
  folder: string;
  status: string;
  reason: string;
}

const pascal = (s: string) =>
  s
    .split(/[-_]/)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");

/** The target a source path belongs to (longest folder prefix). */
function targetFor(source: string, targets: string[]): string | null {
  if (targets.includes(source)) return source;
  let best: string | null = null;
  for (const t of targets) {
    if (!t.endsWith(".svelte") && source.startsWith(`${t}/`)) {
      if (!best || t.length > best.length) best = t;
    }
  }
  return best;
}

/** Destination title (after the title map) of a declared title. */
export function destination(title: string): string {
  return TITLE_MAP.find((m) => m.from === title)?.to ?? title;
}

function groupOf(title: string): string {
  const p = destination(title).split("/");
  if (p[0] === "Components" && p.length > 2) return `Components/${p[1]}`;
  return p[0] ?? "";
}

function layerOf(
  title: string | null,
  target: string,
): ComponentFacts["layer"] {
  if (title && destination(title).startsWith("Product/")) return "product";
  // Core components are ui/ (app#656, scripts/lint/core-boundary.mjs); every
  // other component folder (admin, charts, files, layout, portal, product,
  // …) stays in the app when Aurora is extracted.
  if (/(^|\/)components\/(?!ui\/)/.test(target)) return "product";
  return "core";
}

/** Says `@kit-internal` in its first lines: a part of a component or a helper, nothing to import. */
const kitInternal = (file: string): boolean =>
  readFileSync(file, "utf8").slice(0, 600).includes("@kit-internal");

/** The main .svelte of a target when no story names one; an internal part is it only where nothing else is there. */
function mainFile(target: string): string | null {
  const abs = join(REPO, target);
  if (target.endsWith(".svelte")) return existsSync(abs) ? target : null;
  if (!existsSync(abs)) return null;
  const files = readdirSync(abs).filter(
    (f) =>
      f.endsWith(".svelte") && !/\.(stories|test|showcase)\.svelte$/.test(f),
  );
  const want = pascal(basename(target)).toLowerCase();
  const hit =
    files.find((f) => basename(f, ".svelte").toLowerCase() === want) ??
    files.find(
      (f) => basename(f, ".svelte").toLowerCase() === basename(target),
    ) ??
    files.find((f) => !kitInternal(join(abs, f))) ??
    files[0];
  return hit ? `${target}/${hit}` : null;
}

const DOC_ROOTS = /^(Start|Foundations|Workshop)\//;

/** The five XML entities, decoded: an import line is code, not HTML. */
export function decodeEntities(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

let rewriter: ReturnType<typeof createRewriter> | null = null;
const aurora = () => (rewriter ??= createRewriter(buildPublicMap(REPO)));

/**
 * A core component's import line as app code writes it: its package entry
 * (`import { Button } from "@aurora/svelte/button";`, app#646), or null when no
 * entry hands it out under that name.
 */
export function publicImport(source: string, name: string): string | null {
  if (!underEntryRoot(source)) return null;
  const hit = aurora().pick(source, "default", name);
  if (!hit) return null;
  return hit.name === name
    ? `import { ${name} } from "${hit.specifier}";`
    : `import { ${hit.name} as ${name} } from "${hit.specifier}";`;
}

/**
 * A prop type's `import('…').Name` references, as app code writes them: the
 * entry that hands Name out (`import('@aurora/svelte/query').ListQueryState`),
 * else as the source has it. The source names its own files by relative
 * path, which means nothing to a reader of the index.
 */
export function publicTypeRefs(type: string, file: string): string {
  return type.replace(
    /import\((['"])([^'"]+)\1\)\.([A-Za-z_$][\w$]*)/g,
    (whole, q: string, spec: string, name: string) => {
      const target = resolveSpec(rel(file), spec);
      const hit = target ? aurora().pick(target, name, name) : null;
      return hit ? `import(${q}${hit.specifier}${q}).${hit.name}` : whole;
    },
  );
}

/**
 * A page's own import line, normalised: a kit file named by `$lib` path
 * becomes its package entry, so the index never teaches a deep import.
 */
export function publicLine(
  line: string,
  /** The file the line is read from (repo-relative); an app route for a page's own line. */
  from = "src/routes/+page.svelte",
): string {
  const next = rewriteLine(from, line, aurora());
  return next ?? line;
}

/**
 * An import line read off the file system when the page states none: the
 * package entry for a core component, else the folder's index.ts when it
 * exports the name, else a default import of the file itself.
 */
export function derivedImport(source: string, name: string): string {
  const pub = publicImport(source, name);
  if (pub) return pub;
  const dir = dirname(source);
  const index = join(REPO, dir, "index.ts");
  const spec = asImport;
  if (existsSync(index)) {
    const text = readFileSync(index, "utf8");
    if (new RegExp(`\\b(?:as\\s+)?${name}\\b`).test(text)) {
      return `import { ${name} } from "${spec(dir)}/index.js";`;
    }
  }
  return `import ${name} from "${spec(source)}";`;
}

/**
 * A folder whose every component file says `@kit-internal` in its first
 * lines (a deprecated alias, a Handbuch helper): it is no component a builder
 * picks, so it gets no import line and no page of its own.
 */
export function onlyKitInternal(dir: string): boolean {
  if (!existsSync(dir)) return false;
  const files = readdirSync(dir).filter(
    (f) =>
      f.endsWith(".svelte") &&
      !/\.(test|stories|showcase|demo)\.svelte$/.test(f),
  );
  return files.length > 0 && files.every((f) => kitInternal(join(dir, f)));
}

/** A component whose source opens with a `@deprecated` JSDoc: it keeps working and is not for new code. */
function markedDeprecated(file: string): boolean {
  if (!file.endsWith(".svelte") || !existsSync(file)) return false;
  return /<script\b[^>]*>\s*\/\*\*\s*\n(?:\s*\*[^\n]*\n)*?\s*\*\s*@deprecated\b/.test(
    readFileSync(file, "utf8"),
  );
}

export function componentFacts(
  targets: string[],
  status: StatusLike[],
): ComponentFacts[] {
  const stories = storyFacts().filter((s) => !DOC_ROOTS.test(s.title));
  const out: ComponentFacts[] = [];
  const covered = new Set<string>();
  const statusOf = (t: string | null) =>
    status.find((s) => s.folder === t) ?? null;

  for (const s of stories) {
    const target =
      (s.source && targetFor(s.source, targets)) ??
      targetFor(dirname(s.file), targets) ??
      targetFor(s.file.replace(/\.stories\.svelte$/, ".svelte"), targets);
    if (target) covered.add(target);
    const src = s.source ?? (target ? mainFile(target) : null);
    const facts = src
      ? sourceFacts(join(REPO, src))
      : { props: [], variants: [], sizes: [], axes: {} };
    const when = s.mdx
      ? whenToUse(readFileSync(join(REPO, s.mdx), "utf8"))
      : whenToUse("");
    const st = statusOf(target);
    const isPattern = s.title.startsWith("Patterns/");
    const own = destination(s.title).split("/").pop() ?? s.title;
    const declared = s.importLine ? publicLine(s.importLine) : undefined;
    const importLine =
      declared ??
      (src && !isPattern
        ? /^[A-Z][A-Za-z0-9]*$/.test(basename(src, ".svelte"))
          ? derivedImport(src, basename(src, ".svelte"))
          : /^[A-Z][A-Za-z0-9]*$/.test(own) &&
              existsSync(join(REPO, dirname(src), "index.ts"))
            ? publicLine(
                `import { ${own} } from "${asImport(dirname(src))}/index.js";`,
              )
            : undefined
        : undefined);
    const name = componentName(own, importLine, src, s.stem);
    const example = exampleFor(kebab(name));
    const parts = target ? familyParts(target, name) : [];
    out.push({
      name,
      title: destination(s.title),
      // A hand-written page or a generated one: either is a page to link.
      docsId: s.mdx || s.autodocs ? s.docsId : null,
      inHandbook: inHandbook(s.file),
      folder: target ?? dirname(s.file),
      source: src,
      layer: layerOf(s.title, target ?? s.file),
      group: groupOf(s.title),
      status: isPattern
        ? (s.status ?? "unverified")
        : (st?.status ?? s.status ?? "unverified"),
      ...(st ? { statusReason: st.reason } : {}),
      ...(src && markedDeprecated(join(REPO, src)) ? { deprecated: true } : {}),
      ...(s.lineage ? { lineage: s.lineage } : {}),
      ...(s.purpose ? { purpose: s.purpose } : {}),
      ...(importLine ? { importLine } : {}),
      props: facts.props,
      ...("propsType" in facts && facts.propsType
        ? { propsType: facts.propsType }
        : {}),
      ...("inherits" in facts && facts.inherits
        ? { inherits: facts.inherits }
        : {}),
      variants: facts.variants,
      sizes: facts.sizes,
      ...(facts.deprecatedAxes?.["variant"]
        ? { deprecatedVariants: facts.deprecatedAxes["variant"] }
        : {}),
      ...(facts.deprecatedAxes?.["size"]
        ? { deprecatedSizes: facts.deprecatedAxes["size"] }
        : {}),
      whenToUse: when.yes,
      whenNot: when.no,
      // The targets need the whole list: see withTargets.
      instead: when.instead.map((i) => ({ ...i, targets: [] })),
      ask: when.ask,
      alsoCalled: when.alsoCalled,
      keyboard: s.keyboard,
      related: s.related.map(destination),
      ...(s.anatomy.length ? { anatomy: s.anatomy } : {}),
      ...(s.knownIssues.length ? { knownIssues: s.knownIssues } : {}),
      ...(s.tokens.length ? { tokens: s.tokens } : {}),
      ...(s.slug ? { pageSlug: s.slug } : {}),
      ...(parts.length ? { parts } : {}),
      ...(example.length ? { examples: example } : {}),
      ...(s.doDont.length ? { doDont: s.doDont } : {}),
      ...(() => {
        const messages = src
          ? componentMessages(readFileSync(join(REPO, src), "utf8"), src)
          : [];
        return messages.length ? { messages } : {};
      })(),
    });
  }

  // Kit targets with no story still belong in the index: an agent asking
  // "is there a combobox" deserves a yes, with the honest status beside it.
  for (const target of targets) {
    if (covered.has(target)) continue;
    const internal = onlyKitInternal(join(REPO, target));
    const src = mainFile(target);
    const facts = src
      ? sourceFacts(join(REPO, src))
      : { props: [], variants: [], sizes: [], axes: {} };
    // A folder is named after itself, unless its index hands out no such
    // name (the overlay foundation exports OverlayScope, not Overlay): then
    // after its main component, so the import line names a real export.
    const folderName = pascal(basename(target));
    const index = join(REPO, target, "index.ts");
    const mainName = src ? basename(src, ".svelte") : "";
    const name = target.endsWith(".svelte")
      ? basename(target, ".svelte")
      : existsSync(index) &&
          !new RegExp(`\\b${folderName}\\b`).test(
            readFileSync(index, "utf8"),
          ) &&
          /^[A-Z][A-Za-z0-9]*$/.test(mainName)
        ? mainName
        : folderName;
    const st = statusOf(target);
    const spec = target.endsWith(".svelte")
      ? asImport(target)
      : `${asImport(target)}/index.js`;
    out.push({
      name,
      title: null,
      docsId: null,
      inHandbook: false,
      folder: target,
      source: src,
      layer: layerOf(null, target),
      group: "Undocumented",
      status: st?.status ?? "unverified",
      ...(st ? { statusReason: st.reason } : {}),
      ...(exampleFor(kebab(name)).length
        ? { examples: exampleFor(kebab(name)) }
        : {}),
      // A kit-internal folder (a deprecated alias) stays listed, but no
      // import line is written for it: nothing new should import it.
      ...(internal
        ? {}
        : {
            importLine: publicLine(
              target.endsWith(".svelte")
                ? `import ${name} from "${spec}";`
                : `import { ${name} } from "${spec}";`,
            ),
          }),
      props: facts.props,
      ...("propsType" in facts && facts.propsType
        ? { propsType: facts.propsType }
        : {}),
      ...("inherits" in facts && facts.inherits
        ? { inherits: facts.inherits }
        : {}),
      variants: facts.variants,
      sizes: facts.sizes,
      whenToUse: [],
      whenNot: [],
      instead: [],
      ask: [],
      alsoCalled: [],
      keyboard: [],
      related: [],
    });
  }
  return withTargets(uniqueNames(mergeSubStories(out))).sort(
    (a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name),
  );
}

/** Names each Instead row's targets, once every component has its final name. */
function withTargets(list: ComponentFacts[]): ComponentFacts[] {
  const find = componentLookup(list);
  return list.map((c) => ({
    ...c,
    instead: c.instead.map((i) => ({
      ...i,
      // A page never sends a reader to itself (the same rule as chooseRows).
      targets: insteadRefs(i.use, find).targets.filter((n) => n !== c.name),
    })),
  }));
}

const IDENT = /^[A-Z][A-Za-z0-9]*$/;

/** The first name an import line brings in: `import { X` or `import X from`. */
function importedName(line: string | undefined): string | null {
  const m =
    /^import\s+(?:\{\s*([A-Za-z_$][\w$]*)|([A-Za-z_$][\w$]*)\s+from)/.exec(
      line ?? "",
    );
  return m?.[1] ?? m?.[2] ?? null;
}

/**
 * The identifier an agent types, not the story title's last segment.
 * "MonthGroup sticky", "SelectionBar (ListHead)" and "StatTiles" (whose
 * import brings in StatTile) are page titles; the name is the PascalCase
 * symbol the import line declares, else the source file's name, else the
 * title as it stands (a page with neither, e.g. a motion study).
 */
export function componentName(
  own: string,
  importLine: string | undefined,
  src: string | null,
  stem?: string,
): string {
  const imported = importedName(importLine);
  if (IDENT.test(own) && (!imported || imported === own)) return own;
  if (imported && IDENT.test(imported)) return imported;
  const file = src ? basename(src, ".svelte") : "";
  if (IDENT.test(file)) return file;
  // A page with neither ("Overlay motion", "List page"): its story file's
  // name, which is how the repo already spells it (OverlayMotion.mdx).
  if (stem && IDENT.test(stem)) return stem;
  return own;
}

/**
 * Two entries with one name (as the canonical `ui/selection-bar`
 * SelectionBar and the Mitglieder bar were, until app#656 renamed that one
 * MemberBulkBar and moved it to product/) are two components an agent cannot
 * tell apart. The
 * one whose barrel exports an alias takes the alias, with the import line to
 * match; a collision with no alias stays, and kit-index.test.ts names it.
 */
function uniqueNames(list: ComponentFacts[]): ComponentFacts[] {
  const count = new Map<string, number>();
  for (const c of list) count.set(c.name, (count.get(c.name) ?? 0) + 1);
  return list.map((c) => {
    if ((count.get(c.name) ?? 0) < 2 || !c.importLine) return c;
    const spec = /from\s+"([^"]+)"/.exec(c.importLine)?.[1];
    if (!spec) return c;
    const entry = entryFile(spec);
    const index = entry
      ? join(REPO, entry)
      : APP_LIB && spec.startsWith("$lib/") && spec.endsWith("/index.js")
        ? join(APP_LIB, spec.slice("$lib/".length).replace(/\.js$/, ".ts"))
        : null;
    if (!index || !existsSync(index)) return c;
    const alias = new RegExp(
      `\\b${c.name}\\s+as\\s+([A-Z][A-Za-z0-9]*)\\b`,
    ).exec(readFileSync(index, "utf8"))?.[1];
    if (!alias || count.has(alias)) return c;
    return {
      ...c,
      name: alias,
      importLine: `import { ${alias} } from "${spec}";`,
    };
  });
}

/**
 * A component documented on more than one story file (MonthGroup and its
 * "sticky" study) is ONE entry: the one with a page wins, and the others'
 * when-to-use lines and keyboard rows join it.
 */
function mergeSubStories(list: ComponentFacts[]): ComponentFacts[] {
  const byKey = new Map<string, ComponentFacts>();
  for (const c of list) {
    const key = `${c.name}|${c.source ?? c.folder}`;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, c);
      continue;
    }
    const [keep, drop] = prev.docsId || !c.docsId ? [prev, c] : [c, prev];
    const union = <T>(a: T[], b: T[]) => [
      ...a,
      ...b.filter((x) => !a.includes(x)),
    ];
    byKey.set(key, {
      ...keep,
      whenToUse: union(keep.whenToUse, drop.whenToUse),
      whenNot: union(keep.whenNot, drop.whenNot),
      instead: [...keep.instead, ...drop.instead],
      ask: [...keep.ask, ...drop.ask],
      alsoCalled: union(keep.alsoCalled, drop.alsoCalled),
      keyboard: [...keep.keyboard, ...drop.keyboard],
      related: union(keep.related, drop.related),
      ...(keep.anatomy || drop.anatomy
        ? { anatomy: keep.anatomy ?? drop.anatomy }
        : {}),
      ...(keep.knownIssues || drop.knownIssues
        ? {
            knownIssues: [
              ...(keep.knownIssues ?? []),
              ...(drop.knownIssues ?? []),
            ],
          }
        : {}),
      ...(keep.tokens || drop.tokens
        ? { tokens: union(keep.tokens ?? [], drop.tokens ?? []) }
        : {}),
    });
  }
  return [...byKey.values()];
}

// ── Choose a component ─────────────────────────────────────────────────────

export interface ChooseRow {
  /** The task, as the page phrases it. */
  intent: string;
  /** Component name the intent leads to. */
  component: string;
  /** Docs id of that component's page, when it has one. */
  docsId: string | null;
  importLine?: string;
  group: string;
  /** Which page's chapter 03 the row comes from. */
  from: string;
  /**
   * Other pages that send a reader here with the same words (merged
   * near-duplicate Instead rows): "instead of Callout, Checklist, EmptyState".
   */
  alsoFrom?: string[];
  /**
   * `use`: the component's own chapter 03. `instead`: another page's "not me,
   * use this". `purpose`: no chapter 03 names a task for it, so its purpose
   * sentence stands in, and the search can still reach it.
   */
  kind: "use" | "instead" | "purpose";
  /** The component's purpose line; the search reads it too. */
  purpose?: string;
  /**
   * The props an Instead line names with its target ("`ui/tabs` with
   * `variant="lens"`"): the row is only right with them.
   */
  props?: string[];
}

type Lookup = (raw: string) => ComponentFacts | null;

/** Finds a component by its name, its folder or the PascalCase of a kebab name. */
function componentLookup(components: ComponentFacts[]): Lookup {
  const byName = new Map(components.map((c) => [c.name.toLowerCase(), c]));
  const byFolder = new Map(
    components.map((c) => [
      basename(c.folder)
        .replace(/\.svelte$/, "")
        .toLowerCase(),
      c,
    ]),
  );
  return (raw) => {
    const last = raw
      .split("/")
      .pop()!
      .replace(/\.svelte$/, "");
    return (
      byName.get(last.toLowerCase()) ??
      byFolder.get(last.toLowerCase()) ??
      byName.get(pascal(last).toLowerCase()) ??
      null
    );
  };
}

/**
 * Resolve an "Instead" target (`ui/status-pill`, `Components/Status & identity/StatusPill`,
 * `` `EmptyState` ``, "SegmentedControl with variant=lens") to a component.
 */
export function resolveTarget(
  text: string,
  components: ComponentFacts[],
): ComponentFacts | null {
  const find = componentLookup(components);
  // A path or a PascalCase name says "component"; a lower-case backtick
  // token is as likely a prop (`label`, `children`) and comes last, so a path
  // named later in the line wins over an earlier prop. A line that resolves
  // to its own page is dropped later, in chooseRows.
  const ticks = [...text.matchAll(/`([^`]+)`/g)].map((m) => m[1]!);
  const strong = (t: string) => t.includes("/") || /^[A-Z]/.test(t);
  const candidates = [
    ...[
      ...text.matchAll(
        /\b((?:ui|Components|Composites)\/[\w-]+(?:\/[\w-]+)?)/g,
      ),
    ].map((m) => m[1]!),
    ...ticks.filter(strong),
    ...[...text.matchAll(/\b([A-Z][a-z]+(?:[A-Z][a-z0-9]*)+)\b/g)].map(
      (m) => m[1]!,
    ),
    ...ticks.filter((t) => !strong(t)),
  ];
  for (const raw of candidates) {
    const hit = find(raw);
    if (hit) return hit;
  }
  return null;
}

/** A path that says "component"; a title's group may hold an ampersand. */
const REF_PATH =
  /\b(?:(?:Components|Composites)\/[\w-]+(?: & [\w-]+)?(?:\/[\w-]+)?|(?:ui|layout|forms)\/[\w-]+(?:\/[\w-]+)?)/g;
/** An identifier alone, as a tag, or with its attributes: `Dialog.Content`, `<Money kind>`, `EmptyState variant="empty"`. */
const REF_TICK =
  /^(?:([A-Z]\w*(?:\.[A-Z]\w*)*)(?:\s+[a-z][\w-]*=.*)?|<([A-Z]\w*(?:\.[A-Z]\w*)*)[^>]*>)$/;

/**
 * Every component an Instead line's target text names, in order. A path and a
 * backticked PascalCase identifier claim to be a component, so one that is not
 * in the index is `unresolved`. A plain word counts only when it is exactly a
 * component's name ("→ Select."), and is never a claim. A lower-case code span
 * (`variant="lens"`) is a prop.
 */
function insteadRefs(
  text: string,
  find: Lookup,
): { targets: string[]; unresolved: string[] } {
  const refs: { at: number; raw: string; claim: boolean }[] = [];
  // Blank what is read, at its length, so the positions stay the text's own.
  const blank = (s: string) => " ".repeat(s.length);
  const rest = text
    .replace(REF_PATH, (raw, at: number) => {
      refs.push({ at, raw, claim: true });
      return blank(raw);
    })
    .replace(/`([^`]+)`/g, (span, code: string, at: number) => {
      const m = REF_TICK.exec(code.trim());
      const raw = m?.[1] ?? m?.[2];
      // All capitals is an abbreviation (`URL`), not an identifier.
      if (raw && /[a-z]/.test(raw)) refs.push({ at, raw, claim: true });
      return blank(span);
    });
  for (const m of rest.matchAll(/\b[A-Z]\w*(?:\.[A-Z]\w*)*/g))
    refs.push({ at: m.index, raw: m[0], claim: false });
  const targets = new Set<string>();
  const unresolved = new Set<string>();
  for (const { raw, claim } of refs.sort((a, b) => a.at - b.at)) {
    // A compound's part (`Dialog.Content`) is its family's component.
    const own = raw.replace(/\..*$/, "");
    const hit = find(own);
    if (hit && (claim || hit.name === own)) targets.add(hit.name);
    else if (claim) unresolved.add(raw);
  }
  return { targets: [...targets], unresolved: [...unresolved] };
}

/**
 * The components an Instead line names that no index entry answers to: the
 * second target of a line too, which `resolveTarget` never looks at.
 */
export function unresolvedTargets(
  text: string,
  components: ComponentFacts[],
): string[] {
  return insteadRefs(text, componentLookup(components)).unresolved;
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Words that carry no task on their own: "A total with a breakdown" has two
 * content words. "Other" and "another" too: "Any other status chip" only
 * means something beside the page that says it.
 */
const STOP = new Set(
  "a an the of on in at to for with and or by from that this is are be as it its than not no any other another".split(
    " ",
  ),
);

/**
 * The content words of a task, folded: "On the phone, spatial" has two
 * (phone, spatial), "Any other lifecycle state" four.
 */
export function contentWords(s: string): string[] {
  return foldIntent(s)
    .split(" ")
    .filter((w) => w && !STOP.has(w));
}

/** `a` says no more than `b`: every content word of `a` is in `b`. */
const within = (a: string[], b: string[]) => a.every((w) => b.includes(w));

/**
 * The props an Instead line names in the clause of its target: "`ui/tabs`
 * with `variant="lens"`, which sets …" gives `variant="lens"`; a second
 * target after "or" or a comma is another clause.
 */
export function insteadWith(use: string): string[] {
  const clause = use.split(/,|;|\.\s|\bor\b|\bwhich\b/)[0] ?? "";
  if (!/\bwith\b/.test(clause)) return [];
  const after = clause.slice(clause.search(/\bwith\b/));
  return [...after.matchAll(/`([^`]+)`/g)]
    .map((m) => m[1]!)
    .filter((t) => /^[a-z][\w-]*(=.+)?$/.test(t));
}

/**
 * A prop a page names by a retired alias (`variant="safe"`) reads as its
 * canonical value (`variant="success"`): the chooser never recommends a name
 * the component only keeps for old callers.
 */
export function canonicalProps(
  props: string[],
  target: Pick<ComponentFacts, "deprecatedVariants" | "deprecatedSizes">,
): string[] {
  const axes: Record<string, Record<string, string> | undefined> = {
    variant: target.deprecatedVariants,
    size: target.deprecatedSizes,
  };
  return props.map((p) => {
    const m = /^(\w+)="([^"]+)"$/.exec(p);
    const to = m ? axes[m[1]!]?.[m[2]!] : undefined;
    return m && to ? `${m[1]}="${to}"` : p;
  });
}

/**
 * The key two intents share when they say the same thing: case, accents,
 * punctuation and a leading article dropped ("A date" and "Date" are one).
 */
export function foldIntent(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]s\b/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/^\s*(a|an|the)\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The fewest CONTENT words (contentWords) an "Instead" situation needs to
 * stand on its own as a task. Below it ("Ask first", "List of actions", "On
 * the phone, spatial") the phrase only made sense next to the page it came
 * from; out of that context it padded the Choose page with rows nobody can
 * act on. Exception: when such a short line is the ONLY way a
 * task reaches its target, it stays, because "Irreversible (instead of
 * InlineConfirm)" is still the one answer to "irreversible". Dropping it left
 * ConfirmDialog, DateField and BottomSheet with no task at all.
 */
export const MIN_INSTEAD_WORDS = 3;

/**
 * Words that only point at the page they were written on: "Before → `ui/ConfirmDialog`"
 * says nothing beside "instead of ResultBalance". A short row that is one of
 * these never stands in, even for a target with no other row.
 */
const CONTEXT_ONLY = new Set(
  "before after first then here there also else otherwise inline".split(" "),
);

/**
 * Two Instead rows for one target say the same thing when they share at least
 * two content words and at least half of the shorter row's: "A single gap
 * with a jump target" and "A blocking gap with a jump target" (ProblemFlag,
 * from Checklist and EmptyState). They merge into one row naming every source.
 */
export function sameSituation(a: string[], b: string[]): boolean {
  const shared = a.filter((w) => b.includes(w)).length;
  return shared >= 2 && shared / Math.min(a.length, b.length) >= 0.5;
}

export function chooseRows(components: ComponentFacts[]): ChooseRow[] {
  const rows: ChooseRow[] = [];
  /** Short Instead rows, kept aside until it is known whether their target has any other row. */
  const short: ChooseRow[] = [];
  const names = new Set(components.map((c) => c.name));
  const push = (r: ChooseRow) => {
    if (r.intent.length < 4) return;
    // A "task" that is only a component name says nothing; one that is only
    // a quoted phrase („What happens next?“) names a UI idea, not a task.
    // A single plain word ("Irreversible") is a situation, not a name.
    const bare = r.intent.trim().replace(/^`|`$/g, "");
    if (/^[A-Z][a-z0-9]*[A-Z][A-Za-z0-9]*$/.test(bare) || names.has(bare))
      return;
    if (/^[„“"”].*[“”"]$/.test(r.intent.trim())) return;
    if (
      r.kind === "instead" &&
      contentWords(r.intent).length < MIN_INSTEAD_WORDS
    ) {
      const words = contentWords(r.intent);
      if (words.length > 0 && !words.every((w) => CONTEXT_ONLY.has(w)))
        short.push(r);
      return;
    }
    rows.push(r);
  };
  for (const c of components) {
    if (!c.docsId) continue;
    // The first "Yes" is the component's core intent; later ones count only
    // when they read as a task ("For …", "When …"), not as a rule of use
    // ("With `disabled` when …", "In the order of …").
    const intents = c.whenToUse.filter(
      (yes, i) => i === 0 || /^(When|For|Where|To|Anywhere|Any)\b/i.test(yes),
    );
    for (const yes of intents) {
      push({
        intent: capitalise(firstSentence(yes)),
        component: c.name,
        docsId: c.docsId,
        ...(c.importLine ? { importLine: c.importLine } : {}),
        group: c.group,
        from: c.name,
        kind: "use",
        ...(c.purpose ? { purpose: c.purpose } : {}),
      });
    }
    for (const alt of c.instead) {
      if (!alt.when) continue;
      const target = resolveTarget(alt.use, components);
      // A page never sends a reader to itself, and never to a component
      // the kit has retired.
      if (!target || target.name === c.name || target.status === "deprecated")
        continue;
      const props = canonicalProps(insteadWith(alt.use), target);
      push({
        intent: capitalise(firstSentence(alt.when)),
        component: target.name,
        docsId: target.docsId,
        ...(target.importLine ? { importLine: target.importLine } : {}),
        group: target.group,
        from: c.name,
        kind: "instead",
        ...(target.purpose ? { purpose: target.purpose } : {}),
        ...(props.length ? { props } : {}),
      });
    }
  }
  // One row per thing said: a row whose words another row for the same
  // component already says ("A total with a breakdown" beside "A money
  // total with a breakdown") folds into it. The longer phrasing stays, and a
  // page's own Yes line beats another page's pointer to it.
  const words = rows.map((r) => contentWords(r.intent));
  const says = (o: number, r: number) =>
    words[o]!.length > words[r]!.length ||
    (rows[o]!.kind === "use" && rows[r]!.kind === "instead") ||
    (rows[o]!.kind === rows[r]!.kind && o < r);
  const kept = rows.filter(
    (r, i) =>
      !rows.some(
        (o, j) =>
          j !== i &&
          o.component === r.component &&
          words[i]!.length > 0 &&
          within(words[i]!, words[j]!) &&
          !(r.kind === "use" && o.kind === "instead") &&
          says(j, i),
      ),
  );
  const merged = mergeInstead(kept);
  // A short Instead line stands in only for a target nothing else reaches,
  // once per thing said ("A date" and "Date" are one).
  const reached = new Set(merged.map((r) => r.component));
  const seen = new Set<string>();
  for (const r of short) {
    const key = `${r.component}→${foldIntent(r.intent)}`;
    if (reached.has(r.component) || seen.has(key)) continue;
    seen.add(key);
    merged.push(r);
  }
  // A component no chapter 03 sends anyone to still has its purpose
  // sentence: that becomes its row, so the search reaches it by what it is
  // for and "Not reachable from a task yet" holds only what has neither.
  const withTask = new Set(merged.map((r) => r.component));
  for (const c of components) {
    if (withTask.has(c.name) || !c.purpose || isPattern(c)) continue;
    merged.push({
      intent: firstSentence(c.purpose),
      component: c.name,
      docsId: c.docsId,
      ...(c.importLine ? { importLine: c.importLine } : {}),
      group: c.group,
      from: c.name,
      kind: "purpose",
      purpose: c.purpose,
    });
  }
  // Group, component, its own tasks before the ones other pages send; within
  // those, the order the page wrote them (a stable sort keeps it): Button's
  // core "When a click does something" leads, not whatever sorts first.
  const KIND_ORDER = { use: 0, purpose: 1, instead: 2 } as const;
  return merged.sort(
    (a, b) =>
      a.group.localeCompare(b.group) ||
      a.component.localeCompare(b.component) ||
      KIND_ORDER[a.kind] - KIND_ORDER[b.kind],
  );
}

const isPattern = (c: ComponentFacts) =>
  c.group === "Patterns" || Boolean(c.title?.startsWith("Patterns/"));

/**
 * Fold Instead rows for one target that describe the same situation
 * (sameSituation) into one: the longest phrasing stays, every source page is
 * named. Grouped transitively, so four near-duplicate ProblemFlag rows become
 * one row "instead of Callout, Checklist, EmptyState, ListStatusPill".
 */
function mergeInstead(rows: ChooseRow[]): ChooseRow[] {
  const words = rows.map((r) => contentWords(r.intent));
  const parent = rows.map((_, i) => i);
  const find = (i: number): number =>
    parent[i] === i ? i : (parent[i] = find(parent[i]!));
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i]!;
      const b = rows[j]!;
      if (a.kind !== "instead" || b.kind !== "instead") continue;
      if (a.component !== b.component) continue;
      if (sameSituation(words[i]!, words[j]!)) parent[find(j)] = find(i);
    }
  }
  const groups = new Map<number, number[]>();
  rows.forEach((_, i) => {
    const root = find(i);
    groups.set(root, [...(groups.get(root) ?? []), i]);
  });
  const out: ChooseRow[] = [];
  for (const [root, members] of groups) {
    if (members.length === 1) {
      out.push(rows[root]!);
      continue;
    }
    // The longest phrasing; on a tie, the one written first.
    const lead = members.reduce((best, i) =>
      rows[i]!.intent.length > rows[best]!.intent.length ? i : best,
    );
    const sources = [...new Set(members.map((i) => rows[i]!.from))].sort();
    const head = rows[lead]!;
    const others = sources.filter((s) => s !== head.from);
    const props = [...new Set(members.flatMap((i) => rows[i]!.props ?? []))];
    out.push({
      ...head,
      ...(others.length ? { alsoFrom: others } : {}),
      ...(props.length ? { props } : {}),
    });
  }
  return out;
}

/** A component the Choose page cannot reach: no task in any chapter 03 names it. */
export interface ChooseMissing {
  component: string;
  docsId: string | null;
  group: string;
  /** The search reads it, as it reads a row's. */
  purpose?: string;
}

export function chooseMissing(
  components: ComponentFacts[],
  rows: ChooseRow[],
): ChooseMissing[] {
  const reached = new Set(rows.map((r) => r.component));
  return components
    .filter((c) => !isPattern(c))
    .filter((c) => !reached.has(c.name))
    .map((c) => ({
      component: c.name,
      docsId: c.docsId,
      group: c.group,
      ...(c.purpose ? { purpose: c.purpose } : {}),
    }))
    .sort((a, b) => a.component.localeCompare(b.component));
}

// ── the published files ────────────────────────────────────────────────────

/**
 * `schemaVersion` stays 1: `package`, `pages`, `lookAxes`, and per component `parts`,
 * `examples`, `doDont`, `ask`, `alsoCalled` and an Instead row's `targets`
 * (and `repoRules` in an internal build) were added beside the fields a consumer already reads; none changed shape or meaning.
 * A change that does (a field renamed or removed) bumps it.
 */
export interface KitIndex {
  schemaVersion: 1;
  name: string;
  description: string;
  generatedBy: string;
  rules: string[];
  /** The repo's own working rules: internal builds only. */
  repoRules?: string[];
  /** Package identity and setup, derived from packages/*. */
  package: PackageFacts;
  /** The Start and Foundations pages, each with a Markdown twin `p/<slug>.md`. */
  pages: Omit<DocPageFacts, "source">[] | DocPageFacts[];
  components: ComponentFacts[];
  tokens: TokenFacts[];
  /** The look axes an app sets by attribute, by name, each with its knobs. */
  lookAxes: Record<string, LookAxisFacts>;
  /** The API charter's rules (CHARTER.md in @aurora/svelte): ids an agent can cite. */
  charter?: { source: string; rules: { id: string; title: string }[] };
}

/** One look axis: its attribute, its values, and what each preset sets. */
export interface LookAxisFacts {
  attribute: string;
  /** What the axis decides, in one sentence. */
  does: string;
  /** The named presets; every axis also takes `custom`. */
  presets: string[];
  /** Per preset: what it is for, and what it still guarantees. */
  about: LookAxis["about"];
  default: string;
  /** The preset `prefers-contrast: more` takes. */
  moreContrast?: string;
  knobs: {
    name: string;
    type: string;
    description: string;
    values: Record<string, string>;
  }[];
}

const lookAxes = Object.entries(LOOK_AXES) as [string, LookAxis][];

/** The look axes, from `LOOK_AXES` and the tokens that carry `look`. */
export function lookAxisFacts(): Record<string, LookAxisFacts> {
  return Object.fromEntries(
    lookAxes.map(([name, axis]) => [
      name,
      {
        attribute: axis.attribute,
        does: axis.does,
        presets: [...axis.presets],
        about: axis.about,
        default: axis.default,
        ...(axis.moreContrast === undefined
          ? {}
          : { moreContrast: axis.moreContrast }),
        knobs: TOKENS.flatMap((t) =>
          t.look?.axis === name
            ? [
                {
                  name: `--${t.name}`,
                  type: t.type,
                  description: t.description,
                  values: { ...t.look.presets },
                },
              ]
            : [],
        ),
      },
    ]),
  );
}

/** The few rules an agent must know before it builds with Aurora. */
export const AGENT_RULES = [
  "Reuse a kit component unchanged; compose kit components before anything custom.",
  "Visible words are the app's own, in its language and voice; Aurora's words come from the message pack set at the app's root.",
  "Money is integer cents, rendered only through formatMoney / Money with tabular numerals.",
  "Touch targets are at least 44x44 px on phones; focus is always visible.",
  "The brand colour marks identity and the one primary action, never a number, a status or a chart series.",
];

/** The rules for working in the repo that builds Aurora: an internal build only. */
export const REPO_RULES = [
  "Kit first: reuse a kit component unchanged, else compose kit components, else add a variant in the kit file, else a new kit component with a written reason.",
  "Every screen is verified rendered at 390 and 1440, in Light and Dark, with its states.",
  "Never import from $lib/server in ui/**; stories invent data from $lib/kit/fixtures.",
];

/**
 * What the public build (`KIT_PUBLIC=1`) says of a component:
 * Stable, Beta or Deprecated (the same word both sites show), and no
 * provenance, caller counts, lineage or maintainer notes. A note that reads as
 * a caveat for a consumer stays as a plain sentence (no date, no path).
 */
const MAINTAINER_NOTE =
  /\bcallers?\b|data-slot|anatomy|\bB\d\b|§|\.(?:svelte|ts|md)\b|\btests?\b|\bstatus ladder\b|\breview\b/i;
export function publicFacts<T extends ComponentFacts>(
  c: T,
  opts: EmitOptions = {},
): T {
  const { statusReason: _reason, lineage: _lineage, knownIssues, ...rest } = c;
  const caveats = (knownIssues ?? []).filter(
    (k) => k.kind === "note" && !MAINTAINER_NOTE.test(k.what),
  );
  // Every sentence a consumer reads is a consumer's sentence: the decision
  // parentheticals and the notes about an owner pick stay in the internal build.
  const say = (s: string) => publicSentence(componentRefs(s, opts));
  const list = (rows: string[]) => rows.map(say).filter(Boolean);
  const props = (ps: PropFacts[]) =>
    ps.map((p) => {
      const { description, ...more } = p;
      const said = description ? say(description) : "";
      return said ? { ...more, description: said } : more;
    });
  return {
    ...rest,
    ...(rest.purpose ? { purpose: say(rest.purpose) } : {}),
    whenToUse: list(rest.whenToUse),
    whenNot: list(rest.whenNot),
    instead: rest.instead
      .map((i) => ({
        when: say(i.when),
        use: say(i.use),
        // A public file names only the components it lists.
        targets: i.targets.filter((t) => opts.known?.has(t) ?? true),
      }))
      .filter((i) => i.use),
    ask: rest.ask
      .map((a) => ({ question: say(a.question), decides: say(a.decides) }))
      .filter((a) => a.question),
    alsoCalled: list(rest.alsoCalled),
    keyboard: rest.keyboard
      .map((k) => ({ keys: say(k.keys) || k.keys, effect: say(k.effect) }))
      .filter((k) => k.effect),
    ...(rest.anatomy
      ? {
          anatomy: rest.anatomy.map((a) => ({
            ...a,
            label: say(a.label) || a.label,
          })),
        }
      : {}),
    props: props(rest.props),
    ...(rest.parts
      ? { parts: rest.parts.map((p) => ({ ...p, props: props(p.props) })) }
      : {}),
    ...(rest.doDont
      ? {
          doDont: rest.doDont.map((d) => ({
            ...d,
            goodWhy: say(d.goodWhy),
            badWhy: say(d.badWhy),
          })),
        }
      : {}),
    source: null,
    status: publicStatus(
      c.status === "stable"
        ? "stable"
        : c.status === "gap"
          ? "gap"
          : "unverified",
      c.deprecated === true || c.status === "deprecated",
    ),
    ...(caveats.length
      ? {
          knownIssues: caveats
            .map((k) => ({ ...k, what: say(k.what), date: "", where: "" }))
            .filter((k) => k.what),
        }
      : {}),
  } as unknown as T;
}

/**
 * The components a public file may list: a core component with a docs page.
 * Product components and the undocumented ones import from the app
 * (`$lib/components/...`), which no consumer can resolve.
 */
export const isPublicComponent = (c: ComponentFacts): boolean =>
  c.layer === "core" && c.docsId !== null;

export interface EmitOptions {
  /** KIT_PUBLIC=1: the files the world reads. */
  publicBuild?: boolean;
  /** The site's address (KIT_SITE_URL), for the links a note to another component carries. */
  base?: string;
  /** The components a public file may link, name → slug of its `c/<slug>.md`. */
  known?: ReadonlyMap<string, string>;
}

/** The name → slug of the components a public file lists. */
export function publicNames(components: ComponentFacts[]): Map<string, string> {
  const listed = components.filter(isPublicComponent);
  const slugs = componentSlugs(listed);
  return new Map(listed.map((c) => [c.name, slugs.get(keyOf(c))!]));
}

/**
 * A repo path a note uses to point at another component (`ui/dropdown-menu`,
 * `ui/hero-field/AmountField`) is a name a consumer can use: `DropdownMenu`,
 * linked to its page when the build lists it. Nobody can import `ui/...`.
 */
export function componentRefs(text: string, opts: EmitOptions = {}): string {
  return text.replace(
    /`ui\/([\w-]+)(?:\/([A-Za-z0-9]+))?`/g,
    (_m, folder: string, file: string | undefined) => {
      const name =
        file && /^[A-Z]/.test(file)
          ? file
          : /^[A-Z]/.test(folder)
            ? folder
            : pascal(folder);
      const slug = opts.known?.get(name);
      return slug
        ? `[${name}](${opts.base ?? ""}/c/${slug}.md)`
        : `\`${name}\``;
    },
  );
}

export function kitIndex(
  components: ComponentFacts[],
  opts: EmitOptions = {},
): KitIndex {
  const pub = opts.publicBuild === true;
  const emit: EmitOptions = {
    ...opts,
    known: opts.known ?? publicNames(components),
  };
  const listed = pub
    ? components.filter(isPublicComponent).map((c) => publicFacts(c, emit))
    : components;
  return {
    schemaVersion: 1,
    name: "Aurora Handbook",
    description:
      "Aurora, a multi-app design system for SvelteKit (Svelte 5, Tailwind 4, bits-ui). Component index for agents: status, import line, props, variants, when to use and what to use instead; plus the design tokens with their Light and Dark values.",
    generatedBy: "pnpm kit:gen (apps/docs/scripts/kit-index.ts)",
    rules: AGENT_RULES,
    ...(pub ? {} : { repoRules: REPO_RULES }),
    package: packageFacts(),
    pages: docPages().map(({ title, slug, docsId, source }) => ({
      title,
      slug,
      docsId,
      ...(pub ? {} : { source }),
    })),
    components: listed.map((c) => (c.inHandbook ? c : { ...c, docsId: null })),
    tokens: tokenFacts().map((t) =>
      pub && "description" in t && typeof t.description === "string"
        ? { ...t, description: publicSentence(t.description) || undefined }
        : t,
    ),
    lookAxes: lookAxisFacts(),
  };
}

function link(base: string, docsId: string): string {
  return `${base}/?path=/docs/${docsId}`;
}

// ── Start and Foundations pages: p/<slug>.md ──────────────────────────────

/** A docs page that is not a component: where an agent reads the rules, not the props. */
export interface DocPageFacts {
  title: string;
  /** The address of its Markdown twin, `p/<slug>.md` (`pageSlug`). */
  slug: string;
  docsId: string;
  /** The MDX file, relative to the repo. */
  source: string;
}

/** The pages of the Start and Foundations roots, each with the MDX text its twin carries. */
export function docPages(): (DocPageFacts & { text: string })[] {
  const stories = storyFacts();
  const out: (DocPageFacts & { text: string })[] = [];
  for (const file of libFiles(
    (p) => p.endsWith(".mdx") && inHandbook(rel(p)),
  )) {
    const text = readFileSync(file, "utf8");
    const own = /<Meta\s[^>]*title=["']([^"']+)["']/.exec(text)?.[1];
    const title = own ?? stories.find((st) => st.mdx === rel(file))?.title;
    if (!title || !/^(Start|Foundations)\//.test(title)) continue;
    const shown = destination(title);
    out.push({
      title: shown,
      slug: pageSlug(shown),
      docsId: docsIdOf(title),
      source: rel(file),
      text,
    });
  }
  return out.sort((a, b) => a.source.localeCompare(b.source));
}

export interface PageOptions extends EmitOptions {
  /** The chooser's rows (`chooseRows`), for the Choose a component page. */
  choose?: ChooseRow[];
  /** The icons the app imports, for the Icons page. */
  icons?: { name: string; callers: number }[];
}

/** The data a page's block draws, as Markdown lines under a heading the page may already have. */
function pageData(
  slug: string,
  opts: PageOptions,
): { heading: string; lines: string[] } | null {
  if (slug === "start-choose-a-component" && opts.choose?.length) {
    const rows = opts.choose
      .filter((r) => !!r.importLine)
      .map((r) => ({
        ...r,
        intent: opts.publicBuild ? publicSentence(r.intent) : r.intent,
      }))
      .filter((r) => r.intent);
    return {
      heading: "Intent to component",
      lines: [
        "| I want to | Component | Import |",
        "|---|---|---|",
        ...rows.map(
          (r) =>
            `| ${cell(r.intent)} | ${r.component} | \`${cell(r.importLine ?? "")}\` |`,
        ),
      ],
    };
  }
  if (slug === "foundations-icons" && opts.icons?.length)
    return {
      heading: "What the app really imports",
      lines: [
        opts.icons
          .map((i) =>
            opts.publicBuild ? `\`${i.name}\`` : `\`${i.name}\` (${i.callers})`,
          )
          .join(", "),
      ],
    };
  return null;
}

/** Put `lines` at the end of the section headed `heading`, or add the section. */
function insertSection(body: string, heading: string, lines: string[]): string {
  const re = new RegExp(
    `^## ${heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`,
    "m",
  );
  const m = re.exec(body);
  if (!m) return `${body}\n\n## ${heading}\n\n${lines.join("\n")}`;
  const from = m.index + m[0].length;
  const next = body.slice(from).search(/^## /m);
  const end = next < 0 ? body.length : from + next;
  return `${body.slice(0, end).trimEnd()}\n\n${lines.join("\n")}\n\n${body.slice(end)}`.trimEnd();
}

/**
 * A heading whose section is only a specimen (a Canvas the twin cannot carry)
 * is noise to an agent: drop it, unless a deeper heading follows.
 */
export function dropEmptyHeadings(body: string): string {
  const lines = body.split("\n");
  const keep: string[] = [];
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!;
    if (/^```/.test(l)) inFence = !inFence;
    const h = !inFence ? /^(#{2,6}) /.exec(l) : null;
    if (h) {
      let j = i + 1;
      while (j < lines.length && lines[j]!.trim() === "") j++;
      const next = j < lines.length ? /^(#{1,6}) /.exec(lines[j]!) : null;
      if (j >= lines.length || (next && next[1]!.length <= h[1]!.length)) {
        i = j - 1;
        continue;
      }
    }
    keep.push(l);
  }
  return keep.join("\n").replace(/\n{3,}/g, "\n\n");
}

/**
 * Start/API charter renders its rules from a story the twin cannot carry: put
 * CHARTER.md's reference component and every rule (id, title, prose, Do and
 * Don't) under the page's own headings, so an agent reading the twin or
 * llms-full.txt reads what each rule requires.
 */
function withCharter(body: string): string {
  const file = join(REPO, CHARTER_PATH);
  if (!existsSync(file)) return body;
  const md = readFileSync(file, "utf8");
  const fence = (lang: string, code: string) => ["```" + lang, code, "```"];
  const reference = charterReference(md).flatMap((b, i) => [
    ...(i ? [""] : []),
    ...fence(b.lang, b.code),
  ]);
  const rules = charterSections(md).flatMap((s) => [
    "",
    `### ${s.id}: ${s.title}`,
    "",
    s.text,
    ...(s.do ? ["", "Do:", "", ...fence(s.doLang ?? "svelte", s.do)] : []),
    ...(s.dont
      ? ["", "Don't:", "", ...fence(s.dontLang ?? "svelte", s.dont)]
      : []),
  ]);
  if (reference.length)
    body = insertSection(body, "A reference component", reference);
  return insertSection(body, "The rules", rules.slice(1));
}

/** One page's Markdown twin: its prose as the MDX says it, with its address. */
export function pageMd(
  page: DocPageFacts & { text: string },
  base = "",
  opts: PageOptions = {},
): string {
  let body = prose(page.text, opts.publicBuild).replace(
    /\]\(\?path=/g,
    `](${base}/?path=`,
  );
  // A page whose body is a data block (the chooser, the icon list) is an empty
  // twin without its data: emit the rows the block renders.
  const extra = pageData(page.slug, opts);
  if (extra) body = insertSection(body, extra.heading, extra.lines);
  if (page.slug === "start-api-charter") body = withCharter(body);
  body = dropEmptyHeadings(body);
  // A page that opens with its own H1 keeps it; one that does not (Dataviz) gets the title.
  const head = /^# /m.test(body.split("\n").slice(0, 3).join("\n"))
    ? ""
    : `# ${page.title.split("/").pop()}\n\n`;
  const where = opts.publicBuild
    ? `Page: ${link(base, page.docsId)}`
    : `Source: ${page.source} · Page: ${link(base, page.docsId)}`;
  return `${head}${body}\n\n---\n\n${where}\n`;
}

// ── per-component facts: kit-components.json and c/<slug>.md ──────────────

export { kebab };

/**
 * Every component's slug: the kebab of its name, the address of its
 * `c/<slug>.md` and of its Atlas page (`#/c/<slug>`). A name kebabs to
 * one slug; should two ever collide, the later one takes its folder as a
 * prefix, so no slug is ever shared (kit-index.test.ts holds that).
 */
export function componentSlugs(
  components: ComponentFacts[],
): Map<string, string> {
  const out = new Map<string, string>();
  const taken = new Set<string>();
  for (const c of components) {
    let slug = kebab(c.name);
    if (taken.has(slug))
      slug = `${basename(c.folder)
        .replace(/\.svelte$/, "")
        .toLowerCase()}-${slug}`;
    taken.add(slug);
    out.set(keyOf(c), slug);
  }
  return out;
}

const keyOf = (c: ComponentFacts) => `${c.name}|${c.folder}`;

export interface HistoryRow {
  date: string;
  subject: string;
  sha: string;
}

/**
 * One component with everything the build knows about it, joined once here so
 * no consumer re-joins five files: the agent facts, its slug, the status rung
 * kit-gen measured with the tests that hold it, the app files that call it and
 * its shared history. Atlas reads this file (generated/kit-components.json).
 */
export interface KitComponentRow extends ComponentFacts {
  slug: string;
  hasStory: boolean;
  hasLocalTest: boolean;
  /** Tests that hold the component in place (the ladder's guards). */
  guards: string[];
  /** App files that import it (kit-gen's CALLER_RULE). */
  callers: string[];
  history: HistoryRow[];
}

export interface RowInputs {
  status: {
    folder: string;
    hasStory: boolean;
    hasLocalTest: boolean;
    guards: string[];
  }[];
  usage: { component: string; callers: string[] }[];
  changelog: { folder: string; entries: HistoryRow[] }[];
}

export function componentRows(
  components: ComponentFacts[],
  inputs: RowInputs,
): KitComponentRow[] {
  const slugs = componentSlugs(components);
  const status = new Map(inputs.status.map((r) => [r.folder, r]));
  const usage = new Map(inputs.usage.map((r) => [r.component, r.callers]));
  const history = new Map(inputs.changelog.map((r) => [r.folder, r.entries]));
  return components.map((c) => {
    const st = status.get(c.folder);
    return {
      ...c,
      slug: slugs.get(keyOf(c))!,
      hasStory: st?.hasStory ?? false,
      hasLocalTest: st?.hasLocalTest ?? false,
      guards: st?.guards ?? [],
      callers: usage.get(c.name) ?? [],
      history: history.get(c.folder) ?? [],
    };
  });
}

const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

/**
 * `c/<slug>.md`: one component, for an agent that wants one page rather than
 * the whole index. Every line is a fact the index already holds; nothing is
 * typed here. `base` is the site's address (KIT_SITE_URL), "" for root-relative.
 */
export function componentMd(
  row: KitComponentRow,
  base = "",
  opts: EmitOptions = {},
): string {
  const pub = opts.publicBuild === true;
  // The public file carries what a consumer needs: Stable, Beta or
  // Deprecated, never the ladder's evidence (callers, guards, provenance).
  const c = pub ? publicFacts(row, { ...opts, base }) : row;
  const L: string[] = [`# ${c.name}`, ""];
  if (c.purpose) L.push(c.purpose, "");
  L.push(
    `- Status: ${c.status}${c.statusReason ? ` (${c.statusReason})` : ""}`,
    ...(pub ? [] : [`- Layer: ${c.layer}`]),
  );
  if (c.title)
    L.push(
      `- Handbook: [${c.title}](${c.docsId && c.inHandbook ? link(base, c.docsId) : base + "/"})`,
    );
  if (c.source && !pub) L.push(`- Source: \`${c.source}\``);
  if (c.importLine) L.push(`- Import: \`${c.importLine}\``);
  if (c.lineage && !pub) L.push(`- Lineage: ${c.lineage}`);
  L.push("");
  const list = (head: string, rows: string[]) => {
    if (!rows.length) return;
    L.push(`## ${head}`, "", ...rows.map((r) => `- ${r}`), "");
  };
  list("When to use", c.whenToUse);
  list("When not to", c.whenNot);
  list(
    "Instead",
    c.instead.map((i) => (i.when ? `${i.when}: ${i.use}` : i.use)),
  );
  list(
    "Ask first",
    c.ask.map((a) => `${a.question} ${a.decides}`.trim()),
  );
  list("Also called", c.alsoCalled);
  const axis = (
    name: string,
    one: string,
    values: string[],
    old?: Record<string, string>,
  ) => {
    if (!values.length) return;
    L.push(`- ${name}: ${values.map((v) => `\`${v}\``).join(", ")}`);
    if (old && Object.keys(old).length)
      L.push(
        `- Deprecated ${one} names (they still resolve; never in new code): ${Object.entries(
          old,
        )
          .map(([from, to]) => `\`${from}\` → \`${to}\``)
          .join(", ")}`,
      );
  };
  if (c.variants.length || c.sizes.length) {
    L.push("## Variants and sizes", "");
    axis("Variants", "variant", c.variants, c.deprecatedVariants);
    axis("Sizes", "size", c.sizes, c.deprecatedSizes);
    L.push("");
  }
  list(
    "Keyboard",
    c.keyboard.map((k) => `\`${k.keys}\`: ${k.effect}`),
  );
  if (c.anatomy?.length)
    L.push(
      "## Anatomy",
      "",
      ...c.anatomy.map((a) => `${a.n}. ${a.label} (\`${a.selector}\`)`),
      "",
    );
  list(
    "Known issues",
    (c.knownIssues ?? []).map((k) =>
      k.date
        ? `${k.date}${k.kind === "note" ? " (note)" : ""}: ${k.what}${k.where ? ` (${k.where})` : ""}`
        : k.what,
    ),
  );
  if (c.examples?.length)
    L.push(
      "## Example",
      "",
      ...c.examples.flatMap((e) => ["```svelte", e.code, "```", ""]),
    );
  if (c.doDont?.length)
    L.push(
      "## Do and don't",
      "",
      ...c.doDont.flatMap((d) => [
        `**Do:** ${d.goodWhy}`,
        "",
        ...(d.good ? ["```svelte", d.good, "```", ""] : []),
        `**Don't:** ${d.badWhy}`,
        "",
        ...(d.bad ? ["```svelte", d.bad, "```", ""] : []),
      ]),
    );
  const table = (props: PropFacts[]) => [
    "| Prop | Type | Required | Default | Note |",
    "|---|---|---|---|---|",
    ...props.map((p) => {
      // A value prop is used with `bind:` in Svelte 5: say so on the row.
      const said = p.description ?? "";
      const note =
        !p.bindable || said.includes("bind:")
          ? said
          : /\bbindable\b/i.test(said)
            ? `${said} Use \`bind:${p.name}\`.`
            : `${said} Bindable: \`bind:${p.name}\`.`.trim();
      return `| \`${p.name}\` | \`${cell(p.type)}\` | ${p.required ? "yes" : ""} | ${p.default ? `\`${cell(p.default)}\`` : ""} | ${cell(note)} |`;
    }),
    "",
  ];
  if (c.parts?.length) {
    L.push(
      "## Parts",
      "",
      `${c.name} is a family: use the parts together (\`${c.importLine ?? `import * as ${c.name}`}\`, then \`<${c.name}.Root>\`, \`<${c.name}.Content>\`, …). Each part has its own props.`,
      "",
    );
    for (const part of c.parts) {
      L.push(`### ${part.name}`, "");
      if (part.primitive)
        L.push(
          `Passes ${part.primitive.name}'s props through ([bits-ui docs](${part.primitive.docs}))${part.props.length ? "; the ones a caller uses:" : "."}`,
          "",
        );
      if (part.props.length) {
        L.push(...table(part.props));
        const more = inheritsLine(part.inherits);
        if (more) L.push(more, "");
      } else if (part.primitive) continue;
      else if (part.propsType) L.push(`Takes \`${part.propsType}\`.`, "");
      else L.push("No props of its own: it passes its rest props on.", "");
    }
  } else if (c.props.length) {
    L.push("## Props", "", ...table(c.props));
    const more = inheritsLine(c.inherits);
    if (more) L.push(more, "");
  } else if (c.propsType) {
    L.push("## Props", "", `\`${c.propsType}\` (from outside the file)`, "");
  }
  if (c.tokens?.length)
    L.push("## Tokens", "", c.tokens.map((t) => `\`${t}\``).join(", "), "");
  list("Related", c.related);
  if (!pub)
    list(
      "Held in place by",
      row.guards.map((g) => `\`${g}\``),
    );
  return `${L.join("\n").trim()}\n`;
}

/** The Foundations section of llms.txt: each page's Markdown twin, then its docs page. */
function pageLines(base: string, publicBuild = false): string[] {
  const foundations = docPages().filter((p) =>
    p.title.startsWith("Foundations/"),
  );
  if (!foundations.length) return [];
  return [
    "## Foundations",
    "",
    ...foundations.map((p) => {
      const first = firstSentence(
        prose(p.text, publicBuild)
          .split(/\n\n/)
          .find((para) => para && !/^(#|```|\||[-*] |<)/.test(para)) ?? "",
      );
      const short =
        first.length > 160
          ? `${first.slice(0, 157).replace(/\s+\S*$/, "")}…`
          : first;
      return `- [${p.title.split("/").pop()}](${base}/p/${p.slug}.md)${short ? `: ${short}` : ""} [docs](${link(base, p.docsId)})`;
    }),
    "",
  ];
}

/** What llms.txt says of a screen template's `template.json`. */
interface ScreenTemplate {
  id: string;
  title: string;
  purpose: string;
  status: string;
}

/**
 * The whole screens an app copies and makes its own. They are source, not
 * components, so no component line leads to them.
 */
function screenLines(): string[] {
  const root = join(REPO, "packages/svelte/templates");
  const screens = readdirSync(root)
    .map((id) => join(root, id, "template.json"))
    .filter((f) => existsSync(f))
    .map((f) => JSON.parse(readFileSync(f, "utf8")) as ScreenTemplate)
    .filter((s) => s.status !== "deprecated")
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const p = packageFacts();
  const ref = p.channel === "workspace" ? "main" : `v${p.version}`;
  const source = `https://github.com/${p.repository}/tree/${ref}/packages/svelte/templates`;
  return [
    "## Screens",
    "",
    "Whole screens to start from: look here before you build a page from parts. In an app with the package installed, `pnpm exec aurora-templates show <id>` prints when to use one and what to change first, and `pnpm exec aurora-templates add <id>` copies it into the app, where it is the app's own code.",
    "",
    ...screens.map(
      (s) => `- [${s.title}](${source}/${s.id}) (\`${s.id}\`): ${s.purpose}`,
    ),
    "",
  ];
}

/** The look axes in llms.txt: each attribute with the values it offers (a deprecated one is left out), linked to the theming page. */
function lookAxisLines(base: string): string[] {
  return [
    "## Look axes",
    "",
    ...lookAxes.map(([, axis]) => {
      const values = [...axis.presets, "custom"]
        .filter((p) => !axis.about[p]?.deprecated)
        .map((p) => `\`${p}\`${p === axis.default ? " (default)" : ""}`)
        .join(", ");
      return `- [${axis.attribute}](${base}/p/foundations-theming-and-brands.md): ${values}; on the root or any element, the nearest wins. Knobs: \`lookAxes\` in kit.json.`;
    }),
    "",
  ];
}

/**
 * llms.txt: the index, then one line per component (llmstxt.org shape).
 *
 * Each component name links to its `c/<slug>.md` page, which is plain text an
 * agent can read; the docs page is a Storybook URL that returns an empty
 * shell without JavaScript, so it stands second, as `docs`. With a `base`
 * (the composed site: Handbook under /handbook, Atlas at the root) the file
 * also names the two sites, so the same file serves at `/llms.txt` and at
 * `/handbook/llms.txt` (scripts/site-compose.ts).
 */
export function llmsTxt(
  components: ComponentFacts[],
  base = "",
  opts: EmitOptions = {},
): string {
  const pub = opts.publicBuild === true;
  const known = opts.known ?? publicNames(components);
  components = pub
    ? components
        .filter(isPublicComponent)
        .map((c) => publicFacts(c, { ...opts, base, known }))
    : components;
  const lines = [
    // With a base the file indexes both sites, so its H1 names the project.
    base ? "# Aurora" : "# Aurora Handbook",
    "",
    "> Aurora is a multi-app design system for SvelteKit (Svelte 5, Tailwind CSS 4, bits-ui, Lucide). This index lists every kit component with its status, purpose and import line; each links its own page of facts (`c/<name>.md`, plain Markdown). The machine-readable version with props, variants, tokens and when-to-use rules is kit.json; the full prose of every page is llms-full.txt.",
    "",
    ...(base
      ? [
          "Two sites, one design system:",
          "- [Aurora Atlas](/): the live gallery. Every component in both themes, running; needs JavaScript.",
          `- [Aurora Handbook](${base}/): the reference. Props, states, accessibility contract, when to use; needs JavaScript. The text below is the same content without it.`,
          "",
        ]
      : []),
    "Rules before you build:",
    ...AGENT_RULES.map((r) => `- ${r}`),
    "",
    ...(pub
      ? []
      : [
          "Rules for working in this repo:",
          ...REPO_RULES.map((r) => `- ${r}`),
          "",
        ]),
    ...installSection(undefined, "**Install and set up**"),
    "## Start",
    "",
    `- [Welcome](${base}/p/start-welcome.md): what the Handbook is and the three task doors (list page, form, confirm). [docs](${link(base, "start-welcome--docs")})`,
    `- [Choose a component](${base}/p/start-choose-a-component.md): intent to component to import line. [docs](${link(base, "start-choose-a-component--docs")})`,
    `- [Do and don't](${base}/p/start-do-and-don-t.md): three look-alike pairs (confirming, picking, labelling) and which one to reach for. [docs](${link(base, "start-do-and-don-t--docs")})`,
    `- [API charter](${base}/p/start-api-charter.md): the rules every component's API follows, by stable id (C- rules checked, R- rules reviewed). [docs](${link(base, "start-api-charter--docs")})`,
    `- [Context and languages](${base}/p/start-context-and-languages.md): AuroraContext (locale, currency, time zone, router, direction, brand, density, mode), the message packs and their override layer, a runtime switch, SSR. [docs](${link(base, "start-context-and-languages--docs")})`,
    `- [kit.json](${base}/kit.json): the machine-readable index.`,
    `- [catalog.json](${base}/catalog.json): the short one, for choosing: per component when to use it, when not and what to use instead, and the tables that decide between look-alikes.`,
    `- [llms-full.txt](${base}/llms-full.txt): every page's prose in one file.`,
    "",
    ...pageLines(base, pub),
    ...screenLines(),
    ...lookAxisLines(base),
  ];
  const groups = [...new Set(components.map((c) => c.group))];
  const slugs = componentSlugs(components);
  for (const g of groups) {
    lines.push(`## ${g}`, "");
    for (const c of components.filter((x) => x.group === g)) {
      const head = `[${c.name}](${base}/c/${slugs.get(keyOf(c))}.md)`;
      const purpose = c.purpose ? ` ${firstSentence(c.purpose)}` : "";
      const imp = c.importLine ? ` \`${c.importLine}\`` : "";
      const docs =
        c.docsId && c.inHandbook ? ` [docs](${link(base, c.docsId)})` : "";
      lines.push(
        `- ${head} (${pub ? c.status : `${c.status}, ${c.layer}`}):${purpose}${imp}${docs}`,
      );
    }
    lines.push("");
  }
  return `${lines.join("\n").trim()}\n`;
}

/** llms-full.txt: every MDX page's prose, concatenated, with its address. */
export function llmsFullTxt(base = "", opts: EmitOptions = {}): string {
  // Sorted by the path inside its lib, as one src/lib sorted them.
  const pages = libFiles((p) => p.endsWith(".mdx") && inHandbook(rel(p))).sort(
    (a, b) => (inLib(a) < inLib(b) ? -1 : inLib(a) > inLib(b) ? 1 : 0),
  );
  const stories = storyFacts();
  const parts = ["# Aurora Handbook — full text", "", ...installSection()];
  for (const page of pages) {
    const text = readFileSync(page, "utf8");
    const own = /<Meta\s[^>]*title=["']([^"']+)["']/.exec(text)?.[1];
    const story = stories.find((s) => s.mdx === rel(page));
    const title = own ?? story?.title;
    if (!title) continue;
    // The Workshop is the maintainers' own: status board, changelog, title map.
    if (opts.publicBuild && /^Workshop\//.test(title)) continue;
    parts.push(
      "---",
      "",
      `# ${destination(title)}`,
      "",
      opts.publicBuild
        ? `Page: ${link(base, docsIdOf(title))}`
        : `Source: ${rel(page)} · Page: ${link(base, docsIdOf(title))}`,
      "",
      (() => {
        const body = prose(text, opts.publicBuild);
        const full = title === "Start/API charter" ? withCharter(body) : body;
        return opts.publicBuild ? dropEmptyHeadings(full) : full;
      })(),
      "",
    );
  }
  return `${parts.join("\n").trim()}\n`;
}
