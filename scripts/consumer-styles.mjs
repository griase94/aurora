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
 *
 * An entry is built twice: once for an app that imports its components by
 * name, once for one that imports the rest. Together they would hide the
 * fault, because one constant of the entry's own keeps the entry, and so does
 * using the whole entry as an object. Where a second module brings the same
 * sheet, one component could cover for another, so there every component gets
 * an app of its own.
 *
 * Svelte's compiler is this repository's and its runtime the newest the
 * package's peer range allows, as in an app that updates one before the other.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { parseAst } from "vite";

/**
 * Where an export comes from: a module, or another package by its specifier,
 * and the name it has there. `default` is a component's own, `*` the module
 * as one object.
 * @typedef {{ file: string, name: string }} Source
 */

/**
 * What one module of a package imports from its own package, as absolute
 * paths, and what it exports.
 * @typedef {object} Module
 * @property {Set<string>} sheets stylesheets imported for their effect
 * @property {Set<string>} effects modules imported for their effect
 * @property {Set<string>} uses modules a value is imported or handed on from
 * @property {Map<string, Set<string>>} takes the names a value is imported by,
 *   per module; `*` for the module as one object
 * @property {Map<string, string>} constants each exported constant that is one
 *   plain text, such as a class name, which a bundler may write into its users
 * @property {Set<string>} lazy modules imported on demand
 * @property {Map<string, Source | null>} names each export by its name; null
 *   where it is declared here
 * @property {string[]} all modules handed on with `export *`
 */

const COMPONENT = /\.svelte$/;

/**
 * The code of a component's scripts. A comment is skipped whole, an example
 * in it included, and a quoted attribute may hold a `>` (`generics`).
 * @param {string} source
 */
