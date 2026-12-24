/**
 * Which component folders of the packages changed something a person could
 * see, read from the source alone: no build, no browser.
 *
 * Between two commits it compares, per file and with comments left out:
 *  - CSS: every declaration with the selectors and at-rules around it;
 *  - Svelte: the markup (elements with their attributes, blocks, text), the
 *    style blocks, and of the script what TypeScript files give;
 *  - TypeScript: every string and number outside types, the calls that join
 *    class names, constants in capitals and the defaults of `$props()` with
 *    their whole value, imported components, icons and stylesheets.
 *
 * It reports too much on purpose: a class that paints the same pixel counts,
 * and so does a new message. The author then says so in the upgrade note
 * (scripts/upgrade-entries.mjs). A new TypeScript file draws nothing by
 * itself: what an older file takes from it shows in that file. It counts where
 * it does not show there: the older file has no other change, or a name came
 * from another file before.
 * What it cannot see: logic in a script that
 * changes without a string, a number or a class call (a condition that picks
 * another branch), a look that comes from a dependency, and a changed handler.
 */
import { execFileSync } from "node:child_process";
import { posix } from "node:path";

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

/** Wiring of an element: it paints nothing, and changes for other reasons. */
const QUIET_ON_ELEMENT =
  /^(id|for|name|title|tabindex|autocomplete|inputmode|enterkeyhint|form|href|rel|target|value|min|max|maxlength|aria-(label|labelledby|describedby|controls|live|atomic|owns|details|errormessage|roledescription|valuetext|valuenow|valuemin|valuemax|activedescendant))$/;
