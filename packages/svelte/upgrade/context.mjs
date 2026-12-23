#!/usr/bin/env node
/**
 * Keeps a design document true to what ships. Plain Node, no dependencies.
 * The package's bin is `aurora-context`; run it where the document is, after
 * the new version is installed:
 *
 *   pnpm exec aurora-context write             write the generated blocks and the `describes` line
 *   pnpm exec aurora-context check             for CI: exit 1 when a part is not current
 *   pnpm exec aurora-context read <heading>…   somebody has read these sections as they are now
 *
 *   --map <f>     what comes from where (default: design/design-context.json,
 *                 then docs/design/design-context.json)
 *   --html <f>    the page shell whose root carries the look (default: src/app.html)
 *   --css <f>     a stylesheet, with everything it imports; repeat it for more,
 *                 in the order they load (default: src/app.css)
 *   --brand <id>  the brand on the root (default: the map's `brand`); a page
 *                 shell is then not needed
 *   --warn        check: print the sections to read again, but do not fail for them
 *
 * In Aurora's own repository the sources are named:
 *
 *   node packages/svelte/upgrade/context.mjs check \
 *     --css packages/tokens/src/lib/tailwind.css \
 *     --css packages/svelte/src/lib/styles/foundations.css
 *
 * The map lists `blocks` (the text between `generated:start <name>` and
 * `generated:end <name>`) and `sections` (a level 2 heading and what it
 * reads: tokens, attributes of the root, components, files). A value is what
 * the browser would compute on the root, with its attributes and the brand
 * (resolve.mjs); keys and their order stay the document's.
 *
 * Every key of a block has a source in the map: the group's pattern (`from`),
 * or a line of its own (in the group or its `own`): a token, a literal, or
 *   { "token": "--x", "stop": 2 }      the second colour of a gradient
 *   { "token": "--x", "width": 640 }   the value on a screen this wide, in px
 * or it stands in the block's `byHand`, a list of paths in which `*` is any
 * part of one level (`typography.*.fontWeight`, `spacing.gutter-*`); such a
 * key is left alone. A key with neither, a `byHand` path without a key and a
 * token that is not there are errors.
 *
 * Without a `width` a value is read at 390 px, a phone: the styles are
 * written for it and add to it upwards. It then has to be the same at every
 * width and under a finger as under a mouse; one that is not is an error
 * until the map names a width. The density is the root's own.
 *
 * `read` writes to the map's `reviewed`: per heading the version and a hash of
 * each thing it reads that has a value. A plain version there means "read
 * against it, hash unknown". A section has to be read again when a token or
 * an attribute it reads has another value, or when a later version changed
 * the look of a component it reads and the app has not kept the old one
 * (`.aurora/looks.json`). After an edit of the text, run `read` in the same
 * commit. Files are only checked to exist.
 *
 * Exit codes: 0 done, 1 something is not current or could not be computed,
 * 2 a usage error.
 */