function scriptsOf(source) {
  return [
    ...source.matchAll(
      /<!--[\s\S]*?-->|<script\b(?:[^>"']|"[^"]*"|'[^']*')*>([\s\S]*?)<\/script>/g,
    ),
  ]
    .map((m) => m[1] ?? "")
    .join("\n");
}

/** @typedef {{ type: string, [key: string]: any }} Node a node of the syntax tree */

/** The name of an import or export, which may be written as a string. */
const nameOf = (/** @type {Node} */ node) =>
  /** @type {string} */ (node["name"] ?? node["value"]);

/**
 * The imports and exports of a module's source. In a component only its
 * scripts are read; an import of types alone is none.
 * @param {string} source
 * @param {string} file its absolute path
 * @returns {Module}
 */
export function readModule(source, file) {
  const code = COMPONENT.test(file) ? scriptsOf(source) : source;
  const program = /** @type {Node} */ (
    /** @type {unknown} */ (parseAst(code, { lang: "ts" }, file))
  );
  /** @type {Module} */
  const out = {
    sheets: new Set(),
    effects: new Set(),
    uses: new Set(),
    takes: new Map(),
    constants: new Map(),
    lazy: new Set(),
    names: new Map(),
    all: [],
  };
  const at = (/** @type {Node | null | undefined} */ from) => {
    const spec = from?.["value"];
    return typeof spec === "string" && /^\.\.?\//.test(spec)
      ? resolve(dirname(file), spec.replace(/\?.*$/, ""))
      : null;
  };
  /** @type {Map<string, Source>} what an imported name stands for */
  const locals = new Map();

  // Imports first: one may stand below the export that hands it on.
  const isImport = (/** @type {Node} */ n) => n.type === "ImportDeclaration";
  const body = /** @type {Node[]} */ (program["body"]);
  for (const node of [
    ...body.filter(isImport),
    ...body.filter((n) => !isImport(n)),
  ]) {
    const path = at(node["source"]);
    const origin = path ?? String(node["source"]?.value);
    if (isImport(node)) {
      if (node["importKind"] === "type") continue;
      const listed = /** @type {Node[]} */ (node["specifiers"]);
      if (!listed.length) {
        if (path) (path.endsWith(".css") ? out.sheets : out.effects).add(path);
        continue;
      }
      const values = listed.filter((s) => s["importKind"] !== "type");
      if (path && values.length) out.uses.add(path);
      for (const s of values) {
        const name =
          s.type === "ImportSpecifier"
            ? nameOf(s["imported"])
            : s.type === "ImportDefaultSpecifier"
              ? "default"
              : "*";
        locals.set(nameOf(s["local"]), { file: origin, name });
        if (path)
          out.takes.set(path, (out.takes.get(path) ?? new Set()).add(name));
      }
    } else if (node.type === "ExportAllDeclaration") {
      if (node["exportKind"] === "type") continue;
      if (path) out.uses.add(path);
      if (node["exported"])
        out.names.set(nameOf(node["exported"]), { file: origin, name: "*" });
      else if (path) out.all.push(path);
    } else if (node.type === "ExportNamedDeclaration") {
      if (node["exportKind"] === "type") continue;
      const values = /** @type {Node[]} */ (node["specifiers"]).filter(
        (s) => s["exportKind"] !== "type",
      );
      if (path && values.length) out.uses.add(path);
      for (const s of values)
        out.names.set(
          nameOf(s["exported"]),
          node["source"]
            ? { file: origin, name: nameOf(s["local"]) }
            : (locals.get(nameOf(s["local"])) ?? null),
        );
      const declared = node["declaration"];
      if (declared?.id) out.names.set(nameOf(declared.id), null);
      for (const d of declared?.declarations ?? []) {
        if (d.id.type !== "Identifier") continue;
        out.names.set(nameOf(d.id), null);
        if (declared.kind === "const" && typeof d.init?.value === "string")
          out.constants.set(nameOf(d.id), d.init.value);
      }
    } else if (node.type === "ExportDefaultDeclaration") {
      const what = node["declaration"];
      out.names.set(
        "default",
        what.type === "Identifier" ? (locals.get(what.name) ?? null) : null,
      );
    }
  }

  /** @param {unknown} node */
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== "object") return;
    const n = /** @type {Node} */ (node);
    if (n.type === "ImportExpression") {
      const path = at(n["source"]);
      if (path) out.lazy.add(path);
    }
    Object.values(n).forEach(walk);
  };
  walk(body);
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
 * The module an export is declared in, through every module that hands it on;
 * null when it comes from another package.
 * @param {Map<string, Module>} graph
 * @param {Source} source
 * @param {Set<string>} [seen]
 * @returns {Source | null}
 */
function originOf(graph, { file, name }, seen = new Set()) {
  const module = graph.get(file);
  if (!module || seen.has(file)) return null;
  if (COMPONENT.test(file) || name === "*") return { file, name };
  seen.add(file);
  if (module.names.has(name)) {
    const from = module.names.get(name);
    return from ? originOf(graph, from, seen) : { file, name };
  }
  for (const other of module.all) {
    const found = originOf(graph, { file: other, name }, seen);
    if (found) return found;
  }
  return null;
}

/**
 * What a module exports by name, each with the module that declares it, or
 * null where another package does.
 * @param {Map<string, Module>} graph
 * @param {string} entry
 * @returns {Map<string, Source | null>}
 */
function exportsOf(graph, entry) {
  /** @type {Map<string, Source | null>} */
  const found = new Map();
  const collect = (
    /** @type {string} */ file,
    /** @type {Set<string>} */ seen,
  ) => {
    const module = graph.get(file);
    if (!module || seen.has(file)) return;
    seen.add(file);
    for (const name of module.names.keys())
      if ((file === entry || name !== "default") && !found.has(name))
        found.set(name, originOf(graph, { file: entry, name }));
    for (const other of module.all) collect(other, seen);
  };
  collect(entry, new Set());
  return found;
}

/** @param {Source | null} source */
const isComponent = (source) =>
  !!source && COMPONENT.test(source.file) && source.name === "default";

/**
 * Whether one component of an entry could cover for another: a sheet that a
 * plain module imports is imported by a second module too.
 * @param {Map<string, Module>} graph
 */
function covered(graph) {
  /** @type {Map<string, { by: number, plain: boolean }>} */
  const sheets = new Map();
  for (const [file, module] of graph)
    for (const sheet of module.sheets) {
      const known = sheets.get(sheet) ?? { by: 0, plain: false };
      sheets.set(sheet, {
        by: known.by + 1,
        plain: known.plain || !COMPONENT.test(file),
      });
    }
  return [...sheets.values()].some(({ by, plain }) => by > 1 && plain);
}

/**
 * What an app can import from an entry by name, as the apps it is built for:
 * its components, together or one by one (`covered`), and the rest with the
 * plain modules that declare it.
 * @param {Map<string, Module>} graph
 * @param {string} entry
 * @returns {{ names: string[], from: Set<string> }[]}
 */
export function appsOf(graph, entry) {
  /** @type {Map<string, string>} each component by its file, under one name */
  const components = new Map();
  const rest = { names: /** @type {string[]} */ ([]), from: new Set() };
  for (const [name, origin] of exportsOf(graph, entry)) {
    if (!origin) continue;
    if (isComponent(origin)) {
      if (!components.has(origin.file)) components.set(origin.file, name);
    } else {
      rest.names.push(name);
      if (!COMPONENT.test(origin.file)) rest.from.add(origin.file);
    }
  }
  const names = [...components.values()];
  return [
    ...(covered(graph) ? names.map((name) => [name]) : [names]).map((some) => ({
      names: some,
      from: new Set(),
    })),
    rest,
  ].filter((app) => app.names.length);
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
 * whose code holds a constant of it (a class name a bundler wrote into it).
 * @param {Map<string, Module>} graph
 * @param {Map<string, string>} kept the modules in the output with their code,
 *   and those whose own values the app asked for
 * @param {Set<string>} present the sheets in the output
 * @returns {{ sheet: string, from: string, needs: string }[]}
 */
export function lostSheets(graph, kept, present) {
  /** @type {{ sheet: string, from: string, needs: string }[]} */
  const lost = [];
  for (const [file, module] of graph) {
    const missing = [...broughtBy(graph, file)].filter((s) => !present.has(s));
    if (!missing.length) continue;
    const holdsConstant = (
      /** @type {string} */ user,
      /** @type {Module} */ m,
    ) => {
      const taken = m.takes.get(file);
      return [...module.constants].some(
        ([name, value]) =>
          (taken?.has(name) || taken?.has("*")) &&
          kept.get(user)?.includes(value),
      );
    };
    const needs = kept.has(file)
      ? file
      : ([...exportsOf(graph, file).values()].find(
          (origin) => isComponent(origin) && kept.has(origin?.file ?? ""),
        )?.file ?? [...graph].find(([user, m]) => holdsConstant(user, m))?.[0]);
    if (needs)
      for (const sheet of missing) lost.push({ sheet, from: file, needs });
  }
  return lost;
}

/**
 * The app that imports these names of an entry, each a value of its own.
 * @param {string} spec
 * @param {string[]} names
 */
export function appSource(spec, names) {
  const listed = names.map((name, i) => `${name} as _${i}`).join(", ");
  return `import { ${listed} } from ${JSON.stringify(spec)};\nglobalThis.used = [${names.map((_, i) => `_${i}`).join(", ")}];\n`;
}

/**
 * Builds the apps of every entry at risk and reports what arrives without its
 * sheet, each lost sheet once.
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
  // An entry that is a component itself brings what it imports.
  const risky = [...entries]
    .filter(([, file]) => /\.m?js$/.test(file))
    .map(([spec, file]) => ({ spec, file, graph: moduleGraph(file, read) }))
    .filter(({ graph }) => atRisk(graph));
  if (!risky.length) return { problems: [], built: 0 };

  const { build } = await import("vite");
  const { svelte } = await import("@sveltejs/vite-plugin-svelte");
  /** @type {string[]} */
  const failed = [];
  /** @type {Map<string, { text: string, specs: Set<string> }>} */
  const lost = new Map();
  const input = join(app, "styles-entry.js");

  /**
   * One build: the modules in it with their code, and the sheets.
   * @param {string} source
   */
  const run = async (source) => {
    writeFileSync(input, source);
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
    /** @type {Map<string, string>} */
    const kept = new Map();
    let css = "";
    for (const file of (Array.isArray(result) ? result : [result]).flatMap(
      (r) => ("output" in r ? r.output : []),
    )) {
      if (file.type === "asset") {
        if (file.fileName.endsWith(".css")) css += String(file.source);
        continue;
      }
      for (const [id, module] of Object.entries(file.modules)) {
        const path = /** @type {string} */ (id.split("?")[0]);
        // A component's file also stays for a constant beside the component,
        // which needs none of the component's sheets.
        if (
          module.renderedLength > 0 &&
          (!COMPONENT.test(path) || module.renderedExports.includes("default"))
        )
          kept.set(path, module.code ?? "");
      }
    }
    const present = new Set(
      [...css.matchAll(/\[data-sheet=["']?([^"'\]]+)["']?\]/g)].map((m) =>
        join(dir, /** @type {string} */ (m[1])),
      ),
    );
    return { kept, present };
  };

  let built = 0;
  for (const { spec, file, graph } of risky)
    for (const { names, from } of appsOf(graph, file)) {
      built += 1;
      try {
        const { kept, present } = await run(appSource(spec, names));
        for (const one of from) if (!kept.has(one)) kept.set(one, "");
        for (const l of lostSheets(graph, kept, present)) {
          const key = `${l.sheet}\n${l.from}`;
          const known = lost.get(key) ?? {
            text: `${name(l.sheet)} is missing from an app that has ${name(l.needs)}: ${name(l.from)} imports it and is left out. Import it in the component`,
            specs: new Set(),
          };
          known.specs.add(spec);
          lost.set(key, known);
        }
      } catch (e) {
        failed.push(
          `${spec}: an app that imports ${names.join(", ")} does not build: ${/** @type {Error} */ (e).message}`,
        );
      }
    }
  rmSync(input, { force: true });
  return {
    problems: [
      ...failed,
      ...[...lost.values()].map(
        ({ text, specs }) => `${text} (seen in ${[...specs].join(", ")})`,
      ),
    ],
    built,
  };
}
