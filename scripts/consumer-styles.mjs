/**
 * The styles half of the consumer smoke (scripts/consumer-smoke.mjs): does a
 * component arrive in an app's build together with its stylesheet?
 *
 * The packages mark their modules free of side effects, so a bundler leaves a
 * module out when an app uses nothing of its own, and with it the stylesheet
 * that module imported. The component it handed on then arrives bare. The dev
 * server loads every module and never shows it, and neither does a build that
 * happens to bring the same sheet another way.
 *
 * So every entry at risk is built by itself, from the installed package, the
 * way an app builds it. At risk is an entry whose modules reach a stylesheet
 * imported by a plain module; a sheet a component imports itself cannot get
 * lost. A sheet missing from the output counts only where the build kept
 * something that needs it, so a part the app never uses may go with its sheet.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

/**
 * What one module of a package imports from its own package, as absolute paths.
 * @typedef {object} Module
 * @property {Set<string>} sheets stylesheets imported for their effect
 * @property {Set<string>} effects modules imported for their effect
 * @property {Set<string>} uses modules a value is imported or handed on from
 * @property {Set<string>} lazy modules imported on demand
 */

const COMPONENT = /\.svelte$/;

/**
 * The relative imports of a module's source. In a component only its scripts
 * are read; an import of types alone is none.
 * @param {string} source
 * @param {string} file its absolute path
 * @returns {Module}
 */
export function readModule(source, file) {
  const script = COMPONENT.test(file)
    ? [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
        .map((m) => m[1])
        .join("\n")
    : source;
  const code = script
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
  /** @type {Module} */
  const out = {
    sheets: new Set(),
    effects: new Set(),
    uses: new Set(),
    lazy: new Set(),
  };
  const at = (/** @type {string} */ spec) =>
    spec.startsWith("./") || spec.startsWith("../")
      ? resolve(dirname(file), spec.replace(/\?.*$/, ""))
      : null;
  for (const m of code.matchAll(/(?:^|[;\n])\s*import\s*["']([^"']+)["']/g)) {
    const path = at(/** @type {string} */ (m[1]));
    if (path) (path.endsWith(".css") ? out.sheets : out.effects).add(path);
  }
  for (const m of code.matchAll(
    /(?:^|[;\n}])\s*(?:import|export)\s+([\w*${}\s,]*?)\s*from\s*["']([^"']+)["']/g,
  )) {
    const names = /** @type {string} */ (m[1]).trim();
    if (/^type\b(?!\s*,)/.test(names)) continue;
    const listed = /^\{([\s\S]*)\}$/.exec(names)?.[1];
    if (
      listed !== undefined &&
      listed
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean)
        .every((name) => /^type\s/.test(name))
    )
      continue;
    const path = at(/** @type {string} */ (m[2]));
    if (path) out.uses.add(path);
  }
  for (const m of code.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g)) {
    const path = at(/** @type {string} */ (m[1]));
    if (path) out.lazy.add(path);
  }
  return out;
}

/**
 * Every module an entry reaches inside its package.
 * @param {string} entry
 * @param {(file: string) => string | null} read a file's source, null when
 *   there is none
 * @returns {Map<string, Module>}
 */
export function moduleGraph(entry, read) {
  /** @type {Map<string, Module>} */
  const graph = new Map();
  const todo = [entry];
  while (todo.length) {
    const file = /** @type {string} */ (todo.pop());
    if (graph.has(file) || !/\.(?:m?js|svelte)$/.test(file)) continue;
    const source = read(file);
    if (source === null) continue;
    const module = readModule(source, file);
    graph.set(file, module);
    todo.push(...module.effects, ...module.uses, ...module.lazy);
  }
  return graph;
}

/**
 * The sheets a module brings along: its own, and those of the modules it
 * imports for their effect.
 * @param {Map<string, Module>} graph
 * @param {string} file
 * @param {Set<string>} [seen]
 * @returns {Set<string>}
 */
function broughtBy(graph, file, seen = new Set()) {
  if (seen.has(file)) return new Set();
  seen.add(file);
  const module = graph.get(file);
  if (!module) return new Set();
  const sheets = new Set(module.sheets);
  for (const effect of module.effects)
    for (const sheet of broughtBy(graph, effect, seen)) sheets.add(sheet);
  return sheets;
}

/**
 * Whether a build of this entry could lose a sheet at all: a plain module
 * imports one.
 * @param {Map<string, Module>} graph
 */
