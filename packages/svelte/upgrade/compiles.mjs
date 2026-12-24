/**
 * Whether the app's own Svelte can build the parts of Aurora the app uses.
 * The package ships components as source, so what builds them is the compiler
 * and the printer in the app's lock file. One of the two that moved, or one
 * that is too old for this release, stops the app's build with an error in a
 * file nobody of the app wrote; here it has the component's name.
 */
import { readFileSync, readdirSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";

/**
 * @typedef {{
 *   version: string,
 *   printer: string,
 *   compile: (code: string, options: object) => { js: { code: string } },
 *   compileModule: (code: string, options: object) => { js: { code: string } },
 *   read: (js: string) => unknown,
 * }} Tools the compiler of the app, and a reader that throws where a text is no JavaScript
 */

/**
 * The tools of an app, or why they do not load. The compiler is
 * loaded as a bundler loads it: `require` would get a bundle that has a printer
 * of its own inside, and not the one from the app's lock file.
 * @param {string} cwd
 * @returns {Promise<Tools | { missing: string }>}
 */
export async function toolsOf(cwd) {
  const load = (/** @type {string} */ file) => import(pathToFileURL(file).href);
  const json = (/** @type {string} */ file) =>
    JSON.parse(readFileSync(file, "utf8"));
  try {
    const manifest = realpathSync(
      createRequire(join(cwd, "package.json")).resolve("svelte/package.json"),
    );
    const { version, exports } = json(manifest);
    const svelte = await load(
      join(dirname(manifest), exports["./compiler"].default),
    );
    // Svelte's own dependencies, which an app may not see itself.
    const its = createRequire(manifest);
    const { parse } = await load(its.resolve("acorn"));
    const [printer = ""] =
      /^.*[\\/]esrap(?=[\\/])/.exec(its.resolve("esrap")) ?? [];
    return {
      version,
      printer: json(join(printer, "package.json")).version,
      compile: svelte.compile,
      compileModule: svelte.compileModule,
      read: (js) => parse(js, { ecmaVersion: "latest", sourceType: "module" }),
    };
  } catch (e) {
    const [missing = ""] = /** @type {Error} */ (e).message.split("\n");
    return { missing };
  }
}

/**
 * The files the app's Svelte cannot build, each with the first reason.
 * @param {string} pkg the installed package's folder
 * @param {Tools} tools
 * @param {Iterable<string>} [used] the files of the package the app reaches; all without it
 * @returns {{ file: string, why: string }[]}
 */
export function unbuildable(pkg, tools, used) {
  const dist = join(pkg, "dist");
  const files = used
    ? [...used]
    : readdirSync(dist, { recursive: true, encoding: "utf8" }).map((f) =>
        join(dist, f),
      );
  return files
    .filter((f) => /\.svelte(\.js)?$/.test(f))
    .sort()
    .flatMap((filename) => {
      const code = readFileSync(filename, "utf8");
      const build = filename.endsWith(".js")
        ? tools.compileModule
        : tools.compile;
      for (const generate of ["client", "server"])
        try {
          tools.read(build(code, { filename, generate }).js.code);
        } catch (e) {
          const [why = ""] = /** @type {Error} */ (e).message.split("\n");
          const file = relative(dist, filename).split(sep).join("/");
          return [{ file, why }];
        }
      return [];
    });
}
