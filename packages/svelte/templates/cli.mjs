#!/usr/bin/env node
/**
 * Lists the screen templates that ship with this version of Aurora and copies
 * one into an app. Plain Node, no dependencies. The package's bin is
 * `aurora-templates`:
 *
 *   pnpm exec aurora-templates list [words…] [--json]
 *   pnpm exec aurora-templates show <id> [--json]
 *   pnpm exec aurora-templates add <id> [--to <dir>] [--no-fixtures] [--dry-run]
 *
 * (Without a bin link: `node node_modules/<installed name>/templates/cli.mjs`,
 * e.g. `@aurora/svelte` when the app was pinned with aurora-pin.)
 *
 * A template is a folder beside this file with a `template.json`
 * (template.schema.json). `add` copies the manifest's `files` into `<dir>`,
 * keeping their names and sub-paths, and writes the template and version into
 * each copy's first line. A file's role is `screen`, `part`, `layout`,
 * `module` (plain code the screen and its route share) or `fixtures`; only
 * fixtures can be left out. It never overwrites: when a destination exists,
 * nothing is copied. When the package is installed under another name than
 * `@aurora/svelte`, the copies import from that name. Exit codes: 0 done,
 * 1 `list <words>` matched nothing, 2 a usage error, a broken manifest or a
 * file it will not overwrite.
 */
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
/** The name the template sources import from. */
const SOURCE_NAME = "@aurora/svelte";
const ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const WIDTH = 100;

const USAGE = `Usage: aurora-templates list [words…] [--json]
       aurora-templates show <id> [--json]
       aurora-templates add <id> [--to <dir>] [--no-fixtures] [--dry-run]

Copies a screen template of this Aurora version into the app.
  list            the shipped templates and when to use each
  list <words…>   the templates matching the words, best first (exit 1: none)
  show <id>       the template's manifest: files, data, states, decisions, gaps
  add <id>        copy the template's files; never overwrites
  --to <dir>      where add copies to (relative to the current directory);
                  without it: src/lib/screens/<id>, in a project that has src/lib
  --no-fixtures   leave the fixtures out
  --dry-run       print what add would write and write nothing
  --json          machine-readable output (list, show)
  -h, --help      print this usage`;

/** An error whose message is all the user needs: no stack trace. */
class TemplateError extends Error {}

/**
 * @typedef {{ path: string, role: string }} TemplateFile
 * @typedef {{
 *   id: string, title: string, purpose: string, status: string, frame: string,
 *   useWhen: string[],
 *   notFor: { case: string, instead: string }[],
 *   files: TemplateFile[],
 *   entries: string[],
 *   data: { prop: string, type: string, required?: boolean, meaning: string }[],
 *   states: { id: string, title: string, note?: string }[],
 *   decisions: { id: string, question: string, default: string, options?: string[] }[],
 *   gaps: { what: string, standIn: string, issue?: string }[],
 *   keywords?: string[],
 *   adapt?: { place: string, change: string }[],
 * }} Manifest
 */

/** The ids of the template folders in `root`, sorted. */
export function templateIds(root = HERE) {
  return readdirSync(root)
    .filter((n) => ID.test(n) && existsSync(join(root, n, "template.json")))
    .sort();
}

/** A file path a manifest may name: relative, and never leaving its folder. */
export function isSafePath(/** @type {unknown} */ path) {
  return (
    typeof path === "string" &&
    /^[A-Za-z0-9._/-]+$/.test(path) &&
    path.split("/").every((part) => part && part !== "." && part !== "..")
  );
}

/**
 * One template's manifest, checked as far as this tool relies on it.
 * @param {string} id
 * @returns {{ manifest: Manifest, text: string }}
 */
