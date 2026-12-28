#!/usr/bin/env node
/**
 * What each public entry of `@aurora/svelte` weighs, and what it weighed at a
 * base: its own code, minified and gzipped. Every bare import (Svelte's
 * runtime, bits-ui, a dependency) stays external, so a number moves only when
 * the entry's own sources do.
 *
 *   node scripts/kit-entry-size.mjs                 against where the branch left origin/main
 *   node scripts/kit-entry-size.mjs --base <ref>    against another base, a tag for example
 *   node scripts/kit-entry-size.mjs --only a,b      only these entries (`popover`, `parse/iban`)
 *   node scripts/kit-entry-size.mjs --all           the entries that did not change, too
 *
 * No budget is stored anywhere: the base is measured in the same run, so the
 * limit follows main by itself. An entry may grow by `ROOM.entry` over its
 * base, `FLOOR` bytes at least. Two sizes are counted apart: what loads at
 * once, and what the entry's own dynamic imports load on opening (a phone
 * sheet, a calendar). The strict limit is for the frame, `FRAME` bundled as
 * one: what every page of an app loads. More growth than that needs a reason
 * in the pull request's text, which scripts/ci/size-check.mjs reads (CI job
 * `size`).
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { gzipSync } from "node:zlib";
import { REPO, SVELTE_PKG, publicEntries } from "./aurora-entries.mjs";

/** How far a size may grow over its base without a reason, as a share. */
export const ROOM = { entry: 0.1, frame: 0.02 };
/** The least room in bytes: a tenth of a 700 B helper is one line of code. */
export const FLOOR = 200;

/** The row that stands for what every page of an app loads. */
export const FRAME_NAME = "the frame";
/** The entries it bundles; code they share counts once. */
export const FRAME = [
  "aurora-root",
  "context",
  "app-shell",
  "side-nav",
  "bottom-nav",
  "page-header",
  "sveltekit",
];

/**
 * @typedef {{ now: number, later: number, files?: Record<string, number> }} Size
 *   bytes loaded at once, and on opening; what each source file brings (`fileShares`)
 * @typedef {{ name: string, base: Size | null, head: Size | null, room: number, over: ("now" | "later")[] }} Row
 */

/** An entry's short name: `popover`, `parse/iban`. */
export const entryName = (/** @type {string} */ specifier) =>
  specifier.slice(SVELTE_PKG.length + 1);

/**
 * The size of one bundle's chunks: the entry chunk with everything it imports
 * statically, and the rest, which only a dynamic import reaches.
 * @param {{ fileName: string, isEntry: boolean, imports: string[], code: string }[]} chunks
 * @returns {Size}
 */
export function splitSize(chunks) {
  const byName = new Map(chunks.map((c) => [c.fileName, c]));
  const atOnce = new Set();
  const walk = (/** @type {string} */ name) => {
    const chunk = byName.get(name);
    if (!chunk || atOnce.has(name)) return;
    atOnce.add(name);
    chunk.imports.forEach(walk);
  };
  for (const c of chunks) if (c.isEntry) walk(c.fileName);
  const size = { now: 0, later: 0 };
  for (const c of chunks)
    size[atOnce.has(c.fileName) ? "now" : "later"] += gzipSync(c.code, {
      level: 9,
    }).length;
  return size;
}

/**
 * @param {string} root the tree the file belongs to
 * @param {string} file absolute path of the bundle's entry
 * @returns {Promise<Size>}
 */
async function bundleSize(root, file) {
  const { build } = await import("vite");
  const { svelte } = await import("@sveltejs/vite-plugin-svelte");
  const out = /** @type {any} */ (
    await build({
      root,
      configFile: false,
      mode: "production",
      logLevel: "silent",
      plugins: [
        svelte({
          configFile: false,
          // A component's class is a hash of its path from here: from the
          // working directory, a base outside it got other classes.
          compilerOptions: { runes: true, dev: false, rootDir: root },
          emitCss: false,
        }),
      ],
      build: {
        write: false,
        minify: true,
        lib: { entry: file, formats: ["es"], fileName: "e" },
        rollupOptions: {
          external: [/^[^./\\]/, /^\$/],
          // As an app ships it. A library build keeps whitespace and a comment
          // with each module's path from the working directory, which made
          // every entry of a base outside it some 75 B larger.
          // The hash in a chunk's name moved a size by a byte in the same way.
          output: {
            minify: true,
            comments: false,
            chunkFileNames: "[name].js",
          },
        },
      },
    })
  );
  const outputs = Array.isArray(out)
    ? out.flatMap((o) => o.output)
    : out.output;
  const chunks = outputs.filter((/** @type {any} */ o) => o.type === "chunk");
  return { ...splitSize(chunks), files: fileShares(chunks, root) };
}

