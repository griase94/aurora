#!/usr/bin/env node
/**
 * The consumer smoke: a fresh project outside the repo installs the packed
 * tarballs the way an app does. Its package.json comes from the same `pin()`
 * that apps run (scripts/consumer/aurora-pin.mjs): only the top-level
 * packages (the ones no other package depends on) are dependencies, and every
 * package gets an override, so a sibling that pnpm would otherwise ask the
 * npm registry for fails the install here first.
 *
 *   node scripts/consumer-smoke.mjs <dir-with-tarballs>
 *
 * Then, for every installed package (a top-level one under its `@aurora/<name>`
 * key from the project, a sibling under its own name from the package that
 * depends on it):
 *  1. every entry of its exports map resolves in Node to a file that exists
 *     inside the installed package, under each condition set a consumer uses:
 *     `types`, `svelte` and the plain `import`/`default` (stylesheets, JSON
 *     and every file a wildcard entry matches included);
 *  2. every entry whose module graph inside the package reaches no Svelte
 *     component, stylesheet or SvelteKit `$app` module is imported in Node and
 *     must export something. The rest need a bundler; the example apps build
 *     them.
 * 3. every entry that could lose a stylesheet in an app's build is built with
 *    Vite, and no component may arrive without its sheet (consumer-styles.mjs).
 * 4. a package that declares the `aurora-codemods` bin: the documented
 *    `pnpm exec aurora-codemods --list` exits 0 in the project, where the
 *    package is installed under its `@aurora/<name>` alias.
 * 5. a package that declares the `aurora-skills` bin: `pnpm exec aurora-skills`
 *    installs the shipped agent skills into the project's .claude/skills
 *    without their evals, and `--check` is green right after.
 * 6. a package that declares the `aurora-templates` bin: the first template it
 *    lists is copied into the project and imports from `@aurora/svelte`.
 * A package with no entry besides `./package.json`, an entry that does not
 * resolve or resolves to a missing file, and a failing import each fail the
 * smoke.
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { checkStyles } from "./consumer-styles.mjs";
import { pin, pnpmProblem } from "./consumer/aurora-pin.mjs";
import { packageManager, parseName, topLevel } from "./lib/packages.mjs";

export { topLevel };

/** The condition sets a consumer resolves with: the flag Node gets for each. */
export const CONDITION_SETS = /** @type {const} */ ([
  ["types", ["--conditions=types"]],
  ["svelte", ["--conditions=svelte"]],
  ["default", []],
]);

/**
 * The target of an exports entry under Node's plain conditions (`import`,
 * then `default`), or null.
 * @param {unknown} target
 * @returns {string | null}
 */
function plainTarget(target) {
  if (typeof target === "string") return target;
  if (!target || typeof target !== "object") return null;
  const t = /** @type {Record<string, unknown>} */ (target);
  return plainTarget(t["import"] ?? t["default"] ?? null);
}

/**
 * The subpaths of an exports map a consumer imports: every `.`-key except
 * `./package.json`, with the target Node picks under its plain conditions.
 * A string map is the one entry `.`.
 * @param {unknown} exports
 * @returns {{ key: string, target: string | null }[]}
 */
export function exportEntries(exports) {
  if (typeof exports === "string") return [{ key: ".", target: exports }];
  if (!exports || typeof exports !== "object") return [];
  const keys = Object.keys(exports);
  // A conditions-only map (`{ import, default }`) is the entry `.`.
  if (keys.length && !keys.some((k) => k.startsWith(".")))
    return [{ key: ".", target: plainTarget(exports) }];
  return keys
    .filter((k) => k.startsWith(".") && k !== "./package.json")
    .map((key) => ({
      key,
      target: plainTarget(
        /** @type {Record<string, unknown>} */ (exports)[key],
      ),
    }));
}

/**
 * The concrete subpaths of a wildcard entry: one per file of the installed
 * package its target pattern matches. A plain entry is itself.
 * @param {string} key e.g. `./locales/*`
 * @param {string | null} target e.g. `./dist/locales/*.js`
 * @param {string} dir the installed package
 * @returns {string[]}
 */
