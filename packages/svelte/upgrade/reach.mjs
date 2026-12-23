/**
 * Which parts of the installed library an app can show: those it imports, and
 * everything these import in turn. A change of any other part asks nothing of
 * the app. Read from the package's built files; where that is not possible,
 * the answer is "may be", never "no".
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

const NAME = "@aurora/svelte";
/** Every module a text names: static, side-effect and dynamic imports. */
const IMPORT = /\b(?:from|import)\s*\(?\s*["'`]([^"'`]+)["'`]/g;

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
 * @param {string} pkg the installed package's folder
 * @param {string[]} texts the app's own source files
 * @returns {(part: string) => boolean} whether the app may show a part, by its
 *   name in an upgrade note (`date-field`, `FilterChips`)
 */
export function reach(pkg, texts) {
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
  for (const text of texts)
    for (const [, id = ""] of text.matchAll(IMPORT))
      if (own(id)) {
        const file = resolve(id);
        if (!file || relative(dist, file).startsWith("..")) return maybe;
        next.push(file);
      }
  /** @type {Set<string>} */
  const seen = new Set();
  for (let file = next.pop(); file; file = next.pop()) {
    if (seen.has(file) || !isFile(file)) continue;
    seen.add(file);
    if (!/\.(js|mjs|svelte)$/.test(file)) continue;
    for (const [, id = ""] of readFileSync(file, "utf8").matchAll(IMPORT)) {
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
  return (part) => !known.has(kebab(part)) || shown.has(kebab(part));
}
