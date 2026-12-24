#!/usr/bin/env node
/**
 * check-screen: finds the screen-rule breaks a script can see in an app that
 * uses Aurora. Plain Node, no dependencies; it ships with the
 * aurora-building-screens skill. Heuristics, line by line: it reports what
 * looks wrong and leaves the judgement to a person for `review` findings.
 *
 *   node .claude/skills/aurora-building-screens/scripts/check-screen.mjs <paths…>
 *
 * Paths are files or folders (node_modules, build output, .git, .svelte-kit and
 * test files are skipped). Output: `path:line: <error|review> <id>: <message>`,
 * then a summary. Exit 0 with no `error` finding, 1 with one, 2 on a usage
 * error or a missing path. A finding is waived by a comment on the line before
 * it: `aurora-check-ignore <id>: <reason>`.
 */
import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const SKIP = new Set([
  "node_modules",
  "dist",
  "build",
  ".git",
  ".svelte-kit",
  ".vercel",
  "coverage",
  // What aurora-upgrade writes, and nobody edits.
  "aurora-keep.css",
]);
const EXT = /\.(svelte|ts|js|mjs|css)$/;
const TEST = /\.(test|spec)\.[cm]?[jt]s$|\.test\.svelte$/;

/** @typedef {{ line: number, level: "error" | "review", id: string, message: string }} Finding */

/** Class tokens that make a region translucent, blurred or see-through. */
const TRANSLUCENT =
  /^(backdrop-blur(?:-[\w[\]-]+)?|bg-[\w-]+(?:\[[^\]]*\])?\/(?:\d+|\[[^\]]*\])|bg-transparent)$/;
const HAIRLINE = /^(shadow(?:-[\w[\]-]+)?|border-[bt](?:-[\w[\]-]+)?)$/;
/** A full-cover layer (a scrim, an overlay) or an inert one is not a pinned region. */
const NOT_A_REGION = /^(inset-0|pointer-events-none)$/;
const TYPED_INPUT =
  /<(input|textarea|Input|Textarea|SmartField|DateField|DateRangeField|MoneyField|NumberField|AmountField|EmailField|IbanField|HeroField|Combobox|PostcodeCity)\b/g;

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
  const start =
    attr.index + attr[0].length - (attr[1] === "{" ? 1 : attr[1].length);
  let value = attr[1];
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
 * @param {string} text
 * @param {number} start
 */
export function tagText(text, start) {
  let depth = 0;
  /** @type {string | null} */
  let quote = null;
  for (let i = start + 1; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if (depth > 0) {
      if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === '"' || c === "'" || c === "`") quote = c;
    } else if (c === "{") depth++;
    else if (c === '"' || c === "'") quote = c;
    else if (c === ">") return text.slice(start, i + 1);
  }
  return text.slice(start);
}

/** CSS rule blocks `{ … }` with their start line, from plain CSS text. */
function cssBlocks(/** @type {string} */ css, offsetLine = 0) {
  /** @type {{ line: number, body: string }[]} */
  const out = [];
  const re = /\{([^{}]*)\}/g;
  for (const m of css.matchAll(re)) {
    const line = offsetLine + css.slice(0, m.index).split("\n").length;
    out.push({ line, body: m[1] ?? "" });
  }
  return out;
}

/** The list of old token names the installed tokens package ships. */
const OLD_NAMES = "node_modules/@aurora/tokens/dist/deprecated.json";

/** @typedef {Record<string, string | null>} OldNames null: removed without a successor */

/**
 * Old token names and what replaces each, from the tokens package installed
 * at `from` or above it; null when there is none or its list cannot be read.
 * @param {string} from
 * @returns {OldNames | null}
 */
export function oldTokenNames(from) {
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    const file = join(dir, OLD_NAMES);
    if (existsSync(file))
      try {
        const { names } = JSON.parse(readFileSync(file, "utf8"));
        return Object.fromEntries(
          Object.entries(names).map(([name, n]) => [
            name,
            n.replacedBy ?? null,
          ]),
        );
      } catch {
        return null; // the other checks do not need it; main() says so
      }
    if (dirname(dir) === dir) return null;
  }
}