export function expandEntry(key, target, dir) {
  if (!key.includes("*")) return [key];
  if (!target || !target.includes("*")) return [];
  const [head = "", tail = ""] = target.replace(/^\.\//, "").split("*");
  /** @type {string[]} */
  const out = [];
  const walk = (/** @type {string} */ d) => {
    if (!existsSync(d)) return;
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else {
        const rel = relative(dir, p).split(sep).join("/");
        if (
          rel.startsWith(head) &&
          rel.endsWith(tail) &&
          rel.length > head.length + tail.length
        )
          out.push(
            key.replace("*", rel.slice(head.length, rel.length - tail.length)),
          );
      }
    }
  };
  walk(join(dir, dirname(`${head}x`)));
  return out.sort();
}

/** The specifiers a JavaScript module imports or re-exports. */
export function importSpecifiers(/** @type {string} */ code) {
  const text = code
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
  /** @type {string[]} */
  const out = [];
  const re =
    /(?:^|[;\s}])(?:import|export)\s*(?:[\w*${}\s,]+?\s*from\s*)?["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\)/gm;
  for (const m of text.matchAll(re))
    out.push(/** @type {string} */ (m[1] ?? m[2]));
  return out;
}

/**
 * An entry's graph of relative imports, walked to its end.
 *
 * `loadable`: whether Node can load the entry on its own, because the graph
 * stays in JavaScript files and reaches no Svelte component, stylesheet or
 * SvelteKit `$` module. Bare imports of other packages are left to Node.
 *
 * `missing`: the relative imports no file answers. Node takes a specifier as
 * it stands, so `./helper` for `./helper.js` is one of them, though a bundler
 * finds the file. They are a fault of the package whether or not the entry is
 * loadable.
 * @param {string} file absolute path of the entry's module
 * @returns {{ loadable: boolean, missing: { from: string, spec: string }[] }}
 */
export function nodeGraph(file) {
  const seen = new Set([file]);
  const todo = [file];
  /** @type {{ from: string, spec: string }[]} */
  const missing = [];
  let loadable = true;
  while (todo.length) {
    const from = /** @type {string} */ (todo.pop());
    if (!/\.m?js$/.test(from)) {
      loadable = false;
      continue;
    }
    for (const spec of importSpecifiers(readFileSync(from, "utf8"))) {
      if (spec.startsWith("$")) loadable = false;
      if (!spec.startsWith("./") && !spec.startsWith("../")) continue;
      const target = resolve(dirname(from), spec);
      if (!statSync(target, { throwIfNoEntry: false })?.isFile()) {
        loadable = false;
        missing.push({ from, spec });
      } else if (!seen.has(target)) {
        seen.add(target);
        todo.push(target);
      }
    }
  }
  return { loadable, missing };
}

/**
 * @typedef {{ name: string, version: string, dependencies?: Record<string, string>, peerDependencies?: Record<string, string>, optionalDependencies?: Record<string, string>, exports?: unknown, bin?: Record<string, string> }} PackedManifest
 */

/**
 * The consumer's package.json for a directory of tarballs, written by the
 * apps' own `pin()`: the top-level packages as `@aurora/<name>` dependencies,
 * an override for every package.
 * @param {PackedManifest[]} manifests the packed package.json of each tarball
 * @param {string} [base] where the tarballs are; the default is the
 *   project's own directory, so the path stays short wherever the checkout is
 */
export function consumerManifest(manifests, base = "file:.") {
  const parsed = manifests.map((m) => {
    const p = parseName(m.name);
    if (!p) throw new Error(`${m.name} is not @<scope>/aurora-<name>`);
    return { ...p, version: m.version };
  });
  const scopes = new Set(parsed.map((p) => p.scope));
  const versions = new Set(parsed.map((p) => p.version));
  if (scopes.size !== 1 || versions.size !== 1)
    throw new Error(
      `the tarballs disagree on scope or version: ${manifests.map((m) => `${m.name}@${m.version}`).join(", ")}`,
    );
  return pin(
    {
      name: "aurora-consumer-smoke",
      private: true,
      type: "module",
      packageManager: packageManager(),
    },
    {
      version: /** @type {string} */ ([...versions][0]),
      scope: /** @type {string} */ ([...scopes][0]),
      packages: parsed.map((p) => p.name),
      add: topLevel(manifests).map((m) => parseName(m.name)?.name ?? ""),
      base,
    },
  );
}