export function atRisk(graph) {
  return [...graph].some(
    ([file, module]) => module.sheets.size > 0 && !COMPONENT.test(file),
  );
}

/**
 * The sheets missing from a build that kept something they belong to: the
 * module that brings the sheet, a component that module hands on, or a module
 * that uses a value of it (a class name, which a bundler may inline).
 * @param {Map<string, Module>} graph
 * @param {Set<string>} kept the modules with code in the output
 * @param {Set<string>} present the sheets in the output
 * @returns {{ sheet: string, from: string, needs: string }[]}
 */
export function lostSheets(graph, kept, present) {
  /** @type {{ sheet: string, from: string, needs: string }[]} */
  const lost = [];
  for (const [file, module] of graph) {
    const missing = [...broughtBy(graph, file)].filter((s) => !present.has(s));
    if (!missing.length) continue;
    const needs = kept.has(file)
      ? file
      : ([...module.uses].find((u) => COMPONENT.test(u) && kept.has(u)) ??
        [...graph].find(
          ([user, m]) => kept.has(user) && m.uses.has(file),
        )?.[0]);
    if (needs)
      for (const sheet of missing) lost.push({ sheet, from: file, needs });
  }
  return lost;
}

/**
 * Builds one app per entry at risk and reports what arrives without its sheet.
 * @param {{ app: string, dir: string, entries: Map<string, string> }} pkg the
 *   project it is installed in, the installed package, and each specifier
 *   with the file it resolves to
 * @returns {Promise<{ problems: string[], built: number }>}
 */
export async function checkStyles({ app, dir, entries }) {
  const read = (/** @type {string} */ file) =>
    existsSync(file) ? readFileSync(file, "utf8") : null;
  const name = (/** @type {string} */ file) =>
    relative(dir, file).split(sep).join("/");
  const risky = [...entries]
    .filter(([, file]) => /\.m?js$/.test(file))
    .map(([spec, file]) => ({ spec, graph: moduleGraph(file, read) }))
    .filter(({ graph }) => atRisk(graph));
  if (!risky.length) return { problems: [], built: 0 };

  const { build } = await import("vite");
  const { svelte } = await import("@sveltejs/vite-plugin-svelte");
  /** @type {string[]} */
  const problems = [];
  const input = join(app, "styles-entry.js");
  for (const { spec, graph } of risky) {
    // The namespace as a value: the app uses every export of the entry.
    writeFileSync(
      input,
      `import * as entry from ${JSON.stringify(spec)};\nglobalThis.entry = entry;\n`,
    );
    const result = await build({
      root: app,
      configFile: false,
      logLevel: "error",
      plugins: [
        svelte({ configFile: false }),
        {
          // A rule that names its file, so the output says which sheets it holds.
          name: "aurora-mark-sheets",
          enforce: "pre",
          transform(code, id) {
            const file = /** @type {string} */ (id.split("?")[0]);
            if (!file.endsWith(".css") || !file.startsWith(dir + sep))
              return null;
            return {
              code: `${code}\n[data-sheet="${name(file)}"] { --sheet: 1; }\n`,
              map: null,
            };
          },
        },
      ],
      build: {
        write: false,
        minify: false,
        cssMinify: false,
        rollupOptions: { input, external: [/^\$(?:app|env)\//] },
      },
    });
    const output = (Array.isArray(result) ? result : [result]).flatMap((r) =>
      "output" in r ? r.output : [],
    );
    /** @type {Set<string>} */
    const kept = new Set();
    let css = "";
    for (const file of output) {
      if (file.type === "asset") {
        if (file.fileName.endsWith(".css")) css += String(file.source);
        continue;
      }
      for (const [id, module] of Object.entries(file.modules))
        if (module.renderedLength > 0)
          kept.add(/** @type {string} */ (id.split("?")[0]));
    }
    const present = new Set(
      [...css.matchAll(/\[data-sheet=["']?([^"'\]]+)["']?\]/g)].map((m) =>
        join(dir, /** @type {string} */ (m[1])),
      ),
    );
    for (const { sheet, from, needs } of lostSheets(graph, kept, present))
      problems.push(
        `${spec}: a build of it has ${name(needs)} but not ${name(sheet)}, which ${name(from)} imports; import it in the component`,
      );
  }
  rmSync(input, { force: true });
  return { problems, built: risky.length };
}
