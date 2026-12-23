#!/usr/bin/env node
/**
 * The size budgets of "base plus these heads" in one local run, before a
 * merge train spends a CI run on it: pull requests that each fit their budget
 * can be over it together.
 *
 *   node scripts/train-budgets.mjs [--base <ref>] [--atlas] [--keep] [--fetch] <ref>…
 *
 * It merges each ref, in the order given, into a temporary detached worktree
 * of the base (default `origin/main`), installs there and runs that tree's
 * own `scripts/kit-entry-size.mjs --check`; `--atlas` also builds Atlas and
 * checks its budgets. A ref that conflicts is reported and left out. The
 * caller's checkout is not touched. Nothing is fetched without `--fetch`.
 * `--keep` leaves the worktree and prints its path.
 *
 * Exit code: 0 all refs merged and within budget, 1 a budget check failed,
 * 3 within budget but a ref was left out, 2 the run itself failed.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = fileURLToPath(new URL("..", import.meta.url));

export const USAGE =
  "usage: node scripts/train-budgets.mjs [--base <ref>] [--atlas] [--keep] [--fetch] <ref>…";

/** An entry this close to its budget (a share of the budget) is listed. */
export const NEAR = 0.01;

/**
 * @typedef {{ base: string, atlas: boolean, keep: boolean, fetch: boolean, refs: string[] }} Options
 * @typedef {{ specifier: string, bytes: number, budget: number | null }} Row
 * @typedef {{ ref: string, files: string[], detail: string }} Conflict
 * @typedef {{ base: string, merged: string[], conflicts: Conflict[], rows: Row[], checkStatus: number, checkErrors: string, atlas: { ok: boolean, lines: string[] } | null }} Result
 */

/**
 * @param {readonly string[]} args
 * @returns {Options}
 */
export function parseArgs(args) {
  /** @type {Options} */
  const o = {
    base: "origin/main",
    atlas: false,
    keep: false,
    fetch: false,
    refs: [],
  };
  for (let i = 0; i < args.length; i++) {
    const a = /** @type {string} */ (args[i]);
    if (a === "--atlas") o.atlas = true;
    else if (a === "--keep") o.keep = true;
    else if (a === "--fetch") o.fetch = true;
    else if (a === "--base") {
      const v = args[++i];
      if (v === undefined || v.startsWith("-"))
        throw new Error("--base needs a ref");
      o.base = v;
    } else if (a === "--")
      continue; // `pnpm train:budgets -- <ref>`
    else if (a.startsWith("-")) throw new Error(`unknown option ${a}`);
    else o.refs.push(a);
  }
  if (!o.refs.length) throw new Error("no ref to merge");
  return o;
}

const ROW =
  /^(\S+)\s+(\d+) B {2}budget (?:(-)|(\d+)(?: \+ raises (\d+) \(.*\))?)$/;

/**
 * The rows `kit-entry-size.mjs` prints; other lines are skipped. A budget is
 * the base plus the raises, null for an entry without a budget file.
 * @param {string} output
 * @returns {Row[]}
 */
export function parseRows(output) {
  /** @type {Row[]} */
  const rows = [];
  for (const line of output.split("\n")) {
    const m = ROW.exec(line.trimEnd());
    if (!m) continue;
    rows.push({
      specifier: /** @type {string} */ (m[1]),
      bytes: Number(m[2]),
      budget: m[3] ? null : Number(m[4]) + Number(m[5] ?? 0),
    });
  }
  return rows;
}

/**
 * The entries to list: over budget, without one, or within `NEAR` of it; the
 * least headroom first.
 * @param {Row[]} rows
 */
export function pickRows(rows) {
  const room = (/** @type {Row} */ r) =>
    r.budget === null ? -Infinity : r.budget - r.bytes;
  return rows
    .filter((r) => r.budget === null || room(r) <= r.budget * NEAR)
    .sort((a, b) => room(a) - room(b));
}