/**
 * Where each package is installed and the name it is imported by: a
 * top-level package from the project under `@aurora/<name>`, any other from
 * the first located package that depends on it, under its own name.
 * @param {PackedManifest[]} manifests
 * @param {string} app the consumer project
 * @returns {{ manifest: PackedManifest, base: string, name: string, dir: string }[]}
 */
function locate(manifests, app) {
  /** @type {Map<string, { manifest: PackedManifest, base: string, name: string, dir: string }>} */
  const found = new Map();
  const place = (
    /** @type {PackedManifest} */ m,
    /** @type {string} */ base,
    /** @type {string} */ name,
  ) => {
    // Node's lookup: the nearest node_modules/<name> from base upwards.
    let dir = null;
    for (let d = base; ; d = dirname(d)) {
      const candidate = join(d, "node_modules", name);
      if (existsSync(join(candidate, "package.json"))) {
        dir = realpathSync(candidate);
        break;
      }
      if (dirname(d) === d) break;
    }
    if (!dir)
      throw new Error(`${m.name} is not installed where ${base} finds it`);
    found.set(m.name, { manifest: m, base, name, dir });
  };
  for (const m of topLevel(manifests))
    place(m, app, `@aurora/${parseName(m.name)?.name}`);
  for (let changed = true; changed; ) {
    changed = false;
    for (const m of manifests) {
      if (found.has(m.name)) continue;
      const parent = [...found.values()].find((p) =>
        ["dependencies", "peerDependencies", "optionalDependencies"].some(
          (s) =>
            m.name in
            /** @type {Record<string, unknown>} */ (
              p.manifest[/** @type {"dependencies"} */ (s)] ?? {}
            ),
        ),
      );
      if (!parent) continue;
      place(m, parent.dir, m.name);
      changed = true;
    }
  }
  const missing = manifests.filter((m) => !found.has(m.name));
  if (missing.length)
    throw new Error(
      `no installed package depends on ${missing.map((m) => m.name).join(", ")}`,
    );
  return [...found.values()];
}

/**
 * Resolves specifiers from a directory in a Node process with extra flags.
 * @param {string} cwd
 * @param {string[]} specs
 * @param {readonly string[]} flags
 * @returns {{ spec: string, ok: boolean, url: string }[]}
 */
function resolveAll(cwd, specs, flags) {
  const code = `const out = []; for (const spec of ${JSON.stringify(specs)}) { try { out.push({ spec, ok: true, url: import.meta.resolve(spec) }); } catch (e) { out.push({ spec, ok: false, url: String(e && e.message).split("\\n")[0] }); } } console.log(JSON.stringify(out));`;
  return JSON.parse(
    execFileSync("node", [...flags, "--input-type=module", "-e", code], {
      cwd,
      encoding: "utf8",
    }),
  );
}

/**
 * Checks one installed package; returns its problems and counts.
 * @param {{ manifest: PackedManifest, base: string, name: string, dir: string }} pkg
 */