import { createHash } from "node:crypto";
import {
  existsSync,
  globSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { between, compareVersions, looksOf } from "./looks.mjs";
import {
  breakpoints,
  resolver,
  split,
  stripComments,
  toSrgb,
} from "./resolve.mjs";

/** @typedef {import("./looks.mjs").Entry} Entry */
/** @typedef {import("./looks.mjs").Record_} Record_ */
/** @typedef {import("./resolve.mjs").Root} Root */
/** @typedef {import("./resolve.mjs").Resolver} Resolver */
/**
 * @typedef {{ token: string, stop?: number, width?: number }} Named
 * @typedef {{ from?: string, family?: string, own?: Record<string, string | Named>, [key: string]: string | Named | Record<string, string | Named> | undefined }} Group
 * @typedef {{ file: string, form: string, brand?: string, mode?: string, colors?: Group, typography?: Group, rounded?: Group, spacing?: Group, byHand?: string[] }} Block
 * @typedef {Named & { step?: number, pattern?: boolean }} Source
 * @typedef {string | { version?: string, hash: Record<string, string> }} Reviewed
 * @typedef {{ describes?: string[], blocks?: Record<string, Block>, sections?: Record<string, string[]>, reviewed?: Record<string, Reviewed> }} DesignMap
 * @typedef {{ at: (dark: boolean, width?: number, coarse?: boolean) => Resolver, widths: number[] }} Values
 *   `widths`: one on each side of every breakpoint, ascending
 * @typedef {{ name: string, was: string | null, now: string | null }} Difference null: not there
 * @typedef {{ text: string, differences: Difference[], problems: string[], byHand: string[] }} Generated `byHand`: groups with such keys
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const MAPS = ["design/design-context.json", "docs/design/design-context.json"];
const LOOKS = ".aurora/looks.json";
/** The width in px a value is read at when the map names none. */
const PHONE = 390;

const USAGE = `Usage: aurora-context write
       aurora-context check [--warn]
       aurora-context read <heading>…
Options: --map <file> --html <file> --css <file>… --brand <id>`;

const escape = (/** @type {string} */ s) =>
  s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const glob = (/** @type {string} */ s) =>
  new RegExp(`^${s.split("*").map(escape).join(".*")}$`);

/**
 * The folder of an installed package, as Node finds it from a folder.
 * @param {string} name
 * @param {string} from
 */
function packageDir(name, from) {
  for (let dir = from; ; dir = dirname(dir)) {
    const at = join(dir, "node_modules", name);
    if (existsSync(join(at, "package.json"))) return realpathSync(at);
    if (dir === dirname(dir)) return null;
  }
}

/**
 * The file an `@import` names, null when there is none.
 * @param {string} specifier
 * @param {string} from the folder of the file that imports it
 */
function importedFile(specifier, from) {
  const near = resolve(from, specifier);
  if (statSync(near, { throwIfNoEntry: false })?.isFile())
    return realpathSync(near);
  const m = /^((?:@[^/]+\/)?[^./][^/]*)(\/.+)?$/.exec(specifier);
  const dir = m && packageDir(String(m[1]), from);
  if (!dir) return null;
  const sub = m[2] ?? "";
  const { exports, style } = JSON.parse(
    readFileSync(join(dir, "package.json"), "utf8"),
  );
  const entry = exports?.[`.${sub}`];
  const target =
    typeof entry === "string"
      ? entry
      : (entry?.style ?? entry?.default ?? (sub ? `.${sub}` : style));
  if (typeof target !== "string") return null;
  const file = join(dir, target);
  return existsSync(file) ? file : null;
}

/**
 * A stylesheet with everything it imports in place.
 * @param {string} file
 * @param {string[]} [open] the files that are importing it
 * @returns {string}
 */
function stylesheet(file, open = []) {
  if (open.includes(file)) return "";
  return stripComments(readFileSync(file, "utf8")).replace(
    /@import\s+(?:url\(\s*)?(["'])(.*?)\1\s*\)?([^;]*);/g,
    (_, _quote, /** @type {string} */ specifier, /** @type {string} */ how) => {
      if (/^(https?:)?\/\//.test(specifier)) return "";
      const found = importedFile(specifier, dirname(file));
      if (!found) throw new Error(`${file} imports ${specifier}: not found`);
      let css = stylesheet(found, [...open, file]);
      const layer = /\blayer(?:\(([^)]*)\))?/.exec(how);
      const media = how
        .replace(/\b(?:layer|source|theme|prefix)\([^)]*\)|\blayer\b/g, "")
        .trim();
      if (layer) css = `@layer ${layer[1] ?? ""} {${css}}`;
      return media ? `@media ${media} {${css}}` : css;
    },
  );
}

/** The attributes of the page shell's `<html>`. @param {string} html @returns {Root} */
export function rootOf(html) {
  const tag = /<html\b((?:"[^"]*"|'[^']*'|[^>"'])*)>/i.exec(
    html.replace(/<!--[\s\S]*?-->/g, ""),
  );
  if (!tag) throw new Error("no <html> tag");
  /** @type {Record<string, string>} */
  const attributes = {};
  for (const m of String(tag[1]).matchAll(
    /([^\s=/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g,
  ))
    attributes[String(m[1])] = m[2] ?? m[3] ?? m[4] ?? "";
  const { class: names = "", ...rest } = attributes;
  return { attributes: rest, classes: names.split(/\s+/).filter(Boolean) };
}

/** The root in one mode. @param {Root} root @param {boolean} dark @returns {Root} */
function inMode({ attributes, classes }, dark) {
  const mode = attributes["data-aurora-mode"];
  const next = { ...attributes };
  if (mode !== undefined && mode !== "system")
    next["data-aurora-mode"] = dark ? "dark" : "light";
  const others = classes.filter((c) => c !== "dark");
  return {
    attributes: next,
    classes: dark && mode !== "system" ? [...others, "dark"] : others,
  };
}

/** The lengths of a value in px, at a root of 16px. @param {string} value */
const inPx = (value) =>
  value.replace(
    /(?<![\w.-])(-?(?:\d+\.?\d*|\.\d+))rem\b/g,
    (_, n) => `${Number((Number(n) * 16).toFixed(4))}px`,
  );

/** The colours of a gradient, in order; none when it is something else. @param {string} value */
function stops(value) {
  const inner = /^[\w-]*gradient\(([\s\S]*)\)$/.exec(value)?.[1];
  const parts = split(inner ?? "", /,/);
  if (
    /^(to|from|at|in|circle|ellipse|closest-\S+|farthest-\S+|[-\d.]+[a-z%]+)(\s|$)/i.test(
      parts[0] ?? "",
    )
  )
    parts.shift();
  return parts.map((part) => String(split(part, /\s/)[0])).filter(Boolean);
}

/** @param {string} raw */
const unquote = (raw) =>
  /^(["']).*\1$/.test(raw)
    ? raw.startsWith("'")
      ? raw.slice(1, -1).replaceAll("''", "'")
      : raw.slice(1, -1).replace(/\\(["\\])/g, "$1")
    : raw;
/** @param {string} value */
const quote = (value) =>
  /^-?[\d.]+$/.test(value)
    ? value
    : /["\\]/.test(value)
      ? `'${value.replaceAll("'", "''")}'`
      : `"${value}"`;

/** What a group says about itself; everything else in it is a key. */
const ABOUT = ["from", "own", "family", "edges"];

/**
 * Where the map says a key of a group comes from.
 * @param {Group} group
 * @param {string} key
 * @returns {Source | { literal: string } | { wrong: string } | null}
 */
function sourceOf(group, key) {
  const named =
    group.own?.[key] ?? (ABOUT.includes(key) ? undefined : group[key]);
  if (typeof named === "string") {
    if (/^--[\w-]+$/.test(named)) return { token: named };
    return named.includes("--")
      ? { wrong: `the map's "${named}" is neither a token nor a value` }
      : { literal: named };
  }
  if (named) {
    const { token, stop, width, ...rest } = /** @type {Named} */ (named);
    const count = (/** @type {unknown} */ n) =>
      n === undefined || (Number.isInteger(n) && Number(n) > 0);
    return typeof token === "string" &&
      /^--[\w-]+$/.test(token) &&
      count(stop) &&
      count(width) &&
      !Object.keys(rest).length
      ? { token, stop, width }
      : { wrong: `the map's ${JSON.stringify(named)} is no source` };
  }
  const from = group.from ?? "";
  if (/^\d+(\.\d+)?$/.test(key) && /step of --spacing\b/.test(from))
    return { token: "--spacing", step: Number(key) };
  const pattern = /--[\w-]*<\w+>/.exec(from)?.[0];
  return pattern
    ? { token: pattern.replace(/<\w+>/, () => key), pattern: true }
    : null;
}

/**
 * Whether a `byHand` path names a key. A key may have a dot in it ("1.5"), so
 * the levels are the key's, not the dots'.
 * @param {string} pattern
 * @param {string[]} path
 */
function names(pattern, path) {
  const words = pattern.split(".");
  if (words.length < path.length) return false;
  const [first = "", ...rest] = words;
  const levels =
    path.length < 3
      ? [first, rest.join(".")]
      : [first, rest.slice(0, -1).join("."), String(rest.at(-1))];
  return levels.every((level, i) => glob(level).test(path[i] ?? ""));
}

/** @type {Record<string, string>} */
const TYPE = {
  fontSize: "",
  lineHeight: "--line-height",
  letterSpacing: "--letter-spacing",
};

/**
 * A `frontmatter` block (YAML, two spaces a level) as it has to be.
 * @param {string} text what stands between the markers
 * @param {Block} block
 * @param {Values} values
 * @returns {Generated}
 */
function frontmatter(text, block, values) {
  const lines = text.split("\n");
  /** @type {{ line: number, indent: string, key: string, raw: string, path: string[] }[]} */
  const entries = [];
  /** @type {string[]} */
  const path = [];
  lines.forEach((line, at) => {
    const m = /^( *)("[^"]*"|'[^']*'|[\w.-]+):(?: +(.*?))? *$/.exec(line);
    if (!m) return;
    const indent = String(m[1]);
    path.length = indent.length / 2;
    path.push(unquote(String(m[2])));
    entries.push({
      line: at,
      indent,
      key: String(m[2]),
      raw: m[3] ?? "",
      path: [...path],
    });
  });

  /** @type {Difference[]} */
  const differences = [];
  /** @type {string[]} */
  const problems = [];
  /** @type {Set<string>} */
  const handGroups = new Set();
  /** @type {Set<number>} */
  const removed = new Set();
  /** @type {Map<number, string[]>} */
  const added = new Map();
  const { byHand = [], colors, typography } = block;
  const base = block.mode === "dark";
  const isHand = (/** @type {string[]} */ p) =>
    byHand.some((pattern) => names(pattern, p));
  const has = (/** @type {string[]} */ p) =>
    entries.some((e) => e.path.join("\n") === p.join("\n"));

  // The document's own form: lengths in rem as the tokens have them, or px.
  const lengths = (/** @type {string} */ v) =>
    /\drem\b/.test(text) ? v : inPx(v);
  const computed = /sRGB/.test(colors?.from ?? "");
  const pairs = /dark-<\w+>/.test(colors?.from ?? "");
  const paint = (/** @type {string} */ v) => (computed ? toSrgb(v) : v);

  /**
   * What a source gives now, or why it gives nothing.
   * @param {Source | { literal: string } | { wrong: string }} source
   * @param {boolean} dark
   * @param {(value: string) => string | null} form
   * @returns {{ now: string } | { why: string }}
   */
  const compute = (source, dark, form) => {
    if ("wrong" in source) return { why: source.wrong };
    if ("literal" in source) return { now: source.literal };
    const { token, stop, step, width } = source;
    /** @param {Resolver} of @returns {{ now: string } | { why: string }} */
    const read = (of) => {
      let value = of(token);
      if (value === null)
        return {
          why: `${token} is not set on the root, or cannot be computed`,
        };
      if (stop !== undefined) {
        const all = stops(value);
        value = all[stop - 1] ?? null;
        if (value === null || toSrgb(value) === null)
          return {
            why: `${token} has no colour at stop ${stop}: it has ${all.join(", ") || "no stops"}`,
          };
      }
      if (step !== undefined) {
        const m = /^([\d.]+)([a-z]+)$/.exec(value);
        if (!m) return { why: `${token} is no length: ${value}` };
        value = `${Number((Number(m[1]) * step).toFixed(4))}${m[2]}`;
      }
      const now = form(value);
      return now === null
        ? { why: `${token} is not a colour: ${value}` }
        : { now };
    };
    const own = read(values.at(dark, width));
    if (width !== undefined) return own;
    const told = (/** @type {{ now: string } | { why: string }} */ r) =>
      "now" in r ? r.now : "not set";
    for (const w of values.widths) {
      const other = read(values.at(dark, w));
      if (told(other) !== told(own))
        return {
          why: `${token} is ${told(own)} at ${PHONE}px and ${told(other)} at ${Math.round(w)}px: name a width in the map, or the key in byHand`,
        };
    }
    const touch = read(values.at(dark, undefined, true));
    if (told(touch) !== told(own))
      return {
        why: `${token} is ${told(own)} under a mouse and ${told(touch)} under a finger: name a width in the map (its value is the mouse's), or the key in byHand`,
      };
    return own;
  };

  /**
   * @param {typeof entries[number]} entry
   * @param {string | null} now null: the key goes
   * @param {string} token
   */
  const settle = (entry, now, token) => {
    const was = unquote(entry.raw);
    if (was === now) return;
    const name = `${entry.path.join(".")}${token && ` (${token})`}`;
    differences.push({ name, was, now });
    if (now === null) removed.add(entry.line);
    else lines[entry.line] = `${entry.indent}${entry.key}: ${quote(now)}`;
  };
  /**
   * @param {typeof entries[number]} after
   * @param {string[]} where
   * @param {string} token
   * @param {string} now
   */
  const add = (after, where, token, now) => {
    differences.push({ name: `${where.join(".")} (${token})`, was: null, now });
    added.set(after.line, [
      ...(added.get(after.line) ?? []),
      `${after.indent}${where.at(-1)}: ${quote(now)}`,
    ]);
  };
  const tokenOf = (/** @type {ReturnType<typeof sourceOf>} */ s) =>
    s && "token" in s ? s.token : "";

  for (const e of entries.filter((x) => x.raw !== "")) {
    const [area = "", key = "", field] = e.path;
    const name = e.path.join(".");
    const group =
      area === "colors" ||
      area === "typography" ||
      area === "rounded" ||
      area === "spacing"
        ? block[area]
        : undefined;
    if (isHand(e.path)) {
      handGroups.add(area);
      if (
        group &&
        field === undefined &&
        (group.own?.[key] ?? (ABOUT.includes(key) ? undefined : group[key]))
      )
        problems.push(`${name}: the map has it in byHand and names a source`);
      continue;
    }
    const isDark = area === "colors" && pairs && key.startsWith("dark-");
    const light = isDark ? key.slice(5) : key;
    /** @type {ReturnType<typeof sourceOf>} */
    let source = null;
    /** @type {(value: string) => string | null} */
    let form = area === "colors" ? paint : lengths;
    if (group && area !== "typography" && e.path.length === 2)
      source = sourceOf(group, light);
    else if (group && e.path.length === 3 && field === "fontFamily") {
      if (group.family) source = { token: group.family };
      // Without quotes in it the document names the first and the last.
      if (!/["']/.test(unquote(e.raw)))
        form = (stack) => {
          const faces = split(stack, /,/);
          return [...new Set([faces[0], faces.at(-1)])]
            .map((f) => unquote(String(f)))
            .join(", ");
        };
    } else if (group && e.path.length === 3 && field && field in TYPE) {
      source = sourceOf(group, key);
      if (source && "token" in source)
        source = { ...source, token: `${source.token}${TYPE[field]}` };
    }
    if (!source) {
      problems.push(
        `${name}: the map names no source, and byHand not this key`,
      );
      continue;
    }
    const got = compute(source, isDark || base, form);
    if ("why" in got) {
      problems.push(`${name}: ${got.why}`);
      continue;
    }
    // A Dark value is listed where it differs.
    const other = isDark ? compute(source, base, form) : null;
    const same = other && "now" in other && other.now === got.now;
    settle(e, same ? null : got.now, tokenOf(source));
  }

  // What the document has to gain: a Dark value that now differs, a line
  // height or tracking of a role that follows the pattern. A role with a line
  // of its own in the map borrows a size, so nothing is added to it.
  const last = entries.filter((e) => e.path[0] === "colors").at(-1);
  if (colors && pairs && last)
    for (const { path: p } of entries) {
      const [area, key = ""] = p;
      const partner = ["colors", `dark-${key}`];
      if (area !== "colors" || p.length !== 2 || key.startsWith("dark-"))
        continue;
      if (has(partner) || isHand(p) || isHand(partner)) continue;
      const source = sourceOf(colors, key);
      if (!source) continue;
      const [day, night] = [base, true].map((d) => compute(source, d, paint));
      if (!day || !night || !("now" in day)) continue;
      if ("why" in night) problems.push(`${partner.join(".")}: ${night.why}`);
      else if (night.now !== day.now)
        add(last, partner, tokenOf(source), night.now);
    }
  if (typography)
    for (const { path: p } of entries) {
      const [area, role = ""] = p;
      if (area !== "typography" || p.length !== 2) continue;
      const source = sourceOf(typography, role);
      const end = entries
        .filter((e) => e.path[0] === area && e.path[1] === role)
        .at(-1);
      if (!source || !("token" in source) || !source.pattern || !end) continue;
      for (const [field, suffix] of Object.entries(TYPE)) {
        const token = source.token + suffix;
        const where = [area, role, field];
        if (!suffix || has(where) || isHand(where)) continue;
        if (values.at(base)(token) === null) continue;
        const got = compute({ token }, base, lengths);
        if ("now" in got) add(end, where, token, got.now);
        else problems.push(`${where.join(".")}: ${got.why}`);
      }
    }

  for (const pattern of byHand)
    if (!entries.some((e) => e.raw !== "" && names(pattern, e.path)))
      problems.push(
        `${pattern}: byHand names it, and the block has no such key`,
      );

  return {
    text: lines
      .flatMap((line, i) => [
        ...(removed.has(i) ? [] : [line]),
        ...(added.get(i) ?? []),
      ])
      .join("\n"),
    differences,
    problems,
    byHand: [...handGroups],
  };
}

const kebab = (/** @type {string} */ s) =>
  s.replace(/([a-z\d])([A-Z])/g, "$1-$2").toLowerCase();

/** The names a component can be called by: folders and modules. @param {string} pkg @returns {Set<string>} */
function componentNames(pkg) {
  /** @type {Set<string>} */
  const out = new Set();
  /** @param {string} dir */
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name.startsWith("__") || e.name === "locales") continue;
      out.add(kebab(e.name.replace(/\..*$/, "")));
      if (e.isDirectory()) walk(join(dir, e.name));
    }
  };
  for (const dir of ["dist", "src/lib"].map((d) => join(pkg, d)))
    if (existsSync(dir)) {
      walk(dir);
      break;
    }
  return out;
}

/** @param {string} text */
const short = (text) =>
  createHash("sha256").update(text).digest("hex").slice(0, 8);

/** Where the JSON object that opens at `i` ends. @param {string} json @param {number} i */
function objectEnd(json, i) {
  let depth = 0;
  for (const m of json.slice(i).matchAll(/"(?:\\.|[^"\\])*"|[{}]/g)) {
    if (m[0] === "{") depth++;
    else if (m[0] === "}" && --depth === 0) return i + m.index + 1;
  }
  throw new Error("the map is not valid JSON");
}

/**
 * The map's text with another `reviewed`; everything else keeps its form.
 * @param {string} json
 * @param {Record<string, Reviewed>} reviewed
 */
function withReviewed(json, reviewed) {
  const value = JSON.stringify(reviewed, null, 2).replaceAll("\n", "\n  ");
  const there = /(?<=\n {2}"reviewed"\s*:\s*)\{/.exec(json);
  if (there)
    return `${json.slice(0, there.index)}${value}${json.slice(objectEnd(json, there.index))}`;
  if (/(?<!\\)"reviewed"\s*:/.test(json))
    return `${JSON.stringify({ ...JSON.parse(json), reviewed }, null, 2)}\n`;
  const end = json.lastIndexOf("}");
  return `${json.slice(0, end).trimEnd()},\n  "reviewed": ${value}\n${json.slice(end)}`;
}

/**
 * @param {string[]} argv
 * @param {{ cwd?: string, entries?: Entry[], log?: (line: string) => void }} [opts]
 * @returns {number} the exit code
 */
export function main(
  argv,
  {
    cwd = process.cwd(),
    entries = JSON.parse(readFileSync(join(HERE, "entries.json"), "utf8"))
      .entries,
    log = console.log,
  } = {},
) {
  let args;
  try {
    args = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        map: { type: "string" },
        html: { type: "string" },
        css: { type: "string", multiple: true },
        brand: { type: "string" },
        warn: { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
      },
    });
  } catch (e) {
    log(`${/** @type {Error} */ (e).message}\n${USAGE}`);
    return 2;
  }
  const { values: options, positionals } = args;
  const [command = "", ...headings] = positionals;
  if (options.help) {
    log(USAGE);
    return 0;
  }
  if (
    !["write", "check", "read"].includes(command) ||
    (command === "read") !== headings.length > 0
  ) {
    log(USAGE);
    return 2;
  }
  const at = (/** @type {string} */ p) => resolve(cwd, p);

  try {
    const mapName = options.map ?? MAPS.find((f) => existsSync(at(f)));
    if (!mapName)
      throw new Error(`no ${MAPS.join(" or ")}: name it with --map`);
    const mapText = readFileSync(at(mapName), "utf8");
    /** @type {DesignMap} */
    const map = JSON.parse(mapText);
    const { blocks = {}, sections = {}, reviewed = {} } = map;

    // The sources: the root's attributes and the styles.
    const brand =
      options.brand ?? Object.values(blocks).find((b) => b.brand)?.brand;
    const html = options.html ?? "src/app.html";
    /** @type {Root} */
    const root =
      brand && !options.html && !existsSync(at(html))
        ? { attributes: {}, classes: [] }
        : rootOf(readFileSync(at(html), "utf8"));
    if (brand) root.attributes["data-aurora-brand"] = brand;
    const css = (options.css ?? ["src/app.css"]).map((f) =>
      stylesheet(realpathSync(at(f))),
    );
    /** @type {Map<string, Resolver>} */
    const screens = new Map();
    /** @type {Values} */
    const values = {
      at: (dark, width = PHONE, coarse = false) => {
        const key = `${dark} ${width} ${coarse}`;
        const known = screens.get(key);
        if (known) return known;
        const made = resolver({
          css,
          root: inMode(root, dark),
          dark,
          width,
          coarse,
        });
        screens.set(key, made);
        return made;
      },
      widths: breakpoints(css).flatMap((w) => [w - 0.5, w, w + 0.5]),
    };
    const light = values.at(false);
    const dark = values.at(true);
    const pkg = packageDir("@aurora/svelte", cwd) ?? resolve(HERE, "..");
    const versionOf = (/** @type {string} */ name) => {
      const dir = packageDir(name, cwd);
      if (!dir) throw new Error(`${name} is not installed here`);
      /** @type {string} */
      const version = JSON.parse(
        readFileSync(join(dir, "package.json"), "utf8"),
      ).version;
      return version;
    };
    const version = map.describes ? versionOf("@aurora/svelte") : undefined;

    // What a section reads that has a value: a hash for each name in its list.
    const hashed = (/** @type {string} */ item) => /^(--|data-)/.test(item);
    const every = [
      ...new Set(
        [false, true].flatMap((d) =>
          [PHONE, ...values.widths].flatMap((w) => values.at(d, w).names),
        ),
      ),
    ].sort();
    const tokensOf = (/** @type {string} */ item) => {
      const is = glob(item);
      return every.filter((n) => is.test(n));
    };
    // A token's value, and where another width or a finger changes it.
    const course = (/** @type {string} */ n, /** @type {boolean} */ d) => {
      const base = values.at(d).partial(n);
      const out = [`${base}`];
      let last = values.at(d, values.widths[0]).partial(n);
      for (const w of values.widths) {
        const v = values.at(d, w).partial(n);
        if (v !== last) out.push(`${w}:${v}`);
        last = v;
      }
      const touch = values.at(d, PHONE, true).partial(n);
      if (touch !== base) out.push(`touch:${touch}`);
      return out.join(" ");
    };
    const hashOf = (/** @type {string} */ item) => {
      const is = glob(item);
      return short(
        item.startsWith("--")
          ? tokensOf(item)
              .map((n) => `${n}:${course(n, false)}|${course(n, true)}`)
              .join("\n")
          : Object.entries(root.attributes)
              .filter(([n]) => is.test(n))
              .map(([n, v]) => `${n}=${v}`)
              .sort()
              .join("\n"),
      );
    };

    if (command === "read") {
      const next = { ...reviewed };
      for (const heading of headings) {
        const reads = sections[heading];
        if (!reads)
          throw new Error(
            `${mapName} has no section "${heading}": ${Object.keys(sections).join(", ")}`,
          );
        next[heading] = {
          ...(version ? { version } : {}),
          hash: Object.fromEntries(
            reads.filter(hashed).map((item) => [item, hashOf(item)]),
          ),
        };
      }
      writeFileSync(at(mapName), withReviewed(mapText, next));
      log(`Read as it is now: ${headings.join(", ")}`);
      return 0;
    }

    /** @type {string[]} */
    const bad = [];
    /** @type {string[]} */
    const again = [];
    /** @type {string[]} */
    const notes = [];
    /** @type {string[]} */
    const changed = [];

    // The generated blocks and the `describes` line.
    /** @type {Map<string, string>} */
    const files = new Map();
    const read = (/** @type {string} */ f) => {
      const text = files.get(f) ?? readFileSync(at(f), "utf8");
      files.set(f, text);
      return text;
    };
    for (const [name, block] of Object.entries(blocks)) {
      const text = read(block.file);
      const where = `${block.file}, block ${name}`;
      if (block.form !== "frontmatter") {
        bad.push(
          `${where}: this version cannot write the form "${block.form}"`,
        );
        continue;
      }
      const m = new RegExp(
        String.raw`(^# generated:start ${escape(name)}(?: [^\n]*)?\n)([\s\S]*?)(?=^# generated:end ${escape(name)}\s*$)`,
        "m",
      ).exec(text);
      if (!m) {
        bad.push(`${where}: no markers generated:start and generated:end`);
        continue;
      }
      const made = frontmatter(String(m[2]), block, values);
      for (const d of made.differences)
        changed.push(
          `${block.file} ${d.name}: ${d.was ?? "not there"} in the document, ${d.now ?? "not listed"} now`,
        );
      bad.push(...made.problems.map((p) => `${block.file} ${p}`));
      if (made.byHand.length)
        notes.push(`${where}: some keys by hand in ${made.byHand.join(", ")}`);
      const start = m.index + String(m[1]).length;
      files.set(
        block.file,
        text.slice(0, start) +
          made.text +
          text.slice(start + String(m[2]).length),
      );
    }
    const documents = [...files.keys()];
    if (map.describes) {
      const line = `<!-- describes: ${map.describes.map((n) => `${n}@${versionOf(n)}`).join(" ")} -->`;
      for (const f of documents) {
        const text = read(f);
        const was = /^<!-- describes: .*-->[ \t]*$/m.exec(text)?.[0];
        if (was === undefined || was === line) continue;
        changed.push(`${f} describes: ${was} in the document, ${line} now`);
        files.set(
          f,
          text.replace(was, () => line),
        );
      }
    }

    if (command === "write") {
      for (const [f, text] of files)
        if (text !== readFileSync(at(f), "utf8")) writeFileSync(at(f), text);
      for (const line of [...changed, ...bad, ...notes]) log(line);
      log(
        changed.length
          ? "aurora-context: written"
          : "aurora-context: nothing to write",
      );
      return bad.length ? 1 : 0;
    }
    bad.unshift(...changed);

    // What the sections read: it has to exist, and somebody has to have read
    // the text against it.
    const components = componentNames(pkg);
    const sheets = css.join("\n");
    const declared = new Set(
      [...sheets.matchAll(/(?<=[{;\s])(--[\w-]+)\s*:/g)].map((m) =>
        String(m[1]),
      ),
    );
    /** @param {string} item */
    const exists = (item) => {
      const is = glob(item);
      if (item.startsWith("--")) return [...declared].some((n) => is.test(n));
      if (item.startsWith("data-"))
        return [...sheets.matchAll(/\[\s*(data-[\w-]+)/g)].some((m) =>
          is.test(String(m[1])),
        );
      if (item.startsWith("@")) return importedFile(item, cwd) !== null;
      if (/[/.]/.test(item)) return globSync(item, { cwd }).length > 0;
      return components.has(item);
    };
    /** @type {Record_ | null} */
    const looks = existsSync(at(LOOKS))
      ? JSON.parse(readFileSync(at(LOOKS), "utf8"))
      : null;
    const prose = documents.map(read).join("\n");
    /** @type {string[]} */
    const unknown = [];
    /** @type {Set<string>} */
    const open = new Set();
    for (const [heading, reads] of Object.entries(sections)) {
      if (!new RegExp(`^## ${escape(heading)}\\s*$`, "m").test(prose))
        bad.push(`${heading}: the document has no such level 2 heading`);
      for (const item of reads)
        if (!exists(item)) bad.push(`${heading}: ${item} does not exist`);
      const last = reviewed[heading];
      if (last === undefined) {
        if (reads.length) unknown.push(heading);
        continue;
      }
      const { version: from, hash } =
        typeof last === "string" ? { version: last, hash: null } : last;
      /** @type {string[]} */
      const why = [];
      const valued = reads.filter(hashed);
      for (const n of valued.flatMap((i) =>
        i.startsWith("--") ? tokensOf(i) : [],
      ))
        if (light(n) === null || dark(n) === null) open.add(n);
      if (hash) {
        for (const item of valued) {
          if (!(item in hash)) why.push(`${item} is new in the map`);
          else if (hash[item] !== hashOf(item)) {
            const names = item.startsWith("--") ? tokensOf(item) : [];
            const now =
              names.length > 0 && names.length <= 4
                ? names.map(
                    (n) => `${n} is ${light(n)} in Light, ${dark(n)} in Dark`,
                  )
                : [];
            why.push([`${item} has other values`, ...now].join("; "));
          }
        }
      } else if (valued.length) {
        if (from === version) unknown.push(heading);
        else
          why.push(
            `read against ${from}, before values were recorded: ${valued.join(", ")}`,
          );
      }
      if (from && version && compareVersions(from, version) < 0)
        for (const look of looksOf(between(entries, from, version))) {
          if (looks?.looks[look.id]?.state === "kept") continue;
          for (const c of look.components.filter((x) => reads.includes(x)))
            why.push(
              `${c} looks different (${look.id}): ${look.now ?? look.title}`,
            );
        }
      if (why.length)
        again.push(
          `${heading}: read it again, then run aurora-context read ${JSON.stringify(heading)}\n${why.map((w) => `    ${w}`).join("\n")}`,
        );
    }
    if (unknown.length)
      notes.push(
        `No values recorded for ${unknown.join(", ")}: a change of a token will not show until aurora-context read has run`,
      );

    if (open.size)
      notes.push(
        `Only a browser can compute ${[...open].join(", ")}: compared as written`,
      );

    for (const line of [...bad, ...again, ...notes]) log(line);
    const failed = bad.length > 0 || (again.length > 0 && !options.warn);
    if (!failed)
      log(`aurora-context: ${documents.join(", ") || mapName} is current`);
    return failed ? 1 : 0;
  } catch (e) {
    log(/** @type {Error} */ (e).message);
    return 2;
  }
}

const invoked = process.argv[1];
if (
  invoked &&
  statSync(invoked, { throwIfNoEntry: false }) &&
  realpathSync(invoked) === realpathSync(fileURLToPath(import.meta.url))
)
  process.exit(main(process.argv.slice(2)));
