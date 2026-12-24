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
 * published one, and a name the code puts together from pieces.
 */
import {
  existsSync,
  readFileSync,
  readdirSync,
  realpathSync,
  statSync,
} from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { ANYWHERE } from "./compare.mjs";

const NAME = "@aurora/svelte";
/** Every module a text names: static, side-effect and dynamic imports. */
const IMPORT = /\b(?:from|import)\s{0,9}\(?\s{0,9}["'`]([^"'`\n]+)["'`]/g;
/** A path that starts by going up, and does not end there. */
const UP = /["'`]((?:\.\.\/)+[^./"'`\n][^"'`\n]*)["'`]/g;
/** Code that can draw a part. Markdown can only through a preprocessor. */
const CODE = /\.(svelte|svx|[cm]?[jt]sx?|html)$/;
const MARKDOWN = /\.mdx?$/;
/** Files that show nothing to the people who use the app. */
const ASIDE = /\.(test|spec|stories)\./;
/** Folders with no code of the app in them, wherever they are. */
const NEVER = new Set([
  "node_modules",
  ".git",
  ".svelte-kit",
  ".claude",
  ".turbo",
  ".vercel",
  ".netlify",
]);
/** An entry that lists the names of looks for a tool. It draws nothing. */
const LIST = "/studio-looks";
/** What a build writes beside a package.json. */
const BUILT = new Set(["build", "dist", "coverage", "storybook-static"]);

/**
 * A text without comments; what stands in a string stays. A `/*` inside a
 * regular expression or a path is none.
 * @param {string} text
 */
export const bare = (text) =>
  text.replace(
    /("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(?<![^\s({[,;=>])\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<![:\w])\/\/.*$/gm,
    (_, string) => string ?? " ",
  );
/** @param {string} text */
const importsOf = (text) => [...text.matchAll(IMPORT)].map(([, id = ""]) => id);

const kebab = (/** @type {string} */ s) =>
  s.replace(/(?<=[a-z\d])(?=[A-Z])/g, "-").toLowerCase();
const isFile = (/** @type {string} */ f) =>
  existsSync(f) && statSync(f).isFile();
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
 * @typedef {{ roots: string[], files: string[], manifests: string[], seen: Set<string> }} Found
 *   `seen`: the folders that need no reading (again)
 */

/**
 * The code files under a folder and its package.json files. Links are
 * followed; another repository or worktree inside is not the app's.
 * @param {string} root
 * @param {Found} into
 */
function collect(root, into) {
  into.roots.push(root);
  const todo = [root];
  for (let dir = todo.pop(); dir; dir = todo.pop()) {
    const real = realpathSync(dir);
    if (into.seen.has(real)) continue;
    into.seen.add(real);
    const names = readdirSync(dir);
    if (dir !== root && names.includes(".git")) continue;
    const manifest = names.includes("package.json");
    if (manifest) into.manifests.push(join(dir, "package.json"));
    for (const name of names) {
      const path = join(dir, name);
      // A link to nowhere shows nothing.
      if (!existsSync(path)) continue;
      if (statSync(path).isDirectory()) {
        if (!NEVER.has(name) && !(manifest && BUILT.has(name))) todo.push(path);
      } else if (CODE.test(name) || MARKDOWN.test(name)) into.files.push(path);
    }
  }
}

/** @param {string} file */
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
/** @param {any} json */
const needs = (json) => [
  ...Object.keys({
    ...json.dependencies,
    ...json.devDependencies,
    ...json.peerDependencies,
  }).map((name) => ({ name, sure: true })),
  ...Object.keys(json.optionalDependencies ?? {}).map((name) => ({
    name,
    sure: false,
  })),
];

/**
 * @param {string} pkg the installed package's folder
 * @param {{ cwd: string, src: string }} app its folder, and the one of its
 *   pages from there
 * @returns {(part: string) => boolean} whether the app may show a part, by its
 *   name in an upgrade note (`date-field`, `FilterChips`)
 */
export function reach(pkg, { cwd, src }) {
  const maybe = () => true;
  const dist = join(pkg, "dist");
  if (!existsSync(dist)) return maybe;
  const json = readJson(join(pkg, "package.json"));
  /** @type {Record<string, string | Record<string, string>>} */
  const exported = json.exports ?? {};
  const names = [...new Set([NAME, String(json.name ?? NAME)])];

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

  // The app's own code, wherever it lies, linked packages included.
  const root = rootOf(cwd);
  /** @type {Found} */
  const all = {
    roots: [],
    files: [],
    manifests: [],
    seen: new Set([realpathSync(pkg)]),
  };
  collect(root, all);
  const asked = new Set();
  let markdown = false;
  for (const manifest of all.manifests) // grows while linked packages are read
    for (const { name, sure } of needs(readJson(manifest))) {
      if (name === "mdsvex") markdown = true;
      if (names.includes(name)) continue;
      let dir = dirname(manifest);
      while (!existsSync(join(dir, "node_modules", name, "package.json"))) {
        if (dirname(dir) === dir) break;
        dir = dirname(dir);
      }
      const at = join(dir, "node_modules", name);
      if (!existsSync(join(at, "package.json"))) {
        // The app itself cannot run without it, so it lies somewhere else.
        if (sure && dirname(manifest) === cwd) return maybe;
        continue;
      }
      const home = realpathSync(at);
      if (asked.has(home)) continue;
      asked.add(home);
      if (!home.split(sep).includes("node_modules")) collect(home, all);
      else if (
        needs(readJson(join(home, "package.json"))).some((n) =>
          names.includes(n.name),
        )
      )
        return maybe;
    }

  /** @type {string[]} */
  const next = [];
  const named = new RegExp(
    `(["'\`]?)(?:${names.map((n) => n.replace(/[/.]/g, "\\$&")).join("|")})(?![\\w-])([^"'\`\\s)\\]}>,;]*)(["'\`]?)`,
    "g",
  );
  for (const file of all.files) {
    const path = relative(root, file).split(sep).join("/");
    if (ASIDE.test(path) || (MARKDOWN.test(path) && !markdown)) continue;
    const text = readFileSync(file, "utf8");
    // Code outside of everything that was read.
    for (const [, up = ""] of text.matchAll(UP)) {
      const to = join(dirname(file), up.replace(/[*{?].*$/, ""));
      if (all.roots.every((r) => outside(r, to)) && existsSync(to))
        return maybe;
    }
    // Beside the pages, a script for Node draws nothing. It may still list
    // the package, or build paths into it: only what it names in full counts.
    const script =
      outside(join(cwd, src), file) &&
      (/^#!|["']node:\w/.test(text) || /\.config\.[cm]?[jt]s$/.test(path));
    for (const [, open, rest = "", close] of text.matchAll(named)) {
      // `"@aurora/svelte/button"`; anything else is a sentence or a path.
      const whole = open !== "" && open === close && open !== "`";
      if (/[$*{]/.test(rest) || /^\/?$/.test(rest)) {
        // The whole of it, or a part that is only known when it runs.
        if (!script && (rest.length > 1 || whole)) return maybe;
        continue;
      }
      if (rest === LIST) continue;
      const to = resolve(rest.replace(/[?#].*$/, ""));
      const inDist = !outside(dist, to);
      if (isFile(to)) {
        if (inDist) next.push(to);
      } else if (!script && (whole || (inDist && existsSync(to)))) return maybe;
    }
  }
  // Nothing found at all: this may be the wrong folder.
  if (!next.some((f) => /\.(js|mjs|svelte)$/.test(f))) return maybe;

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
  return (part) =>
    ANYWHERE.includes(part) ||
    !known.has(kebab(part)) ||
    shown.has(kebab(part));
}