function checkPackage(pkg) {
  const { manifest, base, name, dir } = pkg;
  /** @type {string[]} */
  const problems = [];
  const entries = exportEntries(manifest.exports);
  if (!entries.length)
    return {
      problems: [`${manifest.name}: has no entry besides ./package.json`],
      resolved: 0,
      imported: 0,
      leftOut: 0,
      plain: new Map(),
    };
  /** @type {string[]} */
  const subpaths = [];
  for (const { key, target } of entries) {
    const expanded = expandEntry(key, target, dir);
    if (!expanded.length)
      problems.push(`${manifest.name}: ${key} matches no installed file`);
    subpaths.push(...expanded);
  }
  const specs = subpaths.map((s) =>
    s === "." ? name : `${name}/${s.slice(2)}`,
  );
  /** @type {Map<string, string>} the file each spec resolves to by default */
  const plain = new Map();
  let resolved = 0;
  for (const [label, flags] of CONDITION_SETS) {
    for (const r of resolveAll(base, specs, flags)) {
      if (!r.ok) {
        problems.push(`${r.spec} (${label}): does not resolve: ${r.url}`);
        continue;
      }
      const file = r.url.startsWith("file:") ? fileURLToPath(r.url) : null;
      if (!file || !existsSync(file) || !statSync(file).isFile())
        problems.push(
          `${r.spec} (${label}): resolves to ${r.url}, which is missing`,
        );
      else if (!realpathSync(file).startsWith(dir + sep))
        problems.push(
          `${r.spec} (${label}): resolves outside the package: ${file}`,
        );
      else {
        resolved += 1;
        if (label === "default") plain.set(r.spec, realpathSync(file));
      }
    }
  }
  let imported = 0;
  let leftOut = 0;
  /** @type {Set<string>} several entries reach the same module */
  const told = new Set();
  for (const [spec, file] of plain) {
    const { loadable, missing } = nodeGraph(file);
    for (const m of missing) {
      const what = `${relative(dir, m.from)} imports "${m.spec}", and no file answers it`;
      if (!told.has(what)) problems.push(`${spec}: ${what}`);
      told.add(what);
    }
    if (!loadable) {
      // Named above when a file is missing; else it needs a bundler.
      if (!missing.length) leftOut += 1;
      continue;
    }
    const code = `const m = await import(${JSON.stringify(spec)}); if (!Object.keys(m).length) throw new Error("no exports"); console.log(${JSON.stringify(spec)} + ": " + Object.keys(m).join(", "));`;
    try {
      run("node", ["--input-type=module", "-e", code], base);
      imported += 1;
    } catch (e) {
      problems.push(`${spec}: ${/** @type {Error} */ (e).message}`);
    }
  }
  if (!resolved) problems.push(`${manifest.name}: no entry resolves`);
  return { problems, resolved, imported, leftOut, plain };
}

