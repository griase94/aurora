/**
 * One source file as the rules of `check-screen` see it: the text, the text
 * without its comments, its tags and its style blocks. Every position in a
 * view is the position in the file, so a rule returns the index it found and
 * the runner turns it into a line.
 */

import { existsSync, globSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/** @typedef {{ index: number, name: string, tag: string, body: string, classes: string[] }} Tag */
/** @typedef {{ index: number, body: string }} Block */
/** @typedef {Record<string, string | null>} OldNames null: removed without a successor */

/**
 * @typedef {object} ScreenFile
 * @property {string} path as it was given
 * @property {"svelte" | "css" | "script"} kind
 * @property {string} text the file as it is
 * @property {string} markup without HTML comments, those of a stylesheet and whole-line or block script comments
 * @property {string} code without any comment, those at the end of a line included
 * @property {(...names: string[]) => Tag[]} tags the tags of these names, or every tag
 * @property {Block[]} styles the rule blocks of a stylesheet or of `<style>`, each with its own declarations: a block inside it is blanked
 * @property {OldNames | null} oldNames the old token names of the installed package, if it has the list
 * @property {Set<string> | null} librarySlots the names in `data-slot` that the installed Aurora sets itself; null when none is installed above the file
 * @property {Set<string> | null} gapRecords the slugs of the gaps the app has recorded; null when no app stands around the file
 */

const SETS_SLOT = /[\s"']data-slot["']?\s*[=:]\s*\{?\s*["'`]([\w-]+)["'`]/g;
/** @type {Map<string, Set<string>>} */
const slotsOf = new Map();
/** From the file's own place upwards: in a monorepo the app has the package, not the root. */
function librarySlots(/** @type {string} */ path) {
  for (let dir = dirname(resolve(path)); ; dir = dirname(dir)) {
    const cwd = join(dir, "node_modules/@aurora/svelte/dist");
    const seen = slotsOf.get(cwd);
    if (seen) return seen;
    if (existsSync(cwd)) {
      const slots = new Set(
        globSync("**/*.{svelte,js}", { cwd }).flatMap((file) =>
          [...readFileSync(join(cwd, file), "utf8").matchAll(SETS_SLOT)].map(
            (m) => m[1] ?? "",
          ),
        ),
      );
      slotsOf.set(cwd, slots);
      return slots;
    }
    if (dirname(dir) === dir) return null;
  }
}

/** @type {Map<string, Set<string> | null>} */
const gapsOf = new Map();
/** Every `.aurora/gaps` from the file's place up to the repository's root. */
function gapRecords(/** @type {string} */ path) {
  const from = dirname(resolve(path));
  const seen = gapsOf.get(from);
  if (seen !== undefined) return seen;
  let app = false;
  /** @type {Set<string>} */
  const slugs = new Set();
  for (let dir = from; ; dir = dirname(dir)) {
    app ||= existsSync(join(dir, "package.json"));
    const gaps = join(dir, ".aurora", "gaps");
    if (existsSync(gaps))
      for (const slug of readdirSync(gaps))
        if (existsSync(join(gaps, slug, "gap.json"))) slugs.add(slug);
    if (existsSync(join(dir, ".git")) || dirname(dir) === dir) break;
  }
  const found = app ? slugs : null;
  gapsOf.set(from, found);
  return found;
}

/** The same length in spaces, newlines kept: positions and line numbers hold. */
const blank = (/** @type {string} */ c) => c.replace(/[^\n]/g, " ");

/*
 * A string is matched before a comment and kept, so the `/*` of
 * `accept="image/*"` opens none. A regular expression is matched for the
 * quotes in it.
 */
const STRING = /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/.source;
/** A template literal, with one more inside its `${…}`. */
const TEMPLATE =
  /`(?:[^`\\$]|\\[\s\S]|\$(?!\{)|\$\{(?:[^{}`]|\{[^{}`]*\}|`(?:[^`\\]|\\[\s\S])*`)*\})*`/
    .source;