/** @param {Result} r */
export function exitCode(r) {
  const over = r.rows.some((x) => x.budget !== null && x.bytes > x.budget);
  if (over || r.checkStatus !== 0 || r.atlas?.ok === false) return 1;
  return r.conflicts.length ? 3 : 0;
}

/**
 * @param {Result} r
 * @returns {string}
 */
export function summary(r) {
  const out = [`base ${r.base}, merged: ${r.merged.join(", ") || "nothing"}`];
  for (const c of r.conflicts)
    out.push(
      `NOT MERGED, not measured: ${c.ref}: ${c.files.length ? `conflicts in ${c.files.join(", ")}` : c.detail}`,
    );
  const picked = pickRows(r.rows);
  const over = picked.filter((x) => x.budget !== null && x.bytes > x.budget);
  out.push(
    `entry budgets: ${r.rows.length} measured, ${over.length} over, ${picked.length - over.length} within ${NEAR * 100} % or without a budget`,
  );
  for (const x of picked)
    out.push(
      x.budget === null
        ? `  ${x.specifier}: ${x.bytes} B, no budget`
        : `  ${x.bytes > x.budget ? "OVER " : ""}${x.specifier}: ${x.bytes} B of ${x.budget} B, headroom ${x.budget - x.bytes} B`,
    );
  // The check also fails for what no row shows: a bad raise, a stale budget.
  if (r.checkStatus !== 0) {
    out.push(`kit-entry-size --check failed (exit ${r.checkStatus}):`);
    for (const line of r.checkErrors.split("\n"))
      if (line.trim()) out.push(`  ${line}`);
  }
  if (r.atlas) {
    out.push(`atlas budgets: ${r.atlas.ok ? "ok" : "FAILED"}`);
    for (const line of r.atlas.lines) out.push(`  ${line}`);
  }
  const code = exitCode(r);
  out.push(
    code === 0
      ? "result: within budget"
      : code === 3
        ? "result: within budget, but not every ref was measured"
        : "result: FAILED",
  );
  return out.join("\n");
}

// ---------------------------------------------------------------------------
// git and pnpm

/** NODE_ENV unset: the measuring steps must not depend on the caller's. */
function childEnv() {
  const env = { ...process.env };
  delete env.NODE_ENV;
  return env;
}

/**
 * @param {string} cwd
 * @param {string} cmd
 * @param {string[]} args
 * @param {{ show?: boolean }} [o] show: the output goes to stderr as it comes
 */
function run(cwd, cmd, args, { show = false } = {}) {
  const r = spawnSync(cmd, args, {
    cwd,
    env: childEnv(),
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: show ? ["ignore", 2, 2] : ["ignore", "pipe", "pipe"],
  });
  if (r.error) throw r.error;
  if (r.signal) throw new Error(`${cmd} ${args[0]}: stopped by ${r.signal}`);
  return {
    status: r.status ?? 1,
    stdout: r.stdout ?? "",
    stderr: r.stderr ?? "",
  };
}

/** `run` that must succeed. */
function must(
  /** @type {string} */ cwd,
  /** @type {string} */ cmd,
  /** @type {string[]} */ args,
  /** @type {{ show?: boolean }} */ o = {},
) {
  const r = run(cwd, cmd, args, o);
  if (r.status !== 0)
    throw new Error(
      `${cmd} ${args.join(" ")}: exit ${r.status}\n${r.stderr.trim()}`,
    );
  return r.stdout.trim();
}

/** The commit a ref names in the caller's clone. */
function commit(/** @type {string} */ ref) {
  const r = run(REPO, "git", [
    "rev-parse",
    "--verify",
    "--quiet",
    "--end-of-options",
    `${ref}^{commit}`,
  ]);
  if (r.status !== 0)
    throw new Error(`unknown ref ${ref} (--fetch updates the clone)`);
  return r.stdout.trim();
}

/**
 * Merges one commit; a merge that fails is aborted.
 * @returns {Conflict | null}
 */
