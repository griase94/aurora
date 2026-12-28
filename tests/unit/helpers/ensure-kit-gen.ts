/**
 * Atlas reads every fact about a component from kit:gen's output
 * (apps/docs/src/lib/kit/generated/, gitignored). A test that reads that folder, or loads the
 * showcase, calls this first, so the fast lane gives the same answer everywhere:
 *
 * - on a fresh checkout and in CI's unit job, which do not run kit:gen;
 * - after a merge, a checkout or an edit, whose components older data does not know;
 * - after a public build in the same checkout, which leaves the public shape behind.
 *
 * Several test files may call it at once in parallel workers: a directory lock lets exactly one
 * run kit:gen while the others wait for it (10 s or more on a cold runner), then everyone sees
 * its output.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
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

/**
 * What kit:gen reads: a component's guards come from the tests, the examples
 * included, and some types from installed packages. It reads the git history
 * too, for a component's changelog; a commit alone does not count here.
 */
const INPUTS = [
  "packages",
  "apps",
  "scripts",
  "tests",
  "examples",
  "pnpm-lock.yaml",
];

/**
 * The files kit:gen reads, as they stand: path, time and size of each one git
 * does not ignore. Outside a git repository it is empty, and any data counts.
 */
function inputsOf(repo: string): string {
  let list: string;
  try {
    list = execFileSync(
      "git",
      ["ls-files", "-z", "-co", "--exclude-standard", "--", ...INPUTS],
      {
        cwd: repo,
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
        stdio: ["ignore", "pipe", "ignore"],
      },
    );
  } catch {
    return "";
  }
  const hash = createHash("sha256");
  for (const path of list.split("\0").filter(Boolean).sort()) {
    const file = statSync(join(repo, path), { throwIfNoEntry: false });
    hash.update(`${path}\0${file?.mtimeMs}\0${file?.size}\0`);
  }
  return hash.digest("hex");
}

export function ensureKitGen(
  repo: string,
  generate: () => void = () =>
    void execFileSync("pnpm", ["-s", "kit:gen"], {
      cwd: repo,
      stdio: "ignore",
    }),
): void {
  const cache = join(repo, "node_modules/.cache");
  const stamp = join(cache, "kit-gen-test.stamp");
  const lock = join(cache, "kit-gen-test.lock");
  const isCurrent = (inputs: string) =>
    isInternal(repo) &&
    existsSync(stamp) &&
    readFileSync(stamp, "utf8") === inputs;
  if (isCurrent(inputsOf(repo))) return;
  mkdirSync(cache, { recursive: true });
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
    // Read before the run: a file that changes during it makes the data old.
    const inputs = inputsOf(repo);
    if (!isCurrent(inputs)) {
      generate();
      writeFileSync(stamp, inputs);
    }
  } finally {
    rmSync(lock, { recursive: true, force: true });
  }
}
