#!/usr/bin/env node
/**
 * Builds and packs every workspace package, then checks the tarballs: what a
 * consumer would install, not what the repo holds.
 *
 *   pnpm aurora:pack              build, pack, check; tarballs are removed
 *   pnpm aurora:pack --out DIR    also leave the tarballs in DIR (CI uploads
 *                                 them; the release attaches them)
 *
 * Per package:
 *  1. `pnpm build` (when the package has a build script) writes `dist/`;
 *  2. `pnpm pack` writes the tarball; pnpm swaps in `publishConfig.exports`,
 *     so the tarball's `exports` name `dist/` while the repo's name `src/`;
 *  3. the repository's THIRD_PARTY_NOTICES.md is added to the tarball's root
 *     (a package's `files` field keeps root files other than its manifest,
 *     LICENSE and README out, so it is appended to the packed tarball as one more entry,
 *     in the header style pnpm writes; pnpm's own entries stay as packed);
 *  4. the tarball is checked: every exported file present, every export
 *     inside `dist/`, no test or story inside, the repository's LICENSE and
 *     THIRD_PARTY_NOTICES.md at the package root byte for byte, publint
 *     (strict) and attw (ESM only).
 *
 * The package that ships the upgrading skill gets its upgrade notes
 * (`packages/svelte/upgrade-notes/`, scripts/upgrade-notes.mjs) written into
 * the marker region of its known-changes.md just before `pnpm pack`; the
 * file's original bytes are put back right after, and by the same cleanup
 * when a step fails or the run is stopped.
 *
 * pnpm copies the root LICENSE into a tarball only when no packed file looks
 * like a licence, and a font's LICENSE.txt does. So the pack copies the root
 * LICENSE into each package directory that has none before packing and
 * removes it again afterwards, also when a step fails or the run is stopped.
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { gunzipSync, gzipSync } from "node:zlib";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { REPO, listPackages, tarballName } from "./lib/packages.mjs";
import {
  KNOWN_CHANGES,
  fillRegion,
  ENTRIES,
  upgradeNotesText,
} from "./upgrade-notes.mjs";

// The kit's attw policy for an ESM-only Svelte library (attwCounts in
// scripts/aurora-pack.mjs, which documents each kind it does not count):
// the release passes exactly what the kit's own pack check passes.
// Written by the import from the kit's repository.
const KIT_PACK = "./aurora-pack.mjs";
/** @type {{ attwCounts: (problem: Record<string, any>, stylesheets?: ReadonlySet<string>) => boolean, stylesheetSubpaths: (exports: Record<string, unknown>) => Set<string>, writeAgentIndex: (scratch: string) => string[], packedTypeLeaks: (cwd: string, name: string) => string[] }} */
const kitPolicy = await import(KIT_PACK);

/** The licence every tarball carries at its root. */
const LICENSE = join(REPO, "LICENSE");

/** The notices every tarball carries at its root (MIT and OFL ask for them). */
const NOTICES_NAME = "THIRD_PARTY_NOTICES.md";
const NOTICES = join(REPO, NOTICES_NAME);

/** The repository files every tarball carries at its root, byte for byte. */
export const ROOT_FILES = /** @type {const} */ (["LICENSE", NOTICES_NAME]);

/** Files a consumer never needs: they stay in the repo. */
const NOT_SHIPPED = /\.(test|spec|stories)\.|\.mdx$/;

/**
 * @param {string} cmd
 * @param {string[]} args
 * @param {string} cwd
 */
function run(cmd, args, cwd) {
  return execFileSync(cmd, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
  });
}

