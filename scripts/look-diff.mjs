/**
 * Which component folders of the packages changed something a person could
 * see, read from the source alone: no build, no browser.
 *
 * Between two commits it compares, per file and with comments left out:
 *  - CSS: every declaration with the selectors and at-rules around it;
 *  - Svelte: the markup (elements with their attributes, blocks, text), the
 *    style blocks, and of the script what TypeScript files give;
 *  - TypeScript: class names and style text in string literals, constants in
 *    capitals with their whole value, the defaults of `$props()`, icons and
 *    stylesheets that are imported; in the tokens package every literal.
 *
 * It reports too much on purpose: a class that paints the same pixel counts,
 * and so does a renamed expression in an attribute. The author then says so in
 * the upgrade note (scripts/upgrade-entries.mjs). What it cannot see: a look
 * that a script computes (a number inside a function, a condition that picks
 * another branch), one that comes from a dependency, and a changed handler.
 */
import { execFileSync } from "node:child_process";

/** @typedef {{ path: string, before: string | null, after: string | null }} FileChange */
/** @typedef {{ component: string, files: { path: string, removed: string[], added: string[] }[] }} LookChange */

const SOURCE = /^packages\/(svelte|tokens)\/src\/lib\/.+\.(svelte|css|ts)$/;
const NOT_SHIPPED =
  /\.(test|spec|stories|showcase|demo|fixtures|helpers)\.|-demo\.|\/demo-|\.d\.ts$|\/locales\//;