async function main() {
  const dir = process.argv[2];
  if (!dir) {
    console.error("usage: consumer-smoke.mjs <dir-with-tarballs>");
    process.exit(2);
  }
  // Fail closed: under another pnpm the overrides are ignored and a lone
  // package would still install, so the smoke would pass for nothing.
  const pnpm = execFileSync("pnpm", ["--version"], { encoding: "utf8" });
  const problem = pnpmProblem(pnpm);
  if (problem) throw new Error(problem);
  const abs = resolve(dir);
  const files = readdirSync(abs).filter((f) => f.endsWith(".tgz"));
  if (!files.length) throw new Error(`no tarballs in ${abs}`);
  /** @type {PackedManifest[]} */
  const manifests = files.map((f) =>
    JSON.parse(
      execFileSync("tar", ["-xzOf", join(abs, f), "package/package.json"], {
        encoding: "utf8",
      }),
    ),
  );
  const app = mkdtempSync(join(tmpdir(), "aurora-consumer-"));
  try {
    // The tarballs sit inside the project: pnpm names its store index after
    // the relative `file:` path, which grows too long from a deep checkout.
    for (const f of files) copyFileSync(join(abs, f), join(app, f));
    writeFileSync(
      join(app, "package.json"),
      JSON.stringify(consumerManifest(manifests), null, 2),
    );
    run(
      "pnpm",
      ["install", "--ignore-workspace", "--config.engine-strict=false"],
      app,
    );
    /** @type {string[]} */
    const problems = [];
    for (const pkg of locate(manifests, app)) {
      const r = checkPackage(pkg);
      problems.push(...r.problems);
      const styles = await checkStyles({
        app: pkg.base,
        dir: pkg.dir,
        entries: r.plain,
      });
      problems.push(...styles.problems);
      console.log(
        `consumer-smoke: ${pkg.name}: ${r.resolved} resolution(s) to existing files, ${r.imported} entr${r.imported === 1 ? "y" : "ies"} imported in Node, ${r.leftOut} left out (they need a bundler), ${styles.built} built for their styles`,
      );
    }
    const hasBin = manifests.some(
      (m) =>
        /** @type {{ bin?: Record<string, string> }} */ (m).bin?.[
          "aurora-codemods"
        ],
    );
    if (manifests.some((m) => parseName(m.name)?.name === "svelte") && !hasBin)
      problems.push("the svelte package declares no bin.aurora-codemods");
    if (hasBin) {
      try {
        run("pnpm", ["exec", "aurora-codemods", "--list"], app);
      } catch (e) {
        problems.push(
          `pnpm exec aurora-codemods --list: ${/** @type {Error} */ (e).message}`,
        );
      }
    }
    const hasSkills = manifests.some(
      (m) =>
        /** @type {{ bin?: Record<string, string> }} */ (m).bin?.[
          "aurora-skills"
        ],
    );
    if (
      manifests.some((m) => parseName(m.name)?.name === "svelte") &&
      !hasSkills
    )
      problems.push("the svelte package declares no bin.aurora-skills");
    if (hasSkills) {
      try {
        // the documented install, then its CI form, in the throwaway app
        run("pnpm", ["exec", "aurora-skills"], app);
        run("pnpm", ["exec", "aurora-skills", "--check"], app);
        if (
          !existsSync(
            join(app, ".claude", "skills", "aurora-upgrading", "SKILL.md"),
          )
        )
          problems.push(
            "pnpm exec aurora-skills installed no aurora-upgrading skill",
          );
        // the tarball itself, not the copy (the installer skips evals anyway)
        const packed = join(app, "node_modules", "@aurora", "svelte", "skills");
        if (
          existsSync(packed) &&
          readdirSync(packed).some((n) => existsSync(join(packed, n, "evals")))
        )
          problems.push("the packed skills still carry their evals");
      } catch (e) {
        problems.push(
          `pnpm exec aurora-skills: ${/** @type {Error} */ (e).message}`,
        );
      }
    }
    const hasTemplates = manifests.some(
      (m) =>
        /** @type {{ bin?: Record<string, string> }} */ (m).bin?.[
          "aurora-templates"
        ],
    );
    if (
      manifests.some((m) => parseName(m.name)?.name === "svelte") &&
      !hasTemplates
    )
      problems.push("the svelte package declares no bin.aurora-templates");
    if (hasTemplates) {
      try {
        // copy the first template; the copies keep the app's import name
        const listed = execFileSync(
          "pnpm",
          ["exec", "aurora-templates", "list", "--json"],
          { cwd: app, encoding: "utf8" },
        );
        const id = JSON.parse(listed)[0]?.id;
        if (!id) throw new Error("no template shipped");
        run(
          "pnpm",
          ["exec", "aurora-templates", "add", id, "--to", "screens"],
          app,
        );
        for (const f of readdirSync(join(app, "screens"), {
          recursive: true,
          encoding: "utf8",
        }))
          if (
            /\.(svelte|ts)$/.test(f) &&
            /["']@[\w-]+\/aurora-svelte\//.test(
              readFileSync(join(app, "screens", f), "utf8"),
            )
          )
            problems.push(
              `the copied ${f} does not import from @aurora/svelte`,
            );
      } catch (e) {
        problems.push(
          `pnpm exec aurora-templates: ${/** @type {Error} */ (e).message}`,
        );
      }
    }
    for (const p of problems) console.error(`consumer-smoke: ${p}`);
    if (problems.length) throw new Error(`${problems.length} problem(s)`);
    console.log(
      `consumer-smoke: ${manifests.length} package(s) install from the packed tarballs and every entry resolves`,
    );
  } finally {
    rmSync(app, { recursive: true, force: true });
  }
}

/** Runs a command with its output shown; throws a one-line error on failure. */
function run(
  /** @type {string} */ cmd,
  /** @type {string[]} */ args,
  /** @type {string} */ cwd,
) {
  try {
    execFileSync(cmd, args, { cwd, stdio: "inherit" });
  } catch (e) {
    const status = /** @type {{ status?: number }} */ (e).status;
    throw new Error(`${cmd} ${args[0]} failed (exit ${status ?? "?"})`, {
      cause: e,
    });
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    await main();
  } catch (e) {
    console.error(`consumer-smoke: ${/** @type {Error} */ (e).message}`);
    process.exit(1);
  }
}