/** Every file path an exports map names. */
export function exportedFiles(/** @type {unknown} */ exports) {
  /** @type {string[]} */
  const out = [];
  const walk = (/** @type {unknown} */ v) => {
    if (typeof v === "string") out.push(v);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(exports);
  return [...new Set(out)];
}

/**
 * The problems of one tarball's file list.
 * @param {string[]} files paths inside the tarball (`package/…`)
 * @param {Record<string, unknown>} manifest the packed package.json
 */
export function contentProblems(files, manifest) {
  const inside = new Set(files.map((f) => f.replace(/^package\//, "")));
  const problems = [];
  for (const f of ROOT_FILES)
    if (!inside.has(f)) problems.push(`ships no ${f} at its root`);
  for (const f of inside)
    if (NOT_SHIPPED.test(f))
      problems.push(`ships ${f}, which is not for consumers`);
  // A font's licence travels with it (THIRD_PARTY_NOTICES.md).
  const fontDirs = new Set(
    [...inside]
      .filter((f) => /\.(woff2?|ttf|otf)$/.test(f))
      .map((f) => f.slice(0, f.lastIndexOf("/") + 1)),
  );
  for (const dir of fontDirs)
    if (!inside.has(`${dir}LICENSE.txt`))
      problems.push(`ships fonts in ${dir} without LICENSE.txt beside them`);
  const targets = exportedFiles(manifest["exports"] ?? {});
  if (!targets.length) problems.push("has no exports map");
  for (const target of targets) {
    const path = target.replace(/^\.\//, "");
    if (path.includes("*")) {
      const re = new RegExp(
        `^${path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]+")}$`,
      );
      if (![...inside].some((f) => re.test(f)))
        problems.push(`exports ${target}, which matches no file`);
    } else if (!inside.has(path))
      problems.push(`exports ${target}, which is missing`);
    if (target !== "./package.json" && !target.startsWith("./dist/"))
      problems.push(
        `exports ${target} outside dist/: publishConfig.exports was not applied`,
      );
  }
  return problems;
}

/**
 * Whether a root file of a tarball is the repository's, byte for byte.
 * @param {string} file e.g. `LICENSE`
 * @param {Buffer | null} packed the tarball's `package/<file>`, or null
 * @param {Buffer} root the repository's file
 * @returns {string | null} the problem, or null
 */
export function rootFileProblem(file, packed, root) {
  if (!packed) return `ships no ${file} at its root`;
  return packed.equals(root)
    ? null
    : `ships a ${file} that differs from the repository's`;
}

/**
 * Appends one regular file to a gzipped tar archive. The archive's own
 * entries keep their bytes; the new header copies the first entry's mode,
 * owner and time fields, so it looks like the entries pnpm wrote.
 * @param {Buffer} tgz the gzipped archive
 * @param {string} name the path inside the archive (at most 100 bytes)
 * @param {Buffer} data the file's content
 * @returns {Buffer} the new gzipped archive
 */
export function appendTarEntry(tgz, name, data) {
  const tar = gunzipSync(tgz);
  if (Buffer.byteLength(name) > 100) throw new Error(`${name}: name too long`);
  const block = 512;
  const isZero = (/** @type {number} */ at) =>
    tar.subarray(at, at + block).every((b) => b === 0);
  // The end of the last entry: walk the headers until the zero blocks.
  let end = 0;
  while (end + block <= tar.length && !isZero(end)) {
    const size = parseInt(
      tar
        .subarray(end + 124, end + 136)
        .toString("latin1")
        .replace(/[\0 ]+$/, ""),
      8,
    );
    if (!Number.isFinite(size)) throw new Error("not a tar archive");
    end += block + Math.ceil(size / block) * block;
  }
  if (end === 0) throw new Error("an empty tar archive has no header to copy");
  const header = Buffer.alloc(block);
  tar.copy(header, 0, 0, block);
  header.fill(0, 0, 100);
  header.write(name, 0, "utf8");
  header.write(`${data.length.toString(8).padStart(11, "0")} `, 124, "latin1");
  header.write("0", 156, "latin1");
  header.fill(0, 157, 257); // no link name
  header.fill(0, 345, 500); // no prefix
  header.fill(0x20, 148, 156);
  let sum = 0;
  for (const b of header) sum += b;
  header.write(`${sum.toString(8).padStart(6, "0")}\0 `, 148, "latin1");
  const body = Buffer.alloc(Math.ceil(data.length / block) * block);
  data.copy(body);
  return gzipSync(
    Buffer.concat([
      tar.subarray(0, end),
      header,
      body,
      Buffer.alloc(2 * block),
    ]),
  );
}

/**
 * Copies the repository's LICENSE into a package directory that has none.
 * @param {string} dir the package directory
 * @param {string} [source] the licence file
 * @returns {string | null} the file it wrote (for `removeLicence`), or null
 *   when the package has its own
 */
export function placeLicence(dir, source = LICENSE) {
  const target = join(dir, "LICENSE");
  if (existsSync(target)) return null;
  copyFileSync(source, target);
  return target;
}

/** attw's report for one tarball, as problem lines (ESM-only profile). */
function attw(/** @type {string} */ tgz) {
  const sheets = kitPolicy.stylesheetSubpaths(
    JSON.parse(run("tar", ["-xzOf", tgz, "package/package.json"], REPO))
      .exports ?? {},
  );
  // Through a file: attw exits 1 on any finding and cuts a long report short
  // when it writes to a pipe. The report decides, not the exit code.
  const file = `${tgz}.attw.json`;
  try {
    execFileSync(
      "sh",
      [
        "-c",
        'pnpm exec attw "$1" --profile esm-only --format json > "$2"',
        "attw",
        tgz,
        file,
      ],
      { cwd: REPO, stdio: ["ignore", "ignore", "pipe"] },
    );
  } catch {
    // Read the report below.
  }
  const text = existsSync(file) ? readFileSync(file, "utf8") : "";
  rmSync(file, { force: true });
  /** @type {{ analysis?: { problems?: Record<string, any>[] } }} */
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    return [`attw printed no report: ${text.slice(0, 400)}`];
  }
  return (json.analysis?.problems ?? [])
    .filter((p) => kitPolicy.attwCounts(p, sheets))
    .map((p) => `${p["kind"]} (${p["resolutionKind"]}): ${p["entrypoint"]}`);
}

/**
 * Empties an output directory of earlier packs (tarballs, SHA256SUMS), so a
 * renamed or removed package leaves no stale tarball for the smoke to install.
 * Other files stay.
 * @param {string} dir
 * @returns {string[]} the files removed
 */
export function clearPacks(dir) {
  const removed = readdirSync(dir).filter(
    (f) => f.endsWith(".tgz") || f === "SHA256SUMS",
  );
  for (const f of removed) rmSync(join(dir, f), { force: true });
  return removed;
}

/**
 * One cleanup for the end of a run, the process's exit and a signal: it runs
 * each step at most once, and every step even when an earlier one throws.
 * @param {(() => void)[]} steps
 * @returns {() => void}
 */
export function cleanupOnce(steps) {
  let done = false;
  return () => {
    if (done) return;
    done = true;
    for (const step of steps) {
      try {
        step();
      } catch (e) {
        console.error(`aurora:pack: cleanup: ${String(e)}`);
      }
    }
  };
}

function main() {
  const i = process.argv.indexOf("--out");
  const keepDir = i > 0 ? resolve(String(process.argv[i + 1])) : null;
  const out = keepDir ?? mkdtempSync(join(tmpdir(), "aurora-pack-"));
  mkdirSync(out, { recursive: true });
  for (const f of clearPacks(out)) console.log(`aurora:pack: removed old ${f}`);
  const packages = listPackages();
  // The kit's public agent index (kit.json, llms.txt), as kit:pack packs it
  const agentScratch = mkdtempSync(join(tmpdir(), "aurora-agent-index-"));
  /** @type {string[]} */
  let agentFiles = [];
  /** @type {Set<string>} the licence copies this run placed */
  const placed = new Set();
  /** @type {Map<string, Buffer>} files the run filled, with their original bytes */
  const filled = new Map();
  const restoreFilled = () => {
    for (const [f, bytes] of filled) writeFileSync(f, bytes);
    filled.clear();
  };
  // Everything the run writes into the repository or a temporary directory:
  // the filled upgrade notes, the licence copies, each package's dist/, the agent index and the
  // scratch directories. The same steps run at the end of the run, on exit
  // and on a signal, so a stopped run leaves nothing behind either: a stop
  // of the whole process group (Ctrl-C, a cancelled CI job) ends the running
  // step, whose error reaches the `finally` below, and the signal's handler
  // exits with 1 after the same cleanup.
  const cleanup = cleanupOnce([
    restoreFilled,
    () => {
      for (const f of placed) rmSync(f, { force: true });
      placed.clear();
    },
    () => {
      if (!keepDir) rmSync(out, { recursive: true, force: true });
    },
    () => {
      for (const pkg of packages)
        rmSync(join(REPO, pkg.dir, "dist"), { recursive: true, force: true });
    },
    () => {
      for (const f of agentFiles) rmSync(f, { force: true });
    },
    () => rmSync(agentScratch, { recursive: true, force: true }),
  ]);
  process.on("exit", cleanup);
  for (const signal of /** @type {const} */ (["SIGINT", "SIGTERM", "SIGHUP"]))
    process.on(signal, () => {
      cleanup();
      process.exit(1);
    });
  agentFiles = kitPolicy.writeAgentIndex(agentScratch);
  if (!packages.length) {
    console.error("aurora:pack: no packages under packages/");
    process.exit(1);
  }
  const rootNotices = readFileSync(NOTICES);
  /** @type {Record<string, Buffer>} */
  const rootFiles = {
    LICENSE: readFileSync(LICENSE),
    [NOTICES_NAME]: rootNotices,
  };
  let failed = 0;
  try {
    for (const pkg of packages) {
      const cwd = join(REPO, pkg.dir);
      const name = String(pkg.manifest["name"]);
      rmSync(join(cwd, "dist"), { recursive: true, force: true });
      if (pkg.manifest["scripts"]?.["build"]) run("pnpm", ["-s", "build"], cwd);
      const copy = placeLicence(cwd);
      if (copy) placed.add(copy);
      const notesFile = join(cwd, KNOWN_CHANGES);
      if (existsSync(notesFile)) {
        const original = readFileSync(notesFile);
        const notes = upgradeNotesText();
        if (notes.note)
          console.log(`aurora:pack: upgrade notes: ${notes.note}`);
        filled.set(notesFile, original);
        writeFileSync(
          notesFile,
          fillRegion(original.toString("utf8"), notes.text),
        );
        const entriesFile = join(cwd, ENTRIES);
        filled.set(entriesFile, readFileSync(entriesFile));
        writeFileSync(entriesFile, notes.entries);
        console.log(
          `aurora:pack: upgrade notes: ${notes.fragments} fragment(s) in ${notes.versions} version(s)`,
        );
      }
      run("pnpm", ["pack", "--pack-destination", out], cwd);
      restoreFilled();
      const tgz = join(out, tarballName(name, String(pkg.manifest["version"])));
      const notices = `package/${NOTICES_NAME}`;
      if (!run("tar", ["-tzf", tgz], out).split("\n").includes(notices))
        writeFileSync(
          tgz,
          appendTarEntry(readFileSync(tgz), notices, rootNotices),
        );
      const files = run("tar", ["-tzf", tgz], out).split("\n").filter(Boolean);
      const manifest = JSON.parse(
        run("tar", ["-xzOf", tgz, "package/package.json"], out),
      );
      const problems = contentProblems(files, manifest);
      // A dependency's types in a packed declaration (the allow list only shrinks)
      problems.push(...kitPolicy.packedTypeLeaks(cwd, name));
      for (const f of ROOT_FILES) {
        if (!files.includes(`package/${f}`)) continue;
        const problem = rootFileProblem(
          f,
          execFileSync("tar", ["-xzOf", tgz, `package/${f}`], { cwd: out }),
          /** @type {Buffer} */ (rootFiles[f]),
        );
        if (problem) problems.push(problem);
      }
      for (const p of problems) console.error(`${name}: ${p}`);
      failed += problems.length;
      try {
        // publint packs with pnpm itself, so it reads the same manifest.
        const report = run(
          "pnpm",
          ["exec", "publint", "--strict", "--pack", "pnpm"],
          cwd,
        ).trim();
        if (report) console.log(report);
      } catch (e) {
        failed += 1;
        const err = /** @type {{ stdout?: string, stderr?: string }} */ (e);
        console.error(
          `${name}: publint\n${err.stdout ?? ""}${err.stderr ?? ""}`,
        );
      }
      const report = attw(tgz);
      for (const p of report) console.error(`${name}: attw: ${p}`);
      failed += report.length;
      console.log(
        `${name}: ${files.length} files packed${problems.length + report.length ? "" : ", contents, licence, notices, publint and attw clean"}`,
      );
      if (copy) {
        rmSync(copy, { force: true });
        placed.delete(copy);
      }
    }
  } finally {
    cleanup();
  }
  if (failed) {
    console.error(`aurora:pack: ${failed} problem(s)`);
    process.exit(1);
  }
  console.log(
    `aurora:pack: ${packages.length} package(s) pass${keepDir ? `; tarballs in ${keepDir}` : ""}`,
  );
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main();