export function readTemplate(id, root = HERE) {
  const known = templateIds(root);
  if (!ID.test(id) || !known.includes(id))
    throw new TemplateError(
      `unknown template ${id}; known: ${known.join(", ") || "none"}`,
    );
  const file = join(root, id, "template.json");
  const fail = (/** @type {string} */ why) => {
    throw new TemplateError(`${file}: ${why}`);
  };
  const text = readFileSync(file, "utf8");
  let m;
  try {
    m = JSON.parse(text);
  } catch (e) {
    fail(`not valid JSON (${/** @type {Error} */ (e).message})`);
  }
  if (!m || typeof m !== "object" || Array.isArray(m)) fail("not an object");
  if (m.id !== id) fail(`"id" must be the folder name, ${id}`);
  for (const key of ["title", "purpose", "status", "frame"])
    if (typeof m[key] !== "string") fail(`"${key}" must be a string`);
  if (
    !Array.isArray(m.useWhen) ||
    !m.useWhen.every((/** @type {unknown} */ l) => typeof l === "string")
  )
    fail(`"useWhen" must be a list of strings`);
  for (const key of [
    "files",
    "notFor",
    "entries",
    "data",
    "states",
    "decisions",
    "gaps",
  ]) {
    if (!Array.isArray(m[key])) fail(`"${key}" must be a list`);
    if (
      key !== "entries" &&
      !m[key].every((/** @type {unknown} */ v) => v && typeof v === "object")
    )
      fail(`"${key}" must be a list of objects`);
  }
  if (
    m.keywords !== undefined &&
    !(
      Array.isArray(m.keywords) &&
      m.keywords.every((/** @type {unknown} */ k) => typeof k === "string")
    )
  )
    fail(`"keywords" must be a list of strings`);
  if (
    m.adapt !== undefined &&
    !(
      Array.isArray(m.adapt) &&
      m.adapt.every(
        (/** @type {any} */ a) =>
          typeof a?.place === "string" && typeof a?.change === "string",
      )
    )
  )
    fail(`"adapt" must be a list of { place, change }`);
  /** @type {Set<string>} */
  const seen = new Set();
  for (const f of m.files) {
    if (!isSafePath(f.path))
      fail(`refused file path ${JSON.stringify(f.path)}`);
    // some file systems ignore case
    const key = f.path.toLowerCase();
    if (seen.has(key)) fail(`file path ${f.path} is listed twice`);
    seen.add(key);
  }
  return { manifest: m, text };
}

/** The name and version of the package this file ships in. */
function packageInfo(root = HERE) {
  const pkg = JSON.parse(
    readFileSync(join(root, "..", "package.json"), "utf8"),
  );
  return { version: String(pkg.version ?? "0.0.0") };
}

/**
 * The name the package is installed under, read off the tool's own path:
 * `…/node_modules/<name>/templates/cli.mjs`. The path it was started by comes
 * first: Node resolves links, and pnpm's store folder is named after the
 * package, not after the alias an app installs it as. Undefined outside
 * node_modules.
 * @param {(string | undefined)[]} paths
 */
export function installedName(...paths) {
  for (const path of paths) {
    const found =
      /.*\/node_modules\/((?:@[^/]+\/)?[^/@.][^/]*)\/templates\/cli\.mjs$/.exec(
        (path ?? "").replaceAll("\\", "/"),
      );
    if (found) return found[1];
  }
  return undefined;
}

/**
 * The file as the app gets it: its origin first, imports from `name`.
 * @param {string} source
 * @param {string} path
 * @param {string} origin `<id>@<version>`
 * @param {string | undefined} name
 */