function merge(
  /** @type {string} */ tree,
  /** @type {string} */ ref,
  /** @type {string} */ sha,
) {
  const r = run(tree, "git", [
    "-c",
    "rerere.enabled=false",
    "merge",
    "--no-ff",
    "--no-edit",
    "--no-verify",
    "--no-gpg-sign",
    sha,
  ]);
  if (r.status === 0) return null;
  const files = must(tree, "git", ["diff", "--name-only", "--diff-filter=U"])
    .split("\n")
    .filter(Boolean);
  run(tree, "git", ["merge", "--abort"]);
  return { ref, files, detail: (r.stderr || r.stdout).trim() };
}

/** Atlas's two builds and its budget script. */
function measureAtlas(/** @type {string} */ tree) {
  for (const script of ["kit:showcase:build", "kit:showcase:single"]) {
    const r = run(tree, "pnpm", [script], { show: true });
    if (r.status !== 0)
      return { ok: false, lines: [`pnpm ${script}: exit ${r.status}`] };
  }
  const r = run(tree, "pnpm", ["kit:showcase:budgets"]);
  const lines = `${r.stdout}\n${r.stderr}`
    .split("\n")
    .filter((l) => /^[✓✗·]/.test(l));
  return {
    ok: r.status === 0,
    lines: lines.length ? lines : [r.stderr.trim()],
  };
}

/** Removes the worktree this run made, build output and all. */
function remove(
  /** @type {string} */ dir,
  /** @type {string} */ tree,
  /** @type {boolean} */ added,
) {
  if (added) {
    const args = ["worktree", "remove", tree];
    if (run(REPO, "git", args).status !== 0) {
      // A build may rewrite tracked files; they are this run's own.
      run(tree, "git", ["checkout", "--quiet", "--", "."]);
      run(tree, "git", ["clean", "--quiet", "-fd"]);
      const r = run(REPO, "git", args);
      if (r.status !== 0) {
        console.error(`train-budgets: ${tree} stays: ${r.stderr.trim()}`);
        return;
      }
    }
  }
  rmdirSync(dir);
}

/**
 * @param {Options} o
 * @returns {Result}
 */
function measure(o) {
  if (o.fetch) must(REPO, "git", ["fetch", "--quiet", "origin"]);
  const base = commit(o.base);
  const heads = o.refs.map((ref) => ({ ref, sha: commit(ref) }));
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "train-budgets-")));
  const tree = join(dir, "tree");
  let added = false;
  try {
    must(REPO, "git", ["worktree", "add", "--quiet", "--detach", tree, base]);
    added = true;
    /** @type {string[]} */
    const merged = [];
    /** @type {Conflict[]} */
    const conflicts = [];
    for (const { ref, sha } of heads) {
      const conflict = merge(tree, ref, sha);
      if (conflict) conflicts.push(conflict);
      else merged.push(ref);
    }
    must(tree, "pnpm", ["install", "--frozen-lockfile", "--prefer-offline"], {
      show: true,
    });
    const check = run(tree, process.execPath, [
      "scripts/kit-entry-size.mjs",
      "--check",
    ]);
    const rows = parseRows(check.stdout);
    if (!rows.length)
      throw new Error(
        `kit-entry-size printed no row (exit ${check.status})\n${check.stderr.trim()}`,
      );
    return {
      base: `${o.base} (${base.slice(0, 8)})`,
      merged,
      conflicts,
      rows,
      checkStatus: check.status,
      checkErrors: check.stderr,
      atlas: o.atlas ? measureAtlas(tree) : null,
    };
  } finally {
    if (o.keep && added) console.log(`worktree kept: ${tree}`);
    else remove(dir, tree, added);
  }
}

function main() {
  /** @type {Options} */
  let o;
  try {
    o = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`train-budgets: ${/** @type {Error} */ (e).message}`);
    console.error(USAGE);
    process.exit(2);
  }
  // A Ctrl-C stops the child, which throws; the worktree is still removed.
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"])
    process.on(signal, () => {});
  try {
    const result = measure(o);
    console.log(summary(result));
    process.exitCode = exitCode(result);
  } catch (e) {
    console.error(`train-budgets: ${/** @type {Error} */ (e).message}`);
    process.exitCode = 2;
  }
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
)
  main();