/** Where a property is read: var(--x), Tailwind's text-(--x) and text-(color:--x), a script. */
const READS =
  /(?:\bvar\(\s*|-\((?:[a-z-]+:)?|\bgetPropertyValue\(\s*["'`])(--[\w-]+)/g;

/**
 * Whether the text sets the property itself, so that the name is the app's
 * own there: a declaration, an object key, style:--x, a component's --x prop,
 * setProperty or @property.
 */
const sets = (/** @type {string} */ text, /** @type {string} */ name) =>
  new RegExp(
    [
      `(?<![\\w-])${name}["'\`]?\\s*(?::|=(?!=))`,
      `\\bstyle:${name}(?![\\w-])`,
      `\\bsetProperty\\(\\s*["'\`]${name}["'\`]`,
      `@property\\s+${name}(?![\\w-])`,
    ].join("|"),
  ).test(text);

/**
 * Every finding in one file's text.
 * @param {string} text
 * @param {string} path
 * @param {OldNames | null} [oldNames] see oldTokenNames
 * @returns {Finding[]}
 */
export function checkText(text, path = "file.svelte", oldNames = null) {
  /** @type {Finding[]} */
  const found = [];
  const lines = text.split("\n");
  const lineOf = (/** @type {number} */ index) =>
    text.slice(0, index).split("\n").length;
  const waived = (/** @type {number} */ line, /** @type {string} */ id) =>
    new RegExp(`aurora-check-ignore\\s+${id}\\b`).test(lines[line - 2] ?? "");
  const add = (/** @type {Finding} */ f) => {
    if (waived(f.line, f.id)) return;
    if (!found.some((g) => g.line === f.line && g.id === f.id)) found.push(f);
  };
  const isCss = path.endsWith(".css");

  // Markup without its comments (newlines kept, so line numbers hold): HTML
  // comments anywhere, script comments only inside <script> (or in a script
  // file), so a `/*` or `//` in markup text stays markup.
  const blank = (/** @type {string} */ c) => c.replace(/[^\n]/g, " ");
  const scriptComments = (/** @type {string} */ code) =>
    code.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/^[ \t]*\/\/.*$/gm, blank);
  const markup = /\.[cm]?[jt]s$/.test(path)
    ? scriptComments(text)
    : text
        .replace(/<!--[\s\S]*?-->/g, blank)
        .replace(
          /(<script\b[^>]*>)([\s\S]*?)(<\/script>)/g,
          (_, open, code, close) => open + scriptComments(code) + close,
        );

  // Pinned regions: each tag's own class tokens.
  if (!isCss)
    for (const m of markup.matchAll(/<[A-Za-z][\w.:-]*/g)) {
      const tag = tagText(markup, m.index ?? 0);
      const tokens = bareTokens(tag);
      if (!tokens.some((t) => t === "sticky" || t === "fixed")) continue;
      if (tokens.some((t) => NOT_A_REGION.test(t))) continue;
      const line = lineOf(m.index ?? 0);
      if (tokens.some((t) => TRANSLUCENT.test(t)))
        add({
          line,
          level: "error",
          id: "pin-translucent",
          message:
            "a sticky or fixed element is translucent or blurred; paint a surface token (bg-background, bg-card)",
        });
      if (tokens.some((t) => HAIRLINE.test(t)))
        add({
          line,
          level: "review",
          id: "pin-shadow",
          message:
            "a sticky or fixed element draws a shadow or hairline; a pinned region fades content out instead (fine on a modal or toast)",
        });
    }

  lines.forEach((raw, i) => {
    const line = i + 1;
    const trimmed = raw.trim();
    if (trimmed.startsWith("*") || trimmed.startsWith("//")) return;
    const l = raw.replace(/\/\/.*$/, "").replace(/<!--.*?-->/g, "");
    if (/toast\.error\s*\(/.test(l))
      add({
        line,
        level: "error",
        id: "toast-error",
        message:
          "toast.error is not Aurora's API; run the toast-facade codemod and triage the call (critical stays until closed)",
      });
    if (
      /toast\.critical\s*\(/.test(l) &&
      !/duration/.test(lines.slice(i, i + 4).join("\n"))
    )
      add({
        line,
        level: "review",
        id: "toast-critical",
        message:
          "toast.critical never closes by itself; keep it only for a failure the person must acknowledge, else put the error on the field or give a lifetime",
      });
    if (/:dir\(/.test(l))
      add({
        line,
        level: "error",
        id: "dir-pseudo",
        message:
          ':dir() is compiled into a language match and fails; use a [dir="rtl"] ancestor selector',
      });
  });

  // Old token names, read in the text without any comment: CSS comments in a
  // stylesheet and in <style>, a script's comment at the end of a line too.
  if (oldNames) {
    const css = (/** @type {string} */ c) =>
      c.replace(/\/\*[\s\S]*?\*\//g, blank);
    const code = (
      isCss
        ? css(text)
        : markup.replace(
            /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/g,
            (_, open, body, close) => open + css(body) + close,
          )
    ).replace(/(?<=\s)\/\/.*$/gm, blank);
    /** @type {Map<string, number[]>} each name with the lines that read it */
    const old = new Map();
    for (const m of code.matchAll(READS)) {
      const name = m[1] ?? "";
      if (!Object.hasOwn(oldNames, name) || sets(code, name)) continue;
      const line = lineOf((m.index ?? 0) + m[0].length - name.length);
      if (waived(line, "old-token")) continue;
      const at = old.get(name) ?? [];
      if (!at.includes(line)) old.set(name, [...at, line]);
    }
    // One finding for the file: an app that moved over has them by the hundred.
    if (old.size)
      add({
        line: Math.min(...[...old.values()].flat()),
        level: "review",
        id: "old-token",
        message: `old token names a later release removes (leave one the app sets itself): ${[
          ...old,
        ]
          .map(
            ([name, at]) =>
              `${name} ${oldNames[name] ? `is ${oldNames[name]} now` : "has no successor"} (line ${at.slice(0, 5).join(", ")}${at.length > 5 ? " and more" : ""})`,
          )
          .join("; ")}`,
      });
  }

  // CSS: rule blocks in .css files and <style> elements.
  /** @type {{ line: number, body: string }[]} */
  const blocks = [];
  if (isCss) blocks.push(...cssBlocks(text));
  for (const m of text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g))
    blocks.push(...cssBlocks(m[1] ?? "", lineOf(m.index ?? 0) - 1));
  for (const b of blocks)
    if (
      /position\s*:\s*(sticky|fixed)/.test(b.body) &&
      /backdrop-filter\s*:\s*(?!none)|background(?:-color)?\s*:[^;]*(?:rgba\([^)]*,\s*0?\.\d+\)|\/\s*(?:0?\.\d+|\d{1,2}%)\s*\)|\btransparent\b)/.test(
        b.body,
      )
    )
      add({
        line: b.line,
        level: "error",
        id: "pin-translucent",
        message:
          "a sticky or fixed rule is translucent or blurred; paint a surface token",
      });

  // Tags: EmptyState / NoResults need a heading level.
  for (const m of markup.matchAll(
    /<(EmptyState|NoResults|EmptyState\.Root)\b/g,
  )) {
    const tag = tagText(markup, m.index ?? 0);
    if (!/\bheadingLevel\b/.test(tag) && !/\{\s*\.\.\./.test(tag))
      add({
        line: lineOf(m.index ?? 0),
        level: "error",
        id: "empty-heading",
        message: `<${m[1]}> without headingLevel; pass the level under the page's heading`,
      });
  }

  // Dialogs with typed input and drag-to-dismiss left on: each Dialog.Content
  // with its own body, so a second dialog in the file is judged on its own.
  // A body that renders a snippet is judged by the whole file's inputs, since
  // the snippet may be defined elsewhere.
  const typedIn = (/** @type {string} */ part) =>
    [...part.matchAll(TYPED_INPUT)].some(
      (t) => !/type\s*=\s*["']hidden["']/.test(tagText(part, t.index ?? 0)),
    );
  for (const m of markup.matchAll(/<(Dialog\.Content|DialogContent)\b/g)) {
    const start = m.index ?? 0;
    const own = tagText(markup, start);
    const selfClosing = /\/\s*>\s*$/.test(own);
    const close = selfClosing ? -1 : markup.indexOf(`</${m[1]}`, start);
    const body = selfClosing
      ? own
      : markup.slice(start, close < 0 ? undefined : close);
    const typed =
      typedIn(body) || (/\{@render\b/.test(body) && typedIn(markup));
    // decided on the tag: dragToDismiss with a value other than {true}, or a
    // spread (which may carry it, as NO_DRAG_DISMISS does); the bare attribute
    // means true
    const value =
      /(?<!\{\s*)\bdragToDismiss\b\s*(=\s*(\{[^}]*\}|"[^"]*"))?/.exec(own);
    const off =
      /\{\s*dragToDismiss\s*\}/.test(own) ||
      (value !== null &&
        value[2] !== undefined &&
        !/^\{\s*true\s*\}$|^"true"$/.test(value[2])) ||
      /\{\s*\.\.\./.test(own);
    if (typed && !off)
      add({
        line: lineOf(start),
        level: "review",
        id: "dialog-drag",
        message:
          "a dialog with typed input can be dragged closed on phones; set dragToDismiss={false}",
      });
  }

  // Hand-written list parameters beside a list query.
  if (/createListQuery\s*\(/.test(text))
    for (const m of text.matchAll(
      /searchParams\.(set|get|append|delete|has)\s*\(/g,
    ))
      add({
        line: lineOf(m.index ?? 0),
        level: "review",
        id: "hand-url",
        message:
          "list parameters read or written by hand beside a list query; let the list query own them",
      });

  return found.sort((a, b) => a.line - b.line);
}

/** @param {string} p */
function walk(p, /** @type {string[]} */ out = []) {
  const s = statSync(p);
  if (s.isDirectory()) {
    for (const name of readdirSync(p).sort())
      if (!SKIP.has(name)) walk(join(p, name), out);
  } else if (EXT.test(p) && !TEST.test(p) && !SKIP.has(basename(p)))
    out.push(p);
  return out;
}

/** @param {string[]} argv */
export function main(argv, cwd = process.cwd()) {
  if (argv.includes("-h") || argv.includes("--help") || argv.length === 0) {
    console.log(
      "Usage: check-screen.mjs <files or folders…>\nReports Aurora screen-rule breaks; exit 1 on an error finding.",
    );
    return argv.length === 0 ? 2 : 0;
  }
  let errors = 0;
  let reviews = 0;
  let scanned = 0;
  let unread = false;
  for (const arg of argv) {
    const p = resolve(cwd, arg);
    if (!existsSync(p)) {
      console.error(`check-screen: ${arg}: no such file or folder`);
      return 2;
    }
    // From the file's own place: in a monorepo the app has the package, not the root.
    const oldNames = oldTokenNames(p);
    unread ||= !oldNames;
    for (const file of walk(p)) {
      scanned++;
      for (const f of checkText(readFileSync(file, "utf8"), file, oldNames)) {
        console.log(
          `${relative(cwd, file)}:${f.line}: ${f.level} ${f.id}: ${f.message}`,
        );
        if (f.level === "error") errors++;
        else reviews++;
      }
    }
  }
  console.log(
    `check-screen: ${errors} error(s), ${reviews} to review, ${scanned} file(s) scanned`,
  );
  if (unread)
    console.log(
      `check-screen: old token names not checked, ${OLD_NAMES} is missing or unreadable`,
    );
  return errors ? 1 : 0;
}

const invoked = process.argv[1];
if (invoked && import.meta.url === pathToFileURL(realpathSync(invoked)).href)
  process.exit(main(process.argv.slice(2)));