function adapt(source, path, origin, name) {
  let out = source;
  if (name && name !== SOURCE_NAME && /\.(svelte|[cm]?[jt]s|css)$/.test(path))
    out = out.replace(
      /((?:\bfrom|\bimport)\s*\(?\s*["'])@aurora\/svelte(?=\/)/g,
      (_, before) => `${before}${name}`,
    );
  if (path.endsWith(".svelte"))
    return `<!-- aurora-template: ${origin} -->\n${out}`;
  if (/\.[cm]?[jt]s$/.test(path))
    return `// aurora-template: ${origin}\n${out}`;
  return out;
}

/** Whether anything, a dangling link included, is at `path`. */
function taken(/** @type {string} */ path) {
  try {
    lstatSync(path);
    return true;
  } catch (e) {
    const { code } = /** @type {NodeJS.ErrnoException} */ (e);
    if (code === "ENOENT") return false;
    // a parent is a file: that file is in the way
    if (code === "ENOTDIR") return true;
    throw e;
  }
}

/** Lines of at most `WIDTH` columns, continuation lines indented further. */
function wrap(/** @type {string} */ text, indent = "") {
  const lines = [];
  let line = indent;
  let empty = true;
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    if (!empty && line.length + 1 + word.length > WIDTH) {
      lines.push(line);
      line = `${indent}  `;
      empty = true;
    }
    line += empty ? word : ` ${word}`;
    empty = false;
  }
  lines.push(line);
  return lines.join("\n");
}

/** The manifest, readable. */
export function describeTemplate(/** @type {Manifest} */ m) {
  const out = [
    wrap(`${m.id}: ${m.title}`),
    wrap(m.purpose),
    "",
    `status: ${m.status}`,
    `frame:  ${m.frame}`,
  ];
  const section = (
    /** @type {string} */ title,
    /** @type {string[]} */ lines,
  ) => {
    if (lines.length) out.push("", `${title}:`, ...lines);
  };
  if (m.keywords?.length) out.push(wrap(`keywords: ${m.keywords.join(", ")}`));
  section(
    "Change first",
    (m.adapt ?? []).map((a) => wrap(`- ${a.place}: ${a.change}`, "  ")),
  );
  section(
    "Use when",
    m.useWhen.map((l) => wrap(`- ${l}`, "  ")),
  );
  section(
    "Not for",
    m.notFor.map((n) => wrap(`- ${n.case} Instead: ${n.instead}`, "  ")),
  );
  section(
    "Files",
    m.files.map((f) => wrap(`- ${f.path} (${f.role})`, "  ")),
  );
  section(
    "Parts",
    m.entries.map((e) => `  - ${e}`),
  );
  section(
    "Data",
    m.data.map((d) =>
      wrap(
        `- ${d.prop}${d.required ? " (required)" : ""}: ${d.type}. ${d.meaning}`,
        "  ",
      ),
    ),
  );
  section(
    "States",
    m.states.map((s) =>
      wrap(`- ${s.id}: ${s.title}${s.note ? `. ${s.note}` : ""}`, "  "),
    ),
  );
  section(
    "Decisions",
    m.decisions.flatMap((d) => [
      wrap(`- ${d.id}: ${d.question}`, "  "),
      wrap(`default: ${d.default}`, "    "),
      ...(d.options?.length
        ? [wrap(`options: ${d.options.join(" | ")}`, "    ")]
        : []),
    ]),
  );
  section(
    "Known gaps",
    m.gaps.flatMap((g) => [
      wrap(`- ${g.what}`, "  "),
      wrap(`stand-in: ${g.standIn}`, "    "),
      ...(g.issue ? [`    issue: ${g.issue}`] : []),
    ]),
  );
  return out.join("\n");
}

/** A usage error: the message, then the usage. */
function usage(/** @type {string} */ message) {
  return new TemplateError(`${message}\n\n${USAGE}`);
}

/** @param {string[]} argv */
function parse(argv) {
  const flags = {
    json: false,
    dryRun: false,
    noFixtures: false,
    to: /** @type {string | undefined} */ (undefined),
  };
  /** @type {string[]} */
  const words = [];
  /** @type {string[]} */
  const used = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] ?? "";
    if (a === "--json") flags.json = true;
    else if (a === "--dry-run") flags.dryRun = true;
    else if (a === "--no-fixtures") flags.noFixtures = true;
    else if (a === "--to" || a.startsWith("--to=")) {
      const v = a === "--to" ? argv[++i] : a.slice("--to=".length);
      if (!v || v.startsWith("-")) throw usage("--to needs a folder");
      flags.to = v;
    } else if (a.startsWith("-")) throw usage(`unknown option ${a}`);
    else {
      words.push(a);
      continue;
    }
    used.push(a.replace(/=.*/s, ""));
  }
  const [command, ...args] = words;
  const [id, ...extra] = args;
  const allowed = {
    list: ["--json"],
    show: ["--json"],
    add: ["--to", "--dry-run", "--no-fixtures"],
  };
  if (command !== "list" && command !== "show" && command !== "add")
    throw usage(command ? `unknown command ${command}` : "no command");
  const wrong = used.find((f) => !allowed[command].includes(f));
  if (wrong) throw usage(`${command} takes no ${wrong}`);
  if (command !== "list" && (!id || extra.length))
    throw usage(`${command} takes one template id`);
  return {
    command,
    id: id ?? "",
    words: command === "list" ? args : [],
    ...flags,
  };
}

/**
 * How well a template matches: per word, 3 for a hit in its keywords and 1
 * for each of title, purpose and useWhen line that contains it.
 * @param {Manifest} m
 * @param {string[]} words
 */
function score(m, words) {
  let total = 0;
  for (const word of words.map((w) => w.toLowerCase())) {
    const hit = (/** @type {string} */ text) =>
      text.toLowerCase().includes(word);
    if (m.keywords?.some(hit)) total += 3;
    total += [m.title, m.purpose, ...m.useWhen].filter(hit).length;
  }
  return total;
}

/**
 * @param {ReturnType<typeof parse>} options
 * @param {string} cwd
 * @param {string} root
 * @param {string | undefined} name the name the package is installed under
 */