/**
 * What each source file brings to a bundle, before compression.
 * @param {{ modules: Record<string, { code: string | null }> }[]} chunks
 * @param {string} root the tree the files belong to
 * @returns {Record<string, number>}
 */
export function fileShares(chunks, root) {
  /** @type {Record<string, number>} */
  const files = {};
  for (const { modules } of chunks)
    for (const [id, { code }] of Object.entries(modules)) {
      // Without the bundler's line that names the file's path: it is longer in a
      // base outside the working directory.
      const bytes = code?.replace(/^\/\/#(end)?region.*$/gm, "").trim().length;
      const file = relative(root, String(id.split("?")[0]));
      // Not the bundler's own helpers, whose ids are no paths.
      if (bytes && isAbsolute(id) && !file.startsWith(".."))
        files[file] = (files[file] ?? 0) + bytes;
    }
  return files;
}

/**
 * Every entry of a tree with its size, and the frame.
 * @param {string} [root] a checkout, or a base's extracted sources
 * @param {string[]} [only] the short names to measure; the frame is `FRAME_NAME`
 * @param {{ specifier: string, file: string }[]} [table] the tree's own entries
 * @returns {Promise<Map<string, Size>>}
 */
export async function measureTree(
  root = REPO,
  only,
  table = publicEntries(root),
) {
  const wanted = (/** @type {string} */ name) => !only || only.includes(name);
  const entries = table.map((e) => ({
    name: entryName(e.specifier),
    file: join(root, e.file),
  }));
  /** @type {Map<string, Size>} */
  const sizes = new Map();
  // The production build, whoever calls this: Vite decides production from
  // NODE_ENV, not from `mode`, and vitest sets it to "test", which measured
  // 100 to 200 B more per entry. The variable is process-wide, so one bundle
  // at a time, and never two calls at once.
  const before = process.env["NODE_ENV"];
  process.env["NODE_ENV"] = "production";
  const tmp = tempDir();
  try {
    for (const e of entries)
      if (wanted(e.name)) sizes.set(e.name, await bundleSize(root, e.file));
    if (wanted(FRAME_NAME)) {
      const file = join(tmp, "frame.mjs");
      writeFileSync(
        file,
        entries
          .filter((e) => FRAME.includes(e.name))
          .map((e, i) => `export * as e${i} from ${JSON.stringify(e.file)};\n`)
          .join(""),
      );
      sizes.set(FRAME_NAME, await bundleSize(root, file));
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
    if (before === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = before;
  }
  return sizes;
}

/** The entry table, repo-relative. */
const TABLE = "scripts/aurora-entries.mjs";

const tempDir = () =>
  realpathSync(mkdtempSync(join(tmpdir(), "aurora-entry-size-")));

/**
 * The sizes at a commit, from its sources beside the checkout. Bare imports
 * are external, so the extracted tree needs no install; both sides are
 * compiled by the checkout's Svelte and Vite, so a newer compiler never counts
 * as growth of an entry. Which entries there are is read from the commit's own
 * table: the checkout's names files that a base from before them does not have.
 * @param {string} commit
 * @param {string[]} [only]
 * @param {string} [repo] the repository that has the commit
 */
export async function measureCommit(commit, only, repo = REPO) {
  const dir = tempDir();
  try {
    const tar = join(dir, "tree.tar");
    execFileSync(
      "git",
      ["archive", "--format=tar", "-o", tar, commit, "packages", TABLE],
      { cwd: repo },
    );
    execFileSync("tar", ["-xf", tar, "-C", dir]);
    /** @type {typeof import("./aurora-entries.mjs")} */
    const own = await import(pathToFileURL(join(dir, TABLE)).href);
    return await measureTree(dir, only, own.publicEntries(dir));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The most bytes a size may have over this base without a reason. */
export const limit = (/** @type {number} */ base, /** @type {number} */ room) =>
  base + Math.max(Math.floor(base * room), FLOOR);

/**
 * What a size is held against. Code that moves from "at once" to "on opening"
 * is no growth: what the first size lost belongs to the second one's base. Lost
 * is lost, moved or deleted: a bundle does not say which, and the entry as a
 * whole cannot grow by more than its room that way.
 * @param {Size} base
 * @param {Size} head
 */
const heldAgainst = (base, head) => ({
  now: base.now,
  later: base.later + Math.max(0, base.now - head.now),
});

/**
 * One row per entry of either side, in the head's order. A new entry has no
 * limit, and a removed one no size.
 * @param {Map<string, Size>} base
 * @param {Map<string, Size>} head
 * @returns {Row[]}
 */
export function compareSizes(base, head) {
  return [...new Set([...head.keys(), ...base.keys()])].map((name) => {
    const b = base.get(name) ?? null;
    const h = head.get(name) ?? null;
    const room = name === FRAME_NAME ? ROOM.frame : ROOM.entry;
    /** @type {Row["over"]} */
    let over = [];
    if (b && h) {
      const from = heldAgainst(b, h);
      over = /** @type {const} */ (["now", "later"]).filter(
        (part) => h[part] > limit(from[part], room),
      );
    }
    return { name, base: b, head: h, room, over };
  });
}

/** Whether a row says anything new. */
export const changed = (/** @type {Row} */ r) =>
  r.base?.now !== r.head?.now || r.base?.later !== r.head?.later;

const signed = (/** @type {number} */ n) => (n > 0 ? `+${n}` : String(n));

/** "4100 B, +310 B (+8.2 %)", or a size without a base. */
function moved(
  /** @type {number | undefined} */ from,
  /** @type {number} */ to,
) {
  if (from === undefined) return `${to} B, new`;
  if (from === to) return `${to} B`;
  const share = from
    ? ` (${to > from ? "+" : ""}${(((to - from) / from) * 100).toFixed(1)} %)`
    : "";
  return `${to} B, ${signed(to - from)} B${share}`;
}

/** One row in words. */
export function rowText(/** @type {Row} */ r) {
  if (!r.head) return `${r.name}: gone`;
  const now = `at once ${moved(r.base?.now, r.head.now)}`;
  const later =
    r.head.later || r.base?.later
      ? `; on opening ${moved(r.base?.later, r.head.later)}`
      : "";
  return `${r.name}: ${now}${later}`;
}

/**
 * The files that make an entry larger, the largest growth first; empty where
 * nothing grew or a side was not measured by file.
 * @param {Row} r
 * @param {number} [most] how many to name
 */
export function grewText(r, most = 5) {
  const [was, is] = [r.base?.files, r.head?.files];
  if (!was || !is) return "";
  const grown = Object.entries(is)
    .map(([file, bytes]) => ({ file, by: bytes - (was[file] ?? 0) }))
    .filter(({ by }) => by > 0)
    .sort((a, b) => b.by - a.by);
  if (!grown.length) return "";
  const named = grown
    .slice(0, most)
    .map(({ file, by }) => `${file} +${by}${file in was ? "" : " (new here)"}`);
  const more = grown.length - named.length;
  return `grew, in characters before compression: ${named.join(", ")}${more ? `, and ${more} more` : ""}`;
}

/** What is over its room, in words; empty for a row within it. */
export const overText = (/** @type {Row} */ r) =>
  r.over
    .map((part) => {
      const from = heldAgainst(
        /** @type {Size} */ (r.base),
        /** @type {Size} */ (r.head),
      )[part];
      return `more than ${Math.round(r.room * 100)} % over its base ${part === "now" ? "at once" : /** @type {Size} */ (r.base).later === from ? "on opening" : 'on opening, with what left "at once"'} (${from} B, up to ${limit(from, r.room)} B without a reason)`;
    })
    .join(", ");

/** The commit the branch left origin/main at. */
const branchPoint = () =>
  execFileSync("git", ["merge-base", "HEAD", "origin/main"], {
    cwd: REPO,
    encoding: "utf8",
  }).trim();

async function main() {
  const { values } = parseArgs({
    options: {
      base: { type: "string" },
      only: { type: "string" },
      all: { type: "boolean", default: false },
    },
  });
  const base = values.base ?? branchPoint();
  const only = values.only?.split(",").map((s) => s.trim());
  const rows = compareSizes(
    await measureCommit(base, only),
    await measureTree(REPO, only),
  );
  const unknown = only?.filter((n) => !rows.some((r) => r.name === n)) ?? [];
  if (unknown.length) {
    console.error(
      `kit-entry-size: no entry ${unknown.join(", ")} (names as in \`popover\`, \`parse/iban\`, \`${FRAME_NAME}\`)`,
    );
    process.exit(2);
  }
  const shown = rows.filter((r) => values.all || only || changed(r));
  for (const r of shown)
    console.log(
      [rowText(r), overText(r), r.over.length || only ? grewText(r) : ""]
        .filter(Boolean)
        .join("\n  "),
    );
  const same = rows.length - rows.filter(changed).length;
  console.log(`${same} of ${rows.length} sizes are as at ${base.slice(0, 12)}`);
  const over = rows.filter((r) => r.over.length).map((r) => r.name);
  if (over.length)
    console.log(
      `\nThe pull request's text needs a reason for this growth, with a file it changes:\nSize: ${over.join(", ")}: <what grew, and why it has to>`,
    );
}

if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
)
  await main();
