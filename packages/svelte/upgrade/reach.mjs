/**
 * Which parts of the installed library an app can show: those its code names,
 * and everything these import in turn. A change of any other part asks nothing
 * of the app.
 *
 * It follows no import of the app: every code file of the repository is read,
 * and every place that names the package counts, in a comment as well. A wrong
 * "may be" costs a question, a wrong "no" hides a change, so where anything
 * is unclear the answer is "may be".
 *
 * Not seen: a published package that brings the library only through another
 * published one, a name the code puts together from pieces, and an alias to
 * the library that is set up outside of a config file.
 */
import {
  existsSync,
  readFileSync,
  readdirSync,
  realpathSync,
  statSync,
} from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";
import { ANYWHERE } from "./compare.mjs";

const NAME = "@aurora/svelte";
/** Every module a text names: static, side-effect and dynamic imports. */
const IMPORT = /\b(?:from|import)\s{0,9}\(?\s{0,9}["'`]([^"'`\n]+)["'`]/g;
/** A path from the file itself that names something: `../ui/row`, not `../..`. */
const PATH = /["'`]((?:\.\/|(?:\.\.\/)+)[^./"'`\n][^"'`\n]*)["'`]/g;
/** The same up to any folder, also without quotes: `url(../../ui/theme.css)`. */
const LED = /(?<![\w./-])((?:\.\.?\/)+[^"'`\n)\s;,]*)/g;
/** Code that can draw a part. Markdown can only through a preprocessor. */
const CODE = /\.(svelte|svx|astro|vue|[cm]?[jt]sx?|html)$/;
const MARKDOWN = /\.mdx?$/;
const DRAWS_MARKDOWN = /^(mdsvex|astro|@astrojs\/mdx|@sveltepress\/.*)$/;
const STYLE = /\.(css|scss|sass|less|pcss)$/;
const CONFIG = /\.config\.[cm]?[jt]s$/;
const TSCONFIG = /^[jt]sconfig.*\.json$/;
/** Files that show nothing to the people who use the app, by their name. */
export const ASIDE = /\.(test|spec|stories)\.[^/\\]*$/;
/** Folders with no code of the app in them, wherever they are. */
const NEVER = new Set([
  "node_modules",
  ".git",
  ".svelte-kit",
  ".claude",
  // The record, and the pages about gaps, with text of the library in them.
  ".aurora",
  ".turbo",
  ".vercel",
  ".netlify",
]);
/** An entry that lists the names of looks for a tool. It draws nothing. */
const LIST = "/studio-looks";
/** What a build writes beside a package.json. */
const BUILT = new Set(["build", "dist", "coverage", "storybook-static"]);
/** Settings that name packages a build treats apart; none is an alias. */
const LISTS =
  /^(noExternal|external|include|exclude|dedupe|name|packageName|package)$/;

