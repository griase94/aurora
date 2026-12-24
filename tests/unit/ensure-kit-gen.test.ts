// @vitest-environment node
/**
 * The generated data a unit test reads belongs to the commit that is checked out:
 * `ensureKitGen` runs the generator on a fresh checkout, after a commit or a merge and after
 * a run it did not make, and leaves it alone otherwise.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileTempRoot } from "../_helpers/temp-root.js";
import { ensureKitGen } from "./helpers/ensure-kit-gen.js";

const TMP = fileTempRoot("ensure-kit-gen");
const DATA = "apps/docs/src/lib/kit/generated";

const env = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.invalid",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.invalid",
};
const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, { cwd, env, encoding: "utf8" });

function commit(root: string, component: string): void {
  writeFileSync(join(root, component), "");
  git(root, "add", component);
  git(root, "commit", "-q", "-m", component);
}

/** A checkout with one commit, and a generator that counts its runs. */
function checkout({ repository = true } = {}) {
  const root = mkdtempSync(join(TMP, "repo-"));
  if (repository) {
    git(root, "init", "-q", "-b", "main");
    commit(root, "button.svelte");
  }
  let runs = 0;
  const write = (rows: object[]) => {
    mkdirSync(join(root, DATA), { recursive: true });
    writeFileSync(join(root, DATA, "kit-components.json"), "[]");
    writeFileSync(join(root, DATA, "kit-status.json"), JSON.stringify(rows));
  };
  const runsAfter = () => {
    ensureKitGen(root, () => {
      runs += 1;
      write([{ guards: [] }]);
    });
    return runs;
  };
  return { root, write, runsAfter };
}

describe("ensureKitGen", () => {
  it("runs once on a fresh checkout", () => {
    const { runsAfter } = checkout();
    expect([runsAfter(), runsAfter()]).toEqual([1, 1]);
  });

  it("runs again when a commit came in, and once for it", () => {
    const { root, runsAfter } = checkout();
    runsAfter();
    commit(root, "avatar.svelte");
    expect([runsAfter(), runsAfter()]).toEqual([2, 2]);
  });

  it("runs again over data it did not write itself", () => {
    const { root, runsAfter } = checkout();
    runsAfter();
    utimesSync(join(root, DATA, "kit-components.json"), 1, 1);
    expect([runsAfter(), runsAfter()]).toEqual([2, 2]);
  });

  it("runs again after a public build, which leaves rows without guards", () => {
    const { write, runsAfter } = checkout();
    runsAfter();
    write([{ status: "stable" }]);
    expect([runsAfter(), runsAfter()]).toEqual([2, 2]);
  });

  it("runs once outside a git repository", () => {
    const { runsAfter } = checkout({ repository: false });
    expect([runsAfter(), runsAfter()]).toEqual([1, 1]);
  });
});