function add(options, cwd, root, name) {
  const { manifest } = readTemplate(options.id, root);
  // Without --to the files go where an app keeps what its routes import: a
  // folder of their own under the lib folder. A project without one has to
  // say where.
  const lib = join("src", "lib");
  const hasLib =
    existsSync(join(cwd, lib)) && statSync(join(cwd, lib)).isDirectory();
  if (!options.to && !hasLib)
    throw usage(`add needs --to <dir>: this folder has no ${lib}`);
  const to = options.to ?? join(lib, "screens", manifest.id);
  const target = resolve(cwd, to);
  if (existsSync(target) && !statSync(target).isDirectory())
    throw new TemplateError(`${to} is not a folder`);
  const chosen = manifest.files.filter(
    (f) => !(options.noFixtures && f.role === "fixtures"),
  );
  const origin = `${manifest.id}@${packageInfo(root).version}`;
  // Read everything before the first write: a missing source copies nothing.
  const copies = chosen.map((f) => {
    const from = join(root, manifest.id, f.path);
    if (!existsSync(from))
      throw new TemplateError(`${from}: listed in the manifest but missing`);
    const to = join(target, f.path);
    return {
      ...f,
      to,
      shown: relative(cwd, to),
      text: adapt(readFileSync(from, "utf8"), f.path, origin, name),
    };
  });
  const inTheWay = copies.filter((c) => taken(c.to));
  if (inTheWay.length)
    throw new TemplateError(
      `nothing copied, these files are in the way:\n${inTheWay.map((c) => `  ${c.shown}`).join("\n")}`,
    );
  if (options.dryRun) {
    console.log(`aurora-templates: dry run of ${origin}, nothing written`);
    for (const c of copies) console.log(`  would write ${c.shown}`);
    return;
  }
  /** @type {string[]} */
  const written = [];
  try {
    for (const c of copies) {
      mkdirSync(dirname(c.to), { recursive: true });
      try {
        writeFileSync(c.to, c.text, { flag: "wx" });
      } catch (e) {
        // A write that failed half way leaves a cut-off file of ours behind; a
        // file that was already there (EEXIST) is someone else's and stays.
        if (/** @type {NodeJS.ErrnoException} */ (e).code !== "EEXIST")
          written.push(c.to);
        throw e;
      }
      written.push(c.to);
    }
  } catch (e) {
    for (const path of written) rmSync(path, { force: true });
    throw e;
  }
  console.log(`aurora-templates: copied ${origin}`);
  for (const c of copies) console.log(`  ${c.shown}`);
  const props = manifest.data.map((d) => d.prop).join(", ");
  const steps = [
    `Hand the screen its props${props ? `: ${props}` : ""}.`,
    ...(manifest.adapt?.length
      ? [
          `Change the places the manifest names first (${manifest.adapt.length}), in their order.`,
        ]
      : []),
    `Answer the decisions (${manifest.decisions.length}): pnpm exec aurora-templates show ${manifest.id}`,
    "Replace the sample copy with the app's own words.",
    ...(copies.some((c) => c.role === "fixtures")
      ? ["Delete the fixtures once the app's own data is wired."]
      : []),
    `Check the screen: pnpm exec aurora-skills check-screen ${copies.map((c) => c.shown).join(" ")}`,
  ];
  console.log("\nNext:");
  steps.forEach((s, i) => console.log(wrap(`${i + 1}. ${s}`, "  ")));
}

/**
 * @param {string[]} argv
 * @param {string} [cwd]
 * @param {string} [root] the templates folder
 * @param {string} [invoked] the path the tool was started by
 */
export async function main(
  argv,
  cwd = process.cwd(),
  root = HERE,
  invoked = process.argv[1],
) {
  if (argv.includes("-h") || argv.includes("--help")) {
    console.log(USAGE);
    return 0;
  }
  try {
    const options = parse(argv);
    if (options.command === "list") {
      let found = templateIds(root).map(
        (id) => readTemplate(id, root).manifest,
      );
      if (options.words.length) {
        // the sort is stable: equal scores stay in id order
        found = found
          .map((m) => ({ m, points: score(m, options.words) }))
          .filter((r) => r.points > 0)
          .sort((a, b) => b.points - a.points)
          .map((r) => r.m);
        if (!found.length) {
          console.error(
            `aurora-templates: no template matches ${options.words.join(" ")}`,
          );
          return 1;
        }
      }
      const rows = found.map(({ id, title, purpose, useWhen, frame }) => ({
        id,
        title,
        purpose,
        useWhen,
        frame,
      }));
      if (options.json) console.log(JSON.stringify(rows, null, 2));
      else if (!rows.length) console.log("aurora-templates: no templates");
      else
        console.log(
          rows
            .map((r) =>
              [
                wrap(`${r.id}: ${r.title} (frame: ${r.frame})`),
                wrap(r.purpose, "  "),
                "  use when:",
                ...r.useWhen.map((l) => wrap(`- ${l}`, "    ")),
              ].join("\n"),
            )
            .join("\n\n"),
        );
    } else if (options.command === "show") {
      const { manifest, text } = readTemplate(options.id, root);
      console.log(options.json ? text.trimEnd() : describeTemplate(manifest));
    } else
      add(options, cwd, root, installedName(invoked, join(root, "cli.mjs")));
    return 0;
  } catch (e) {
    console.error(`aurora-templates: ${/** @type {Error} */ (e).message}`);
    return 2;
  }
}

const invoked = process.argv[1];
if (invoked && import.meta.url === pathToFileURL(realpathSync(invoked)).href)
  main(process.argv.slice(2)).then((code) => {
    // not process.exit: a long piped output must be flushed first
    process.exitCode = code;
  });