/** A comment, or a string, which may hold what looks like one. */
const COMMENT =
  /("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(?<![^\s({[,;=>])\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<![:\w])\/\/.*$/gm;
/**
 * A text without comments; what stands in a string stays. A `/*` inside a
 * regular expression or a path is none.
 * @param {string} text
 */
export const bare = (text) => text.replace(COMMENT, (_, s) => s ?? " ");
/** The same with every place where it was, for line numbers. @param {string} text */
export const blanked = (text) =>
  text.replace(COMMENT, (all, s) => s ?? all.replace(/[^\n]/g, " "));
/** @param {string} text */
const importsOf = (text) => [...text.matchAll(IMPORT)].map(([, id = ""]) => id);

const kebab = (/** @type {string} */ s) =>
  s.replace(/(?<=[a-z\d])(?=[A-Z])/g, "-").toLowerCase();
const isFile = (/** @type {string} */ f) =>
  existsSync(f) && statSync(f).isFile();
/** The file or folder a path means, its ending left out or not; "" for none. */
const meant = (/** @type {string} */ path) => {
  if (existsSync(path)) return path;
  const names = readable(() => readdirSync(dirname(path)), []);
  const name = names.find((n) => n.startsWith(`${basename(path)}.`));
  return name ? join(dirname(path), name) : "";
};
const outside = (/** @type {string} */ root, /** @type {string} */ path) =>
  relative(root, path).split(sep)[0] === "..";

/** The names a file of the package goes by: its folders and itself. */
const namesOf = (/** @type {string} */ file) =>
  file.split(sep).map((part) => kebab(part.replace(/\..*$/, "")));

/** The folder that holds all code of the app: its repository or workspace. */
function rootOf(/** @type {string} */ cwd) {
  let found = cwd;
  for (let dir = cwd; ; dir = dirname(dir)) {
    if (existsSync(join(dir, "pnpm-workspace.yaml"))) found = dir;
    if (existsSync(join(dir, ".git"))) return dir;
    if (dirname(dir) === dir) return found;
  }
}

/**
 * @typedef {object} Found
 * @property {string[]} roots the folders that were read
 * @property {string[]} files code
 * @property {string[]} styles
 * @property {string[]} configs tsconfig.json and its like
 * @property {string[]} manifests package.json files
 * @property {Set<string>} seen the folders that were read, and the library's
 */

/**
 * What the reader may not open, the app's build cannot read either.
 * @template T
 * @param {() => T} read
 * @param {T} none
 */
const readable = (read, none) => {
  try {
    return read();
  } catch {
    return none;
  }
};
export const textOf = (/** @type {string} */ file) =>
  readable(() => readFileSync(file, "utf8"), "");

/**
 * Whether a folder is another repository or worktree. A submodule is not: its
 * code is part of the one around it.
 * @param {string} dir
 */
const isOther = (dir) =>
  !/^gitdir:.*[\\/]modules[\\/]/.test(textOf(join(dir, ".git")));

/**
 * The files under a folder that say something about the app. Links are
 * followed.
 * @param {string} root
 * @param {Found} into
 */
function collect(root, into) {
  into.roots.push(root);
  const todo = [root];
  for (let dir = todo.pop(); dir; dir = todo.pop()) {
    const names = readable(() => readdirSync(dir), []);
    if (dir !== root && names.includes(".git") && isOther(dir)) continue;
    const real = realpathSync(dir);
    if (into.seen.has(real)) continue;
    into.seen.add(real);
    const manifest = names.includes("package.json");
    if (manifest) into.manifests.push(join(dir, "package.json"));
    for (const name of names) {
      const path = join(dir, name);
      const is = readable(() => statSync(path), null); // null: a link to nowhere
      if (is?.isDirectory()) {
        if (!NEVER.has(name) && !(manifest && BUILT.has(name))) todo.push(path);
      } else if (!is?.isFile()) continue;
      else if (CODE.test(name) || MARKDOWN.test(name)) into.files.push(path);
      else if (STYLE.test(name)) into.styles.push(path);
      else if (TSCONFIG.test(name)) into.configs.push(path);
    }
  }
}

/** A package.json; null for one that is none, such as a template. @param {string} file */
const readJson = (file) => readable(() => JSON.parse(textOf(file)), null);
/** @param {any} json */
const needs = (json) => [
  ...Object.keys({
    ...json?.dependencies,
    ...json?.devDependencies,
    ...json?.peerDependencies,
  }).map((name) => ({ name, sure: true })),
  ...Object.keys(json?.optionalDependencies ?? {}).map((name) => ({
    name,
    sure: false,
  })),
];

/**
 * All of the app's own code and styles, wherever they lie: its repository, and
 * the packages that are linked into it.
 * @param {string} pkg the installed package's folder
 * @param {string} cwd the app's
 * @returns {Found & { unsure: boolean, published: string[], linked: Set<string>, names: string[], markdown: boolean }}
 *   `unsure`: a package it needs is not where it should be. `published`: the
 *   installed ones. `linked`: all that are needed. `names`: the names the library goes by. `markdown`: a
 *   preprocessor makes pages of Markdown.
 */
export function codeOf(pkg, cwd) {
  const own = readJson(join(pkg, "package.json"))?.name;
  const names = new Set([NAME, ...(own ? [String(own)] : [])]);
  /** @type {Found} */
  const all = {
    roots: [],
    files: [],
    styles: [],
    configs: [],
    manifests: [],
    seen: new Set(existsSync(pkg) ? [realpathSync(pkg)] : []),
  };
  collect(rootOf(cwd), all);
  let unsure = false;
  let markdown = false;
  /** @type {string[]} */
  const published = [];
  const asked = new Set();
  // The list grows while linked packages are read.
  for (const manifest of all.manifests) {
    const json = readJson(manifest);
    // Without its own package.json nothing is known about the app.
    if (!json && dirname(manifest) === cwd) unsure = true;
    for (const { name, sure } of needs(json)) {
      if (DRAWS_MARKDOWN.test(name)) markdown = true;
      if (names.has(name)) continue;
      let dir = dirname(manifest);
      while (!existsSync(join(dir, "node_modules", name, "package.json"))) {
        if (dirname(dir) === dir) break;
        dir = dirname(dir);
      }
      const at = join(dir, "node_modules", name);
      if (!existsSync(join(at, "package.json"))) {
        // The app itself cannot run without it, so it lies somewhere else.
        if (sure && dirname(manifest) === cwd) unsure = true;
        continue;
      }
      // The library itself, installed under a name of the app's choice.
      if (own && readJson(join(at, "package.json"))?.name === own) {
        names.add(name);
        continue;
      }
      const home = realpathSync(at);
      if (asked.has(home)) continue;
      asked.add(home);
      if (home.split(sep).includes("node_modules")) published.push(home);
      else {
        collect(home, all);
        // It may be used as it was built, with no source beside it.
        for (const name of BUILT)
          if (existsSync(join(home, name))) collect(join(home, name), all);
      }
    }
  }
  return {
    ...all,
    unsure,
    published,
    linked: asked,
    names: [...names],
    markdown,
  };
}

/**
 * Whether a text names a package: in an import or a `url()`, in settings as a
 * word of its own, and a name with a scope anywhere.
 * @param {string} text
 * @param {string} name
 * @param {boolean} isSet
 */
function names(text, name, isSet) {
  if (!name || !text.includes(name)) return false;
  if (importsOf(text).some((id) => id === name || id.startsWith(`${name}/`)))
    return true;
  const before = isSet || name.startsWith("@") ? "[\"'`(]" : "\\burl\\(\\s*";
  const word = name.replace(/[^\w@/-]/g, "\\$&");
  return new RegExp(`${before}["'\`]?${word}(?=["'\`/)])`).test(text);
}

/**
 * Whether a file belongs to another app of the repository: one that stands
 * beside this one, and that nothing of this one leads to. Where it is not
 * certain, the file counts as this app's.
 * @param {ReturnType<typeof codeOf>} code
 * @param {string} cwd the app's folder
 * @returns {(file: string) => boolean}
 */
export function isForeign({ files, styles, configs, manifests, linked }, cwd) {
  const real = (/** @type {string} */ path) =>
    readable(() => realpathSync(path), path);
  const packages = [...linked];
  /** @type {Map<string, string>} the apps beside this one, and their names */
  const apps = new Map();
  for (const manifest of manifests) {
    const dir = dirname(manifest);
    const json = readJson(manifest);
    // A library made with SvelteKit has the same files, and an entry.
    const entry = json?.exports ?? json?.svelte ?? json?.main ?? json?.module;
    if (
      !entry &&
      outside(dir, cwd) &&
      !linked.has(real(dir)) &&
      ["src/app.html", "svelte.config.js", "svelte.config.ts", ".aurora"].some(
        (name) => existsSync(join(dir, name)),
      )
    )
      apps.set(dir, String(json?.name ?? ""));
  }
  /** The app a file lies in, unless it is in a package inside that is needed. */
  const homeOf = (/** @type {string} */ file) =>
    [...apps.keys()].find(
      (dir) =>
        !outside(dir, file) &&
        !packages.some(
          (p) => !outside(real(dir), p) && !outside(p, real(file)),
        ),
    );
  // What this app leads to is no other app. From its own files and the packages
  // it needs, every path is followed: a shared setting may hold the alias.
  const here = real(cwd);
  const roots = [here, ...packages.map(real)];
  const todo = [...files, ...styles, ...configs, ...manifests]
    .filter((file) => !MARKDOWN.test(file) && !ASIDE.test(file))
    .map((file) => ({ file, at: real(file) }));
  const read = new Set();
  for (let more = true; more && apps.size; ) {
    more = false;
    for (const { file, at } of todo) {
      if (read.has(file) || homeOf(file)) continue;
      if (roots.every((root) => outside(root, at))) continue;
      read.add(file);
      more = true;
      const text = textOf(file);
      /** @type {string[]} */
      const led = [];
      for (const [, path = ""] of text.matchAll(LED)) {
        const plain = path.replace(/[*{?].*$/, "");
        const to = meant(join(dirname(file), plain));
        if (!to) continue;
        // The folder around this app is no place of its own, but a pattern
        // from there on may mean any app.
        if (outside(real(to), here)) led.push(real(to));
        else if (plain !== path && real(to) !== here) apps.clear();
      }
      const isSet =
        CONFIG.test(basename(file)) || TSCONFIG.test(basename(file));
      const words = isSet ? text.split(/["'`/]/) : [];
      for (const [dir, name] of apps) {
        const home = real(dir);
        if (
          led.some((to) => !outside(home, to)) ||
          words.includes(basename(dir)) ||
          names(text, name, isSet)
        ) {
          apps.delete(dir);
          led.push(home);
        }
      }
      roots.push(...led);
    }
  }
  return (file) => homeOf(file) !== undefined;
}

/**
 * @param {string} pkg the installed package's folder
 * @param {{ cwd: string, src: string, code?: ReturnType<typeof codeOf> }} app
 *   its folder, the one of its pages from there, and its code when it was read
 *   already
 * @returns {((part: string) => boolean) & { unread?: boolean, files?: Set<string>, draws?: (part: string) => boolean }}
 *   whether the app may show a part, by its name in an upgrade note
 *   (`date-field`, `FilterChips`). `draws`: whether a component of it is among
 *   what the app shows, and not only a class or a text it lends to another.
 *   `files`: those of the package it reaches, where that is certain.
 *   `unread`: it may use the library in code that was not read,
 *   or under another name, so a search through the code proves nothing.
 */
export function reach(pkg, { cwd, src, code }) {
  const maybe = () => true;
  const unread = Object.assign(() => true, { unread: true });
  const dist = join(pkg, "dist");
  if (!existsSync(dist)) return unread;
  const json = readJson(join(pkg, "package.json")) ?? {};
  /** @type {Record<string, string | Record<string, string>>} */
  const exported = json.exports ?? {};

  const isPack = (/** @type {string} */ file) =>
    !outside(join(dist, "locales"), file);

  /** The file a path in the package means; null when nothing says so. */
  const resolve = (/** @type {string} */ rest) => {
    const path = `.${rest}`;
    let to = exported[path];
    let star = "";
    if (!to)
      for (const [key, value] of Object.entries(exported)) {
        const [head = "", tail] = key.split("*");
        if (tail === undefined || !path.startsWith(head)) continue;
        if (!path.endsWith(tail) || path.length < key.length) continue;
        to = value;
        star = path.slice(head.length, path.length - tail.length);
      }
    const file = typeof to === "string" ? to : (to?.svelte ?? to?.default);
    return join(pkg, file ? file.replaceAll("*", star) : rest);
  };

  const all = code ?? codeOf(pkg, cwd);
  const { names } = all;
  if (all.unsure) return unread;
  const uses = (/** @type {string} */ home) =>
    needs(readJson(join(home, "package.json"))).some((n) =>
      names.includes(n.name),
    );
  if (all.published.some(uses)) return unread;

  /** A place inside the app that holds no code of its own. */
  const plain = (/** @type {string} */ to) => {
    const [first = ""] = relative(cwd, to).split(sep);
    return BUILT.has(first) || to.split(sep).some((part) => NEVER.has(part));
  };
  /** @type {string[]} */
  const next = [];
  const any = `(?:${names.map((n) => n.replace(/[/.]/g, "\\$&")).join("|")})(?![\\w-])`;
  const named = new RegExp(
    `(["'\`]?)${any}([^"'\`\\s)\\]}>,;]*)(["'\`]?)`,
    "g",
  );
  // A name of the app's own for the library: `"$ui": "@aurora/svelte"`,
  // `ui: resolve(root, "node_modules", "@aurora/svelte/dist/ui")`.
  const alias = new RegExp(
    `(?<![\\w$#@~*/.-])([\\w$#@~*/.-]+)["'\`]?\\s*:\\s*(?:(?:[\\w$.]+\\(|new URL\\()+(?:[^:"'\`[\\]{}]|"[^"\\n]*"\\s*,|'[^'\\n]*'\\s*,)*|[^:"'\`[\\]{}]*)["'\`][^"'\`\\n]*${any}`,
    "g",
  );
  // Or put into a variable first, whatever becomes of it.
  const variable = new RegExp(
    `\\b(?:const|let|var)\\s+[\\w$]+\\s*=\\s*["'\`][^"'\`\\n]*${any}`,
  );
  const isOwn = (/** @type {string} */ key) =>
    !LISTS.test(key) &&
    !names.some((n) => key === n || key.startsWith(`${n}/`));
  const renames = (/** @type {string} */ text, form = alias) =>
    [...text.matchAll(form)].some(([, key = ""]) => isOwn(key));
  const mapped = new RegExp(`"([^"]+)"\\s*:\\s*\\[[^\\]]*"[^"]*${any}`, "g");
  if (
    all.manifests.some((f) => {
      const { imports } = readJson(f) ?? {};
      return imports && new RegExp(any).test(JSON.stringify(imports));
    }) ||
    all.configs.some((f) => {
      const paths = /"paths"\s*:\s*\{[^}]*\}/.exec(bare(textOf(f)));
      return paths && renames(paths[0], mapped);
    })
  )
    return unread;
  /** Something is named that says nothing about single parts. */
  let wide = false;
  for (const file of all.files) {
    if (ASIDE.test(file) || (MARKDOWN.test(file) && !all.markdown)) continue;
    const text = textOf(file);
    // Beside the pages, a script for Node draws nothing. It may still list
    // the package, or build paths into it: only what it names in full counts.
    const config = CONFIG.test(basename(file));
    const script =
      outside(join(cwd, src), file) && (config || /^#!|["']node:\w/.test(text));
    if (config && (renames(bare(text)) || variable.test(bare(text))))
      return unread;
    // Code that was not read: outside, in another repository, or as built.
    const from = new Set([file, realpathSync(file)].map(dirname));
    for (const [, path = ""] of text.matchAll(PATH))
      for (const dir of from) {
        const to = meant(join(dir, path.replace(/[*{?].*$/, "")));
        if (!to || all.seen.has(realpathSync(isFile(to) ? dirname(to) : to)))
          continue;
        const inside = all.roots.some((r) => !outside(r, to));
        if (!inside || !(script || plain(to))) return unread;
      }
    for (const [, open, rest = "", close] of text.matchAll(named)) {
      // `"@aurora/svelte/button"`; anything else is a sentence or a path.
      const whole = open !== "" && open === close && open !== "`";
      if (/[$*{]/.test(rest) || /^\/?$/.test(rest)) {
        // The whole of it, or a part that is only known when it runs.
        if (!script && (rest.length > 1 || whole)) wide = true;
        continue;
      }
      if (rest === LIST) continue;
      const to = resolve(rest.replace(/[?#].*$/, ""));
      const inDist = !outside(dist, to);
      if (isFile(to)) {
        if (inDist) next.push(to);
      } else if (!script && (whole || (inDist && existsSync(to)))) wide = true;
    }
  }
  if (wide) return maybe;
  // Nothing found at all: this may be the wrong folder.
  if (!next.some((f) => /\.(js|mjs|svelte)$/.test(f))) return unread;

  /** @type {Set<string>} */
  const seen = new Set();
  for (let file = next.pop(); file; file = next.pop()) {
    if (seen.has(file)) continue;
    seen.add(file);
    // A message pack loads the texts of every part, and shows none of them.
    if (!/\.(js|mjs|svelte)$/.test(file) || isPack(file)) continue;
    const text = readFileSync(file, "utf8");
    /** @type {Set<string> | null} */
    let sure = null;
    for (const id of new Set(importsOf(text))) {
      const name = names.find((n) => id === n || id.startsWith(`${n}/`));
      if (!name && !id.startsWith(".")) continue;
      const to = name
        ? resolve(id.slice(name.length))
        : join(dirname(file), id);
      if (isFile(to)) next.push(to);
      // An example in a comment may name what is not there.
      else if ((sure ??= new Set(importsOf(bare(text)))).has(id)) return maybe;
    }
  }

  const known = new Set(
    readdirSync(dist, { recursive: true, encoding: "utf8" }).flatMap(namesOf),
  );
  const shown = new Set(
    [...seen]
      .filter((file) => !isPack(file))
      .flatMap((file) => namesOf(relative(dist, file))),
  );
  const components = (/** @type {Iterable<string>} */ files) =>
    new Set([...files].filter((f) => f.endsWith(".svelte")).flatMap(namesOf));
  const has = components(
    readdirSync(dist, { recursive: true, encoding: "utf8" }),
  );
  const drawn = components([...seen].map((file) => relative(dist, file)));
  const shows = (/** @type {string} */ part) =>
    ANYWHERE.includes(part) ||
    !known.has(kebab(part)) ||
    shown.has(kebab(part));
  return Object.assign(shows, {
    files: seen,
    draws: (/** @type {string} */ part) =>
      shows(part) && (!has.has(kebab(part)) || drawn.has(kebab(part))),
  });
}
