/**
 * Atlas reads every fact about a component from kit:gen's output
 * (apps/docs/src/lib/kit/generated/, gitignored). A test that loads the showcase calls
 * this first, so the fast lane runs anywhere: on a fresh checkout and in CI's
 * unit-fast job, which does not run kit:gen, and after a public build in
 * the same checkout, which leaves the public shape behind, and after a commit or a merge,
 * whose components the data of the commit before does not know. Several test files may call it
 * at once in parallel workers: a directory lock lets exactly one run kit:gen
 * while the others wait for it (10 s or more on a cold runner), then everyone sees its output.
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { vi } from "vitest";

// The first test of a cold checkout waits for kit:gen, which reads every component, example and page: past the 5 s default on a loaded runner.
// The same wait happens inside a beforeAll, whose default hook timeout is 10 s: a run that waits for another worker's kit:gen failed there on a cold runner.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 120_000 });

const sleep = (ms: number) =>
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/**
 * Whether generated/ holds the internal generation. A public one (KIT_PUBLIC=1,
 * run by `site:atlas` in the same checkout) writes stand-in status rows
 * without `guards`, which the ladder tests read: then kit:gen runs again.
 */
function isInternal(repo: string): boolean {
  const generated = join(repo, "apps/docs/src/lib/kit/generated");
  if (!existsSync(join(generated, "kit-components.json"))) return false;
  try {
    const rows = JSON.parse(
      readFileSync(join(generated, "kit-status.json"), "utf8"),
    ) as { guards?: unknown }[];
    return rows.length === 0 || Array.isArray(rows[0]?.guards);
  } catch {
    return false;
  }
}

const stampFile = (repo: string) =>
  join(repo, "node_modules/.cache/kit-gen-test.stamp");

/**
 * What the data in generated/ was made from: the commit's tree, and the time the data was
 * written, so a kit:gen run by hand on another commit is not taken for this one's.
 * Outside a git checkout the tree is empty and only the data's shape decides.
 */
function stampOf(repo: string): string {
  let tree = "";
  try {
    tree = execFileSync("git", ["rev-parse", "HEAD^{tree}"], {
      cwd: repo,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    // No repository, or none with a commit.
  }
  const data = join(
    repo,
    "apps/docs/src/lib/kit/generated/kit-components.json",
  );
  return `${tree} ${statSync(data, { throwIfNoEntry: false })?.mtimeMs ?? 0}`;
}

/**
 * Whether the data belongs to the commit that is checked out. Without this a merge that
 * brings a component in fails here and passes in CI, which starts with no data. An edit
 * that is not committed does not count: run `pnpm kit:gen` for it.
 */
function isCurrent(repo: string): boolean {
  if (!isInternal(repo)) return false;
  const stamp = stampFile(repo);
  return existsSync(stamp) && readFileSync(stamp, "utf8") === stampOf(repo);
}

export function ensureKitGen(
  repo: string,
  generate: () => void = () =>
    void execFileSync("pnpm", ["-s", "kit:gen"], {
      cwd: repo,
      stdio: "ignore",
    }),
): void {
  if (isCurrent(repo)) return;
  const lock = join(repo, "node_modules/.cache/kit-gen-test.lock");
  mkdirSync(join(repo, "node_modules/.cache"), { recursive: true });
  const until = Date.now() + 120_000;
  for (;;) {
    try {
      mkdirSync(lock);
      break;
    } catch {
      // A lock older than two minutes belongs to a run that died.
      // The holder may remove the lock between mkdirSync and statSync.
      const mtime =
        statSync(lock, { throwIfNoEntry: false })?.mtimeMs ?? Date.now();
      if (Date.now() - mtime > 120_000)
        rmSync(lock, { recursive: true, force: true });
      if (Date.now() > until) throw new Error(`kit:gen lock held: ${lock}`);
      sleep(200);
    }
  }
  try {
    if (!isCurrent(repo)) {
      generate();
      writeFileSync(stampFile(repo), stampOf(repo));
    }
  } finally {
    rmSync(lock, { recursive: true, force: true });
  }
}

/**
 * Wait until no worker is running kit:gen: a test that reads generated/ as a
 * whole (a folder listing) must not read it while another worker's run is
 * rewriting it file by file.
 */
export function waitForKitGen(repo: string): void {
  const lock = join(repo, "node_modules/.cache/kit-gen-test.lock");
  const until = Date.now() + 120_000;
  while (existsSync(lock) && Date.now() < until) sleep(200);
}
