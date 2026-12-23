/**
 * Which parts of the installed library an app can show: those it imports, and
 * everything these import in turn. A change of any other part asks nothing of
 * the app. Read from the package's built files; where that is not possible,
 * the answer is "may be", never "no".
 */
import {
  existsSync,
  readFileSync,
  readdirSync,
  realpathSync,
  statSync,
} from "node:fs";
import { isBuiltin } from "node:module";
import { dirname, join, relative, resolve as absolute, sep } from "node:path";
import { ANYWHERE } from "./compare.mjs";

const NAME = "@aurora/svelte";
/** Every module a text names: static, side-effect and dynamic imports. */
const IMPORT = /\b(?:from|import)\s*\(?\s*["'`]([^"'`\s]+)["'`]/g;
const GLOB =
  /\bimport\.meta\.glob\w*\s*(?:<[^(]*>)?\(\s*["'`]([^"'`\s]+)["'`]/g;
/** What SvelteKit and the bundler bring themselves. */
const GIVEN = /^((\$app|\$env|\$service-worker)(\/|$)|virtual:|https?:)/;

/** Files that draw no page of the app. */
const ASIDE = /\.(test|spec|stories)\./;
/** Imports that hold data. */
const DATA = /\.(json|sql|txt|csv)(\?|$)/;

/**
 * A text without comments; what stands in a string stays. A `/*` inside a
 * regular expression or a path is none.
 * @param {string} text
 */
const bare = (text) =>
  text.replace(
    /("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(?<![^\s({[,;=>])\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<![:\w])\/\/.*$/gm,
    (_, string) => string ?? " ",
  );
/** @param {string} text */
const importsOf = (text) =>
  [IMPORT, GLOB].flatMap((form) =>
    [...bare(text).matchAll(form)].map(([, id = ""]) => id),
  );
/** How often the lines of a text that are no comment name the package. */
const mentions = (/** @type {string} */ text) =>
  text
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\/?\*|<!--)/.test(line))
    .map((line) => line.replace(/(?<=\s)\/\/.*$/, ""))
    .join("\n")
    .split(NAME).length - 1;

const kebab = (/** @type {string} */ s) =>
  s.replace(/(?<=[a-z\d])(?=[A-Z])/g, "-").toLowerCase();
const isFile = (/** @type {string} */ f) =>
  existsSync(f) && statSync(f).isFile();

/**
 * The names a file of the package goes by: its folders and itself. A message
 * pack has a file per part, and an app loads all of them: no part is shown by it.
 */
const namesOf = (/** @type {string} */ file) => {
  const parts = file.split(sep);
  return parts[0] === "locales"
    ? []
    : parts.map((part) => kebab(part.replace(/\..*$/, "")));
};

/**
 * Whether the app has code of its own outside the files that were read which
 * may draw Aurora: a package in its workspace, an alias, a folder beside.
 * @param {string} cwd
 * @param {string} src
 * @param {{ file: string, text: string }[]} sources
 */
function elsewhere(cwd, src, sources) {
  const read = (/** @type {string} */ file) =>
    isFile(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  const needs = (/** @type {any} */ json) =>
    Object.keys({
      ...json?.dependencies,
      ...json?.devDependencies,
      ...json?.peerDependencies,
      ...json?.optionalDependencies,
    });
  const app = needs(read(join(cwd, "package.json")));
  /** @type {Set<string>} */
  const seen = new Set();
  /** @param {string} from @param {string} name @returns {boolean} */
  const draws = (from, name) => {
    let dir = from;
    while (!existsSync(join(dir, "node_modules", name, "package.json"))) {
      if (dirname(dir) === dir) return true;
      dir = dirname(dir);
    }
    const home = realpathSync(join(dir, "node_modules", name));
    if (seen.has(home)) return false;
    seen.add(home);
    const json = read(join(home, "package.json"));
    const wants = Object.keys({
      ...json.dependencies,
      ...json.peerDependencies,
    });
    if (wants.includes(NAME)) return true;
    // A published package names what it needs; a linked one is app code too.
    return (
      !home.split(sep).includes("node_modules") &&
      needs(json).some((n) => n === NAME || draws(home, n))
    );
  };
  const root = absolute(cwd, src);
  return sources.some(({ file, text }) =>
    importsOf(text).some((id) => {
      if (DATA.test(id)) return false;
      // Markdown draws components only through this preprocessor.
      if (/\.md(\?|$)/.test(id)) return app.includes("mdsvex");
      if (id.startsWith("."))
        return relative(root, join(cwd, dirname(file), id)).startsWith("..");
      if (id === NAME || id.startsWith(`${NAME}/`)) return false;
      if (GIVEN.test(id) || isBuiltin(id)) return false;
      if (/^\$lib(\/|$)/.test(id))
        return relative(root, join(cwd, "src/lib")).startsWith("..");
      if (id.startsWith("/")) return !join(cwd, id).startsWith(root);
      const name = id
        .split("/")
        .slice(0, id.startsWith("@") ? 2 : 1)
        .join("/");
      return !app.includes(name) || draws(cwd, name);
    }),
  );
}

/**
 * @param {string} pkg the installed package's folder
 * @param {{ cwd: string, src: string, sources: { file: string, text: string }[] }} app
 *   its own source files, by their path from `cwd`
 * @returns {(part: string) => boolean} whether the app may show a part, by its
 *   name in an upgrade note (`date-field`, `FilterChips`)
 */
export function reach(pkg, { cwd, src, sources: files }) {
  const sources = files.filter((s) => !ASIDE.test(s.file));
  const maybe = () => true;
  const dist = join(pkg, "dist");
  if (!existsSync(dist)) return maybe;
  /** @type {Record<string, string | Record<string, string>>} */
  const exported =
    JSON.parse(readFileSync(join(pkg, "package.json"), "utf8")).exports ?? {};

  /** The file an import from the package means; null when nothing says so. */
  const resolve = (/** @type {string} */ id) => {
    const path = `.${id.slice(NAME.length)}`;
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
    return file ? join(pkg, file.replaceAll("*", star)) : null;
  };
  const own = (/** @type {string} */ id) =>
    id === NAME || id.startsWith(`${NAME}/`);

  /** @type {string[]} */
  const next = [];
  for (const { text } of sources) {
    const ids = importsOf(text).filter(own);
    // Named in another way, such as a glob: nobody can tell what it loads.
    // Counted in the text as it stands, in case a comment was taken too wide.
    if (mentions(text) > ids.length) return maybe;
    for (const id of ids) {
      const file = resolve(id);
      if (!file || relative(dist, file).startsWith("..")) return maybe;
      next.push(file);
    }
  }
  if (!next.length || elsewhere(cwd, src, sources)) return maybe;
  /** @type {Set<string>} */
  const seen = new Set();
  for (let file = next.pop(); file; file = next.pop()) {
    if (seen.has(file) || !isFile(file)) continue;
    seen.add(file);
    if (!/\.(js|mjs|svelte)$/.test(file)) continue;
    for (const id of importsOf(readFileSync(file, "utf8"))) {
      const to = own(id)
        ? resolve(id)
        : id.startsWith(".")
          ? join(dirname(file), id)
          : null;
      if (to) next.push(to);
    }
  }

  const known = new Set(
    readdirSync(dist, { recursive: true, encoding: "utf8" }).flatMap(namesOf),
  );
  const shown = new Set(
    [...seen].flatMap((file) => namesOf(relative(dist, file))),
  );
  return (part) =>
    ANYWHERE.includes(part) ||
    !known.has(kebab(part)) ||
    shown.has(kebab(part));
}