const QUIET = /^(on\w+|on:.+|bind:.+|use:.+|\{@attach.*|key|data-testid)$/;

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

/** The index after the regular expression that starts at `i`. @param {string} code @param {number} i */
function patternEnd(code, i) {
  let set = false;
  for (i++; i < code.length && code[i] !== "\n"; i++) {
    if (code[i] === "\\") i++;
    else if (code[i] === "[") set = true;
    else if (code[i] === "]") set = false;
    else if (code[i] === "/" && !set) return i + 1;
  }
  return i;
}

/**
 * Reads a script: its text without comments, and every string literal. A
 * template literal gives its fixed text with `${}` where a value stands, and
 * the literals inside its expressions on their own.
 * @param {string} code
 * @returns {{ code: string, literals: string[], numbers: string[], inserts: string[] }}
 *   `numbers` outside strings and patterns, `inserts` the code between `${}`
 */
export function read(code) {
  /** @type {string[]} */
  const literals = [];
  /** @type {string[]} */
  const numbers = [];
  /** @type {string[]} */
  const inserts = [];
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
        const at = i;
        run("}");
        inserts.push(squeeze(code.slice(at, i)));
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
        const from = i;
        i = patternEnd(code, i);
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
      if (/\d/.test(c) && !/[\w$.]/.test(code[i - 1] ?? "")) {
        const n = /** @type {RegExpExecArray} */ (
          /^\d[\w.]*/.exec(code.slice(i, i + 40))
        )[0];
        numbers.push(n);
        out += n;
        i += n.length;
        continue;
      }
      if (c === "{" || c === "(" || c === "[") depth++;
      if (c === "}" || c === ")" || c === "]") depth--;
      out += c;
      i++;
    }
  };
  run();
  return { code: out, literals, numbers, inserts };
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
  // Between the attributes of a tag a slash ends the tag, it opens no pattern.
  const inTag = stops.includes(">");
  for (let i = from; i < code.length; i++) {
    const c = /** @type {string} */ (code[i]);
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = "";
    } else if (
      c === "/" &&
      !/[/*]/.test(code[i + 1] ?? "") &&
      (depth > 0 || !inTag) &&
      BEFORE_REGEX.test(code.slice(Math.max(from, i - 12), i))
    ) {
      i = patternEnd(code, i) - 1;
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

const LITERAL = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g;

/** Code with the words of its strings sorted: their order paints nothing. */
const sorted = (/** @type {string} */ code) =>
  squeeze(
    code.replace(LITERAL, (l) => `"${words(l.slice(1, -1)).sort().join(" ")}"`),
  );

/** `import … from "x"`, `import "x"` and `export … from "x"`, types left out. */
const LINK =
  /\bimport\s+(?!type\b)(?:([^;"'()]+?)\s+from\s*)?["']([^"']+)["']|\bexport\s*(?!type\b)(\*(?:\s*as\s+[\w$]+)?|\{[^}]*\})\s*from\s*["']([^"']+)["']/g;

/**
 * What a script takes from other files: each name as this file knows it, and
 * the path it comes from.
 * @param {string} code without comments
 */
const linksOf = (code) =>
  [...code.matchAll(LINK)].map((m) => ({
    clause: squeeze(m[1] ?? m[3] ?? ""),
    from: String(m[2] ?? m[4]),
    passedOn: m[4] !== undefined,
  }));

/** A script without its types and imports, which paint nothing. @param {string} code */
function withoutTypes(code) {
  let out = "";
  let from = 0;
  for (const m of code.matchAll(
    /(?<=^|[;}\n])\s*(?:export\s+)?(?:(?:declare\s+)?(type)\s+\w+[^=;{]*=|(interface)\s+[^{]*\{|(import)\b(?!\s*[.(])|export\s*(?:type\s*)?(\*|\{[^}]*\}\s*(?=from\b)))/g,
  )) {
    if (m.index < from) continue;
    out += code.slice(from, m.index);
    const at = m.index + m[0].length;
    if (m[2]) from = valueEnd(code, at, "") + 1;
    else if (m[3] || m[4]) {
      const source = /["'][^"']*["']/g;
      source.lastIndex = at;
      source.exec(code);
      from = source.lastIndex || at;
    } else {
      // A union goes on over lines; without a semicolon the next statement ends it.
      const end = valueEnd(code, at, ";");
      const next =
        /\n\s*(?:export|const|let|var|function|type|interface|import|class|if|for|\$effect|async)\b/.exec(
          code.slice(at, end),
        );
      from = next ? at + next.index : end;
    }
  }
  return out + code.slice(from);
}

/**
 * What a script looks for in the page paints nothing: `x.closest("a")`. Unless
 * it styles what it finds.
 */
const LOOKUP =
  /(\.(?:querySelector(?:All)?|matches|closest)\s*(?:<[^()=&|;]*>\s*)?\(\s*)(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`[^`$]*`)(?=\s*,?\s*\)(?!\s*[?!]?\s*\.\s*(?:style|classList|className|animate|dataset|setAttribute|toggleAttribute)\b))/g;

/** @param {string} source */
export function scriptFacts(source) {
  const all = read(source).code;
  const plain = withoutTypes(all).replace(LOOKUP, "$1");
  const { code, literals, numbers, inserts } = read(plain);
  const out = literals.flatMap((l) => {
    const classes = literalClasses(l);
    // Class names and nothing else: their order paints nothing.
    if (classes.length === words(l).length) return classes.sort();
    return [...classes.sort(), `"${squeeze(l)}"`];
  });
  out.push(...numbers, ...inserts.map((x) => `\${${x}}`));
  for (const m of code.matchAll(/\?\?\s*([\w$.]+)/g)) out.push(`?? ${m[1]}`);
  for (const m of code.matchAll(/\b(?:cn|tv|cva|clsx|twMerge)\(/g)) {
    const at = m.index + m[0].length;
    out.push(`${m[0]}${sorted(code.slice(at, valueEnd(code, at, "")))})`);
  }
  for (const m of code.matchAll(/\bconst\s+([A-Z][A-Z0-9_]+)\b/g)) {
    const at = valueEnd(code, m.index + m[0].length, "=;");
    if (code[at] !== "=") continue;
    const value = sorted(code.slice(at + 1, valueEnd(code, at + 1, ";")));
    if (value.startsWith("/")) continue; // a pattern paints nothing
    out.push(`${m[1]} = ${value}`);
  }
  for (const { clause, from } of linksOf(all))
    if (/\.(svelte|css|svg)$|icon/i.test(from))
      out.push(`import ${clause} ${from}`);
  return [...out, ...propDefaults(code)];
}

/** Comments out, but not what looks like one inside a string. */
const stripCss = (/** @type {string} */ s) =>
  s.replace(
    /("(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*')|\/\*[\s\S]*?\*\//g,
    (_, text) => text ?? " ",
  );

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
 * in its expressions, and each expression, which says when they apply.
 * Sorted: the order of class names changes nothing.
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
    out.push(...literals.flatMap(words), `{${sorted(code)}}`);
    fixed += " ";
    i = end + 1;
  }
  return [...words(fixed.replace(/^["']|["']$/g, "")), ...out].sort();
}

/**
 * One attribute's facts.
 * @param {string} attribute
 * @param {boolean} element an HTML element, not a component: what `name` or
 *   `value` does to a component only the component knows
 */
function attributeFacts(attribute, element) {
  const at = attribute.indexOf("=");
  const named = at > 0 && !attribute.startsWith("{");
  const name = named ? attribute.slice(0, at) : attribute;
  if (QUIET.test(name) || (element && QUIET_ON_ELEMENT.test(name))) return [];
  const value = named ? attribute.slice(at + 1) : "";
  if (/class$/i.test(name) && named) return [`${name}:`, ...classFacts(value)];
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
    if (
      c === "{" &&
      markup[i + 1] === "/" &&
      !/[/*]/.test(markup[i + 2] ?? "")
    ) {
      const end = markup.indexOf("}", i);
      i = end < 0 ? markup.length : end + 1;
      continue;
    }
    if (c === "{") {
      const end = valueEnd(markup, i + 1, "");
      const inner = squeeze(read(markup.slice(i + 1, end)).code);
      if (inner !== ":else") out.push(`{${inner}}`);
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
        .flatMap((a) => attributeFacts(a, /^[a-z]/.test(String(tag[1])))),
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
    .replace(
      /<script(?:"[^"]*"|'[^']*'|[^>"'])*>([\s\S]*?)<\/script>/g,
      (_, code) => {
        out.push(...scriptFacts(code));
        return " ";
      },
    )
    .replace(
      /<style(?:"[^"]*"|'[^']*'|[^>"'])*>([\s\S]*?)<\/style>/g,
      (_, css) => {
        out.push(...cssFacts(css));
        return " ";
      },
    );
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
 * What a file takes from others of the package: the name, "" for an import
 * that only runs the file, the file, and whether it only passes the name on.
 * @param {string} path
 * @param {string} text
 */
function taken(path, text) {
  const scripts = path.endsWith(".svelte")
    ? [...text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1])
    : [text];
  return scripts.flatMap((script) =>
    linksOf(read(String(script)).code).flatMap(({ clause, from, passedOn }) => {
      const at = from.startsWith("$lib/")
        ? from.replace("$lib", "packages/svelte/src/lib")
        : from.startsWith(".")
          ? posix.join(posix.dirname(path), from)
          : null;
      if (!at) return [];
      const file = /\.(svelte|css|svg|ts)$/.test(at)
        ? at
        : `${at.replace(/\.js$/, "")}.ts`;
      const names = clause
        .split(/[{},]/)
        .map((name) => squeeze(name).replace(/^.*\sas\s/, ""))
        .filter((name) => name && !/^type\s/.test(name));
      if (clause && !names.length) return [];
      return (clause ? names : [""]).map((name) => ({ name, file, passedOn }));
    }),
  );
}

/**
 * The files an older file takes something from now without a trace of it in
 * its own facts, and the new files these take from in turn.
 * @param {FileChange[]} files
 */
function untold(files) {
  /** @type {Set<string>} */
  const out = new Set();
  for (const { path, before, after } of files) {
    if (before === null || after === null || path.endsWith(".css")) continue;
    const was = taken(path, before);
    const is = taken(path, after);
    const holds = (
      /** @type {typeof is} */ list,
      /** @type {typeof is[0]} */ x,
    ) => list.some((y) => y.name === x.name && y.file === x.file);
    const fresh = is.filter((x) => !holds(was, x));
    const gone = was.filter((x) => !holds(is, x));
    if (!fresh.length) continue;
    const a = lookFacts(path, before);
    const b = lookFacts(path, after);
    const silent = !minus(a, b).length && !minus(b, a).length;
    for (const { name, file, passedOn } of fresh)
      if (
        (silent && !passedOn) ||
        gone.some((x) => x.name === name || x.name === "*" || name === "*")
      )
        out.add(file);
  }
  // Such a file may pass on what a new one holds, a barrel that exists too.
  const added = new Set(
    files.filter((f) => f.before === null).map(({ path }) => path),
  );
  const texts = new Map(files.map(({ path, after }) => [path, after ?? ""]));
  for (const path of out)
    for (const { file } of taken(path, texts.get(path) ?? ""))
      if (added.has(file)) out.add(file);
  return out;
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
  const counts = untold(files);
  for (const { path, before, after } of files) {
    if (!isLookSource(path)) continue;
    const component = componentOf(path);
    if (!existed(component)) continue;
    const isNewScript =
      before === null && /^packages\/svelte\/.+\.ts$/.test(path);
    if (isNewScript && !counts.has(path)) continue;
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