const REGEXP =
  /(?<=(?:^|[=(,:[!&|?{};>]|\breturn)\s*)\/(?![*/])(?:[^/\\\n[]|\\.|\[(?:[^\]\\\n]|\\.)*\])+\//
    .source;
const BLOCK = /\/\*[\s\S]*?\*\//.source;
const CSS_MARKS = new RegExp(`${STRING}|url\\([^)]*\\)|[{};]`, "g");
const CSS_PARTS = new RegExp(`${STRING}|${BLOCK}`, "g");
const SCRIPT_PARTS = new RegExp(
  `${STRING}|${TEMPLATE}|${BLOCK}|(?<!:)//.*$|${REGEXP}`,
  "gm",
);
const REGEXP_HERE = new RegExp(REGEXP, "y");
const LINE_PARTS = new RegExp(`${STRING}|(?<=\\s)//.*$`, "gm");

const noCssComments = (/** @type {string} */ css) =>
  css.replace(CSS_PARTS, (m) => (m.startsWith("/*") ? blank(m) : m));

/** Block comments and whole lines of comment; one at the end of a line stays. */
const noScriptComments = (/** @type {string} */ code) =>
  code.replace(SCRIPT_PARTS, (m, /** @type {number} */ at) => {
    if (m.startsWith("/*")) return blank(m);
    if (!m.startsWith("//")) return m;
    const line = code.slice(code.lastIndexOf("\n", at - 1) + 1, at);
    return line.trim() ? m : blank(m);
  });

const noLineComments = (/** @type {string} */ code) =>
  code.replace(LINE_PARTS, (m) => (m.startsWith("//") ? blank(m) : m));

/** Applies `change` to the content of every `<name>` element of the text. */
const inside = (
  /** @type {string} */ text,
  /** @type {string} */ name,
  /** @type {(content: string) => string} */ change,
) =>
  text.replace(
    new RegExp(`(<${name}\\b[^>]*>)([\\s\\S]*?)(</${name}>)`, "g"),
    (_, open, content, close) => open + change(content) + close,
  );

/**
 * The class tokens of a tag that apply without a variant: the words of every
 * string literal in it (so `class={cn("sticky", "bg-card/80")}` counts too),
 * minus tokens with a variant prefix (`hover:bg-muted/50`, `[&_tr]:…`).
 * @param {string} tag
 */
export function bareTokens(tag) {
  // only the class attribute's own value (`class="…"` or `class={…}`), not
  // other attributes such as `strategy="fixed"`
  const attr = /\bclass\s*=\s*("[^"]*"|'[^']*'|\{)/.exec(tag);
  if (!attr) return [];
  let value = attr[1] ?? "";
  const start =
    attr.index + attr[0].length - (value === "{" ? 1 : value.length);
  if (value === "{") {
    let depth = 0;
    let end = start;
    for (; end < tag.length; end++) {
      if (tag[end] === "{") depth++;
      else if (tag[end] === "}" && --depth === 0) break;
    }
    value = tag.slice(start, end + 1);
  }
  const words = [...value.matchAll(/"([^"]*)"|'([^']*)'|`([^`]*)`/g)]
    .map((m) => m[1] ?? m[2] ?? m[3] ?? "")
    .join(" ")
    .split(/\s+/)
    .filter(Boolean);
  return words.filter((w) => !w.includes(":"));
}

/**
 * The text of the tag that starts at `start` (`<Name …>`), skipping quoted
 * strings and `{…}` expressions, so `=>` inside an attribute does not end it.
 * A comment inside an expression is blanked: an apostrophe in it opens no
 * string, and a rule does not read a prop that is only written about.
 * @param {string} text
 * @param {number} start
 */
export function tagText(text, start) {
  let depth = 0;
  /** @type {string | null} */
  let quote = null;
  let out = "";
  let kept = start;
  for (let i = start + 1; i < text.length; i++) {
    const c = text[i] ?? "";
    if (quote) {
      if (c === "\\" && depth > 0) i++;
      else if (c === quote) quote = null;
    } else if (depth > 0) {
      if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === '"' || c === "'" || c === "`") quote = c;
      else if (c === "/") {
        REGEXP_HERE.lastIndex = i;
        const regexp = REGEXP_HERE.exec(text);
        if (regexp) {
          i += regexp[0].length - 1;
          continue;
        }
        const close =
          text[i + 1] === "/" ? "\n" : text[i + 1] === "*" ? "*/" : "";
        if (!close) continue;
        const found = text.indexOf(close, i + 2);
        const end =
          found < 0 ? text.length : found + (close === "*/" ? close.length : 0);
        out += text.slice(kept, i) + blank(text.slice(i, end));
        kept = end;
        i = end - 1;
      }
    } else if (c === "{") depth++;
    else if (c === '"' || c === "'") quote = c;
    else if (c === ">") return out + text.slice(kept, i + 1);
  }
  return out + text.slice(kept);
}

/** The elements of HTML that never have a closing tag. */
const VOID = new Set(
  "area base br col embed hr img input link meta source track wbr".split(" "),
);

/**
 * The rule blocks `{ … }` of plain CSS text that starts at `offset`, in the
 * order they open. A nested one is a block of its own, and blank in the body of
 * the one around it, its selector included.
 */
function cssBlocks(/** @type {string} */ css, offset = 0) {
  /** @type {Block[]} */
  const blocks = [];
  /** @type {{ at: number, from: number, body: string }[]} */
  const open = [];
  // where the body of the innermost open block has been copied up to
  let kept = 0;
  let statement = 0;
  for (const { 0: c, index } of css.matchAll(CSS_MARKS)) {
    // a brace in a string or an address opens nothing
    if (c.length > 1) continue;
    const around = open[open.length - 1];
    if (c === "{") {
      if (around)
        around.body +=
          css.slice(kept, Math.max(kept, statement)) +
          blank(css.slice(Math.max(kept, statement), index + 1));
      open.push({ at: index, from: index + 1, body: "" });
      kept = index + 1;
    } else if (c === "}" && around) {
      open.pop();
      blocks.push({
        index: offset + around.at,
        body: around.body + css.slice(kept, index),
      });
      const outer = open[open.length - 1];
      if (outer) outer.body += blank(css.slice(around.from, index + 1));
      kept = index + 1;
    }
    statement = index + 1;
  }
  return blocks.sort((a, b) => a.index - b.index);
}

/**
 * The file as the rules see it.
 * @param {string} text
 * @param {string} path
 * @param {OldNames | null} [oldNames]
 * @param {readonly string[]} [recorded] the gaps, for an example that stands in no app
 * @returns {ScreenFile}
 */
export function readScreen(text, path, oldNames = null, recorded = undefined) {
  const kind = path.endsWith(".css")
    ? "css"
    : /\.[cm]?[jt]s$/.test(path)
      ? "script"
      : "svelte";
  // Script comments only inside <script> (or in a script file), so a `/*` or
  // `//` in the text of the markup stays markup.
  const markup =
    kind === "script"
      ? noScriptComments(text)
      : kind === "css"
        ? noCssComments(text)
        : inside(
            inside(
              text.replace(/<!--[\s\S]*?-->/g, blank),
              "script",
              noScriptComments,
            ),
            "style",
            noCssComments,
          );
  /** @type {Tag[] | undefined} */
  let all;
  /** @type {string | undefined} */
  let code;
  /** @type {Block[] | undefined} */
  let styles;
  return {
    path,
    kind,
    text,
    markup,
    oldNames,
    get librarySlots() {
      return librarySlots(path);
    },
    get gapRecords() {
      return recorded ? new Set(recorded) : gapRecords(path);
    },
    get code() {
      return (code ??= noLineComments(markup));
    },
    get styles() {
      return (styles ??=
        kind === "css"
          ? cssBlocks(markup)
          : [...markup.matchAll(/(<style[^>]*>)([\s\S]*?)<\/style>/g)].flatMap(
              (m) => cssBlocks(m[2] ?? "", m.index + (m[1] ?? "").length),
            ));
    },
    tags(...names) {
      all ??= [...markup.matchAll(/<([A-Za-z][\w.:-]*)/g)].map((m) => {
        const name = m[1] ?? "";
        const tag = tagText(markup, m.index);
        return {
          index: m.index,
          name,
          tag,
          /** What stands between the tag and its closing tag, "" when it has none. */
          get body() {
            if (/\/\s*>$/.test(tag) || VOID.has(name)) return "";
            const from = m.index + tag.length;
            // up to its own closing tag, past those of the same name inside it
            let depth = 1;
            for (const other of markup
              .slice(from)
              .matchAll(new RegExp(`<(/?)${name}(?![\\w.:-])`, "g"))) {
              const at = from + other.index;
              if (other[1]) depth--;
              else if (!/\/\s*>$/.test(tagText(markup, at))) depth++;
              if (!depth) return markup.slice(from, at);
            }
            return markup.slice(from);
          },
          get classes() {
            return bareTokens(tag);
          },
        };
      });
      return names.length ? all.filter((t) => names.includes(t.name)) : all;
    },
  };
}