/** Utilities without a dash; every other one has one. */
const BARE = new Set(
  "flex grid block inline contents hidden visible invisible collapse static fixed absolute relative sticky isolate container truncate uppercase lowercase capitalize italic underline overline border rounded shadow outline ring blur grayscale invert transition filter resize grow shrink antialiased ordinal".split(
    " ",
  ),
);
const UTILITY = /^!?-?[a-z@[*][\w:@[\]()/.,%*&>~=+'#$-]*-[\w[(]/;
const NOT_A_CLASS = /^(aria-[\w-]+$|data-testid|\.{0,2}\/|@aurora|https?:)/;
const STYLE_TEXT = /--[a-z][\w-]*|\d(px|r?em|ms|vh|vw|dvh|%)(?![\w-])/;

/** Wiring: its value paints nothing, and changes for many other reasons. */
const QUIET_ATTRIBUTE =
  /^(on\w+|on:.+|bind:.+|use:.+|\{@attach.*|id|for|name|key|title|tabindex|data-testid|autocomplete|inputmode|enterkeyhint|form|href|rel|target|value|min|max|maxlength)$/;

/** @param {string} path */
export const isLookSource = (path) =>
  SOURCE.test(path) && !NOT_SHIPPED.test(path);

/**
 * The name a note uses for the part a file belongs to: the component's
 * folder, a loose component's file name, `styles` and the like for the
 * shared folders, `tokens` for the tokens package.
 * @param {string} path
 */
export function componentOf(path) {
  if (path.startsWith("packages/tokens/")) return "tokens";
  const rest = path
    .replace(/^packages\/svelte\/src\/lib\//, "")
    .replace(/^components\/ui\//, "");
  return /** @type {string} */ (rest.split("/")[0]).replace(
    /(\.svelte)?\.(svelte|ts|css)$/,
    "",
  );
}

const squeeze = (/** @type {string} */ s) => s.replace(/\s+/g, " ").trim();
const words = (/** @type {string} */ s) => s.split(/\s+/).filter(Boolean);

/** A `/` after one of these starts a regular expression, not a division. */
const BEFORE_REGEX = /(^|[=(,:[!&|?{};\n]|\breturn|=>)\s*$/;

/**
 * Reads a script: its text without comments, and every string literal. A
 * template literal gives its fixed text with `${}` where a value stands, and
 * the literals inside its expressions on their own.
 * @param {string} code
 * @returns {{ code: string, literals: string[] }}
 */
export function read(code) {
  /** @type {string[]} */
  const literals = [];
  let out = "";
  let i = 0;
  const quoted = (/** @type {string} */ q) => {
    const from = i++;
    let text = "";
    while (i < code.length && code[i] !== q) {
      if (code[i] === "\\") text += code[i++];
      if (q === "`" && code[i] === "$" && code[i + 1] === "{") {
        i += 2;
        text += "${}";
        run("}");
        i++;
        continue;
      }
      text += code[i++] ?? "";
    }
    i++;
    literals.push(text);
    return code.slice(from, i);
  };
  /** Reads up to an unnested `end`. @param {string} [end] */
  const run = (end) => {
    let depth = 0;
    while (i < code.length) {
      const c = /** @type {string} */ (code[i]);
      if (end && depth === 0 && c === end) return;
      if (c === "/" && code[i + 1] === "/") {
        while (i < code.length && code[i] !== "\n") i++;
        continue;
      }
      if (c === "/" && code[i + 1] === "*") {
        const close = code.indexOf("*/", i + 2);
        i = close < 0 ? code.length : close + 2;
        out += " ";
        continue;
      }
      if (c === "/" && BEFORE_REGEX.test(out.slice(-12))) {
        const from = i++;
        let set = false;
        while (i < code.length && code[i] !== "\n") {
          if (code[i] === "\\") i++;
          else if (code[i] === "[") set = true;
          else if (code[i] === "]") set = false;
          else if (code[i] === "/" && !set) break;
          i++;
        }
        i++;
        out += code.slice(from, i);
        continue;
      }
      if (c === '"' || c === "'" || c === "`") {
        const before = out;
        const text = quoted(c);
        // What the expressions of a template wrote is part of `text`.
        out = before + text;
        continue;
      }
      if (c === "{" || c === "(" || c === "[") depth++;
      if (c === "}" || c === ")" || c === "]") depth--;
      out += c;
      i++;
    }
  };
  run();
  return { code: out, literals };
}

/**
 * Where the value that starts at an index ends: the first of `stops` outside
 * every bracket, string and comment, or the end.
 * @param {string} code
 * @param {number} from
 * @param {string} stops
 */
function valueEnd(code, from, stops) {
  let depth = 0;
  let quote = "";
  for (let i = from; i < code.length; i++) {
    const c = /** @type {string} */ (code[i]);
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = "";
    } else if (c === "/" && /^\/[/*]/.test(code.slice(i, i + 2))) {
      const block = code[i + 1] === "*";
      const end = code.indexOf(block ? "*/" : "\n", i + 2);
      if (end < 0) return code.length;
      i = block ? end + 1 : end;
    } else if (depth <= 0 && stops.includes(c)) {
      if (c === "=" && (code[i + 1] === ">" || code[i + 1] === "=")) i++;
      else return i;
    } else if (c === '"' || c === "'" || c === "`") quote = c;
    else if ("{([".includes(c)) depth++;
    else if ("})]".includes(c)) {
      if (depth === 0) return i;
      depth--;
    }
  }
  return code.length;
}

/**
 * The class names of a literal. A bare utility counts only beside one with a
 * dash, so that a word such as "block" in a sentence does not.
 * @param {string} text
 */
function literalClasses(text) {
  const all = words(text);
  const sure = all.filter((w) => UTILITY.test(w) && !NOT_A_CLASS.test(w));
  return sure.length
    ? all.filter((w) => sure.includes(w) || BARE.has(w.replace(/^.*:/, "")))
    : [];
}

/** The defaults in `let { … } = $props()`. @param {string} code */
function propDefaults(code) {
  /** @type {string[]} */
  const out = [];
  for (const m of code.matchAll(/\b(?:let|const)\s*\{/g)) {
    const open = m.index + m[0].length;
    const close = valueEnd(code, open, "");
    const equals = valueEnd(code, close + 1, "=;");
    if (!/^=\s*\$props\b/.test(code.slice(equals))) continue;
    for (let i = open; i < close; ) {
      const end = Math.min(valueEnd(code, i, ","), close);
      const at = Math.min(valueEnd(code, i, "="), end);
      if (at < end)
        out.push(
          `prop ${squeeze(code.slice(i, at)).replace(/\s*:.*$/, "")} = ${squeeze(code.slice(at + 1, end))}`,
        );
      i = end + 1;
    }
  }
  return out;
}

/** @param {string} source */
export function scriptFacts(source) {
  const { code, literals } = read(source);
  const out = literals.flatMap((l) => {
    const classes = literalClasses(l);
    return classes.length
      ? classes.sort()
      : STYLE_TEXT.test(l) && !NOT_A_CLASS.test(l)
        ? [squeeze(l)]
        : [];
  });
  for (const m of code.matchAll(/\bconst\s+([A-Z][A-Z0-9_]+)\b/g)) {
    const at = valueEnd(code, m.index + m[0].length, "=;");
    if (code[at] !== "=") continue;
    const value = squeeze(code.slice(at + 1, valueEnd(code, at + 1, ";")));
    if (value.startsWith("/")) continue; // a pattern paints nothing
    // The class names in it are facts already; what is left are numbers and names.
    if (!literals.some((l) => value === `"${l}"` && literalClasses(l).length))
      out.push(`${m[1]} = ${value}`);
  }
  for (const m of code.matchAll(
    /\bimport\s+([^;"']+?)\s+from\s*["']([^"']*icons?[^"']*)["']/g,
  ))
    out.push(`icon ${squeeze(String(m[1]))} from ${m[2]}`);
  for (const m of code.matchAll(/\bimport\s*["']([^"']+\.css)["']/g))
    out.push(`stylesheet ${m[1]}`);
  return [...out, ...propDefaults(code)];
}

const stripCss = (/** @type {string} */ s) =>
  s.replace(/\/\*[\s\S]*?\*\//g, " ");

/**
 * Every declaration as `<at-rules and selectors> { <declaration>`.
 * @param {string} css
 */
export function cssFacts(css) {
  /** @type {string[]} */
  const out = [];
  /** @type {string[]} */
  const scope = [];
  let text = "";
  let quote = "";
  let round = 0;
  const flush = () => {
    const d = squeeze(text);
    if (d) out.push([...scope, d].join(" { "));
    text = "";
  };
  for (const c of stripCss(css)) {
    if (quote) {
      text += c;
      if (c === quote) quote = "";
    } else if (c === '"' || c === "'") {
      quote = c;
      text += c;
    } else if (c === "{") {
      scope.push(squeeze(text));
      text = "";
    } else if (c === "}") {
      flush();
      scope.pop();
    } else if (c === ";" && round === 0) flush();
    else {
      if (c === "(") round++;
      if (c === ")") round--;
      text += c;
    }
  }
  flush();
  return out;
}

/**
 * The value of a class attribute: its fixed words, the words of the literals
 * in its expressions, and the constants it names. Sorted: the order of class
 * names changes nothing.
 * @param {string} value
 */
function classFacts(value) {
  /** @type {string[]} */
  const out = [];
  let fixed = "";
  for (let i = 0; i < value.length; ) {
    if (value[i] !== "{") {
      fixed += value[i++];
      continue;
    }
    const end = valueEnd(value, i + 1, "");
    const { code, literals } = read(value.slice(i + 1, end));
    out.push(...literals.flatMap(words));
    out.push(
      ...(code
        .replace(/"[^"]*"|'[^']*'/g, " ")
        .match(/\b[A-Z][A-Z0-9_]{2,}\b/g) ?? []),
    );
    fixed += " ";
    i = end + 1;
  }
  return [...words(fixed.replace(/^["']|["']$/g, "")), ...out].sort();
}

/** One attribute's facts. @param {string} attribute */
function attributeFacts(attribute) {
  const at = attribute.indexOf("=");
  const named = at > 0 && !attribute.startsWith("{");
  const name = named ? attribute.slice(0, at) : attribute;
  if (QUIET_ATTRIBUTE.test(name)) return [];
  const value = named ? attribute.slice(at + 1) : "";
  // CSS selects on states: that one is there counts, how it is computed not.
  if (/^aria-/.test(name)) return [name];
  if (/class$/i.test(name) && named)
    return [`${name}:`, ...classFacts(value)];
  return [squeeze(read(attribute).code)];
}

/**
 * What the markup draws: opening tags with their attributes, `{…}` blocks
 * and text.
 * @param {string} markup without scripts, styles and comments
 */
export function markupFacts(markup) {
  /** @type {string[]} */
  const out = [];
  let i = 0;
  while (i < markup.length) {
    const c = markup[i];
    if (c === "{") {
      const end = valueEnd(markup, i + 1, "");
      const inner = squeeze(read(markup.slice(i + 1, end)).code);
      if (!/^\/|^:else$/.test(inner)) out.push(`{${inner}}`);
      i = end + 1;
      continue;
    }
    const tag = /^<([A-Za-z][\w.:-]*)/.exec(markup.slice(i, i + 80));
    if (!tag) {
      if (c === "<") {
        const end = markup.indexOf(">", i);
        i = end < 0 ? markup.length : end + 1;
        continue;
      }
      let end = i;
      while (end < markup.length && markup[end] !== "<" && markup[end] !== "{")
        end++;
      const text = squeeze(markup.slice(i, end));
      if (text) out.push(`text ${text}`);
      i = end;
      continue;
    }
    i += tag[0].length;
    /** @type {string[]} */
    const attributes = [];
    while (i < markup.length && markup[i] !== ">") {
      if (/[\s/]/.test(/** @type {string} */ (markup[i]))) {
        i++;
        continue;
      }
      const from = i;
      i = valueEnd(markup, i, " \t\r\n>");
      if (i === from) i++;
      attributes.push(markup.slice(from, i).replace(/\/$/, ""));
    }
    i++;
    out.push(
      `<${tag[1]}>`,
      ...attributes
        .sort()
        .flatMap(attributeFacts),
    );
  }
  return out;
}

/**
 * Every fact of a file that can change how something looks.
 * @param {string} path
 * @param {string} text
 */
export function lookFacts(path, text) {
  if (path.endsWith(".css")) return cssFacts(text);
  if (path.endsWith(".ts")) {
    if (!path.startsWith("packages/tokens/")) return scriptFacts(text);
    const { code, literals } = read(text);
    return [...literals, ...(code.match(/(?<![\w$.])-?\d[\d._]*/g) ?? [])];
  }
  /** @type {string[]} */
  const out = [];
  const markup = text
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script[^>]*>([\s\S]*?)<\/script>/g, (_, code) => {
      out.push(...scriptFacts(code));
      return " ";
    })
    .replace(/<style[^>]*>([\s\S]*?)<\/style>/g, (_, css) => {
      out.push(...cssFacts(css));
      return " ";
    });
  return [...out, ...markupFacts(markup)];
}

/**
 * What one list holds more often than the other.
 * @param {string[]} a
 * @param {string[]} b
 */
function minus(a, b) {
  /** @type {Map<string, number>} */
  const left = new Map();
  for (const x of b) left.set(x, (left.get(x) ?? 0) + 1);
  return a.filter((x) => {
    const n = left.get(x) ?? 0;
    if (n) left.set(x, n - 1);
    return !n;
  });
}

/**
 * The parts whose look may have changed. A part that is new as a whole is
 * not one: no app shows it yet.
 * @param {FileChange[]} files
 * @param {(component: string) => boolean} existed whether the base has the part
 * @returns {LookChange[]}
 */
export function lookChanges(files, existed) {
  /** @type {Map<string, LookChange>} */
  const out = new Map();
  for (const { path, before, after } of files) {
    if (!isLookSource(path)) continue;
    const component = componentOf(path);
    if (!existed(component)) continue;
    const a = before === null ? [] : lookFacts(path, before);
    const b = after === null ? [] : lookFacts(path, after);
    const removed = minus(a, b);
    const added = minus(b, a);
    // The same facts in another order: a class moved to another element.
    if (!removed.length && !added.length) {
      const at = a.findIndex((x, i) => x !== b[i]);
      if (at < 0) continue;
      removed.push(/** @type {string} */ (a[at]));
      added.push(/** @type {string} */ (b[at]));
    }
    const hit = out.get(component) ?? { component, files: [] };
    hit.files.push({ path, removed, added });
    out.set(component, hit);
  }
  return [...out.values()].sort((x, y) =>
    x.component.localeCompare(y.component),
  );
}

/**
 * The names a note can use at a commit.
 * @param {string} repo
 * @param {string} ref
 */
export function componentsAt(repo, ref) {
  const names = execFileSync(
    "git",
    [
      "ls-tree",
      "-r",
      "--name-only",
      ref,
      "--",
      "packages/svelte/src/lib",
      "packages/tokens/src/lib",
    ],
    { cwd: repo, encoding: "utf8", maxBuffer: 1 << 26 },
  );
  return new Set(names.split("\n").filter(isLookSource).map(componentOf));
}

/**
 * The look changes between two commits of a repository.
 * @param {{ repo: string, base: string, head: string }} opts
 */
export function lookChangesBetween({ repo, base, head }) {
  const git = (/** @type {string[]} */ ...args) =>
    execFileSync("git", args, {
      cwd: repo,
      encoding: "utf8",
      maxBuffer: 1 << 28,
    });
  const files = git(
    "diff",
    "--name-status",
    "--no-renames",
    base,
    head,
    "--",
    "packages/svelte/src/lib",
    "packages/tokens/src/lib",
  )
    .split("\n")
    .filter(Boolean)
    .map((l) => l.split("\t"))
    .filter(([, path]) => path && isLookSource(path))
    .map(([status, p]) => {
      const path = /** @type {string} */ (p);
      return {
        path,
        before: status === "A" ? null : git("show", `${base}:${path}`),
        after: status === "D" ? null : git("show", `${head}:${path}`),
      };
    });
  if (!files.length) return [];
  const known = componentsAt(repo, base);
  return lookChanges(files, (c) => known.has(c));
}
