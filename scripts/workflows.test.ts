/**
 * Workflow guards. No job enables a package-manager cache (setup-node or
 * pnpm/action-setup) while its install step can be skipped. The failure it prevents: a push to main
 * that plans no release skipped the install, the pnpm store never existed, and
 * setup-node's post step failed the run. And a release run of a push releases
 * main's tip itself.
 */
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";
import { REPO } from "./lib/packages.mjs";
import {
  checkWorkflowText,
  checkWorkflows,
  workflowFiles,
} from "./lib/workflows.mjs";

const SETUP =
  "actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0";

const PNPM =
  "pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6.1.1";

const job = (steps: string) => `
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
${steps}
`;

describe("the repository's workflows", () => {
  it("are found", () => {
    expect(workflowFiles(REPO).length).toBeGreaterThan(0);
  });

  it("never cache a package manager behind a skippable install", () => {
    expect(checkWorkflows(REPO)).toEqual([]);
  });
});

// The release of a batch of merges: a push's run releases main's tip as it is
// after the wait, so no commit depends on the run of a later push.
describe("the commit a release run releases", () => {
  type Step = {
    id?: string;
    name?: string;
    run?: string;
    env?: Record<string, string>;
  };
  const load = (file: string) =>
    parseYaml(readFileSync(join(REPO, ".github/workflows", file), "utf8"));
  const build = load("release-build.yml");
  const steps = build.jobs.build.steps as Step[];
  const head = steps.find((s) => s.id === "head")!;

  /** A clone of a repository whose main has moved on since, and the step run in it. */
  const inClone = (mainTip: string, moved: boolean) => {
    const dir = mkdtempSync(join(tmpdir(), "release-head-"));
    const git = (cwd: string, ...args: string[]) => {
      const r = spawnSync(
        "git",
        ["-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args],
        { cwd, encoding: "utf8" },
      );
      expect(r.status, r.stderr).toBe(0);
      return r.stdout.trim();
    };
    try {
      const origin = join(dir, "origin");
      const clone = join(dir, "clone");
      const output = join(dir, "output");
      mkdirSync(origin);
      git(origin, "init", "--quiet", "--initial-branch=main");
      git(origin, "commit", "--quiet", "--allow-empty", "-m", "first");
      const first = git(origin, "rev-parse", "HEAD");
      git(dir, "clone", "--quiet", origin, clone);
      git(clone, "checkout", "--quiet", "--detach", first);
      if (moved)
        git(origin, "commit", "--quiet", "--allow-empty", "-m", "second");
      const tip = git(origin, "rev-parse", "HEAD");
      writeFileSync(output, "");
      const r = spawnSync("bash", ["-e", "-c", head.run!], {
        cwd: clone,
        env: {
          ...process.env,
          HEAD_SHA: first,
          MAIN_TIP: mainTip,
          WAIT_SECONDS: "0",
          GITHUB_OUTPUT: output,
        },
        encoding: "utf8",
      });
      expect(r.status, r.stderr).toBe(0);
      return {
        first,
        tip,
        output: readFileSync(output, "utf8"),
        checkedOut: git(clone, "rev-parse", "HEAD"),
      };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };

  it("is main's tip after the wait when main moved on, and that tree is checked out", () => {
    const r = inClone("true", true);
    expect(r.tip).not.toBe(r.first);
    expect(r.output).toBe(`sha=${r.tip}\n`);
    expect(r.checkedOut).toBe(r.tip);
  });

  it("is the push's own commit when main stands still", () => {
    const r = inClone("true", false);
    expect(r.output).toBe(`sha=${r.first}\n`);
    expect(r.checkedOut).toBe(r.first);
  });

  it("is the run's own commit for a dry run or a run by hand", () => {
    const r = inClone("false", true);
    expect(r.output).toBe(`sha=${r.first}\n`);
    expect(r.checkedOut).toBe(r.first);
    expect(head.env?.["MAIN_TIP"]).toBe(
      "${{ !inputs.dry_run && github.event_name == 'push' }}",
    );
  });

  it("is the one the plan, the pull request list and the tag use", () => {
    const at = steps.indexOf(head);
    const later = steps
      .slice(at + 1)
      .filter((s) => s.env && "HEAD_SHA" in s.env);
    expect(later.map((s) => s.name)).toEqual([
      "Merged pull requests since the last release",
      "Plan",
    ]);
    for (const s of later)
      expect(s.env!["HEAD_SHA"], s.name).toBe("${{ steps.head.outputs.sha }}");
    expect(build.jobs.build.outputs.sha).toBe("${{ steps.head.outputs.sha }}");
    expect(build.on.workflow_call.outputs.sha.value).toBe(
      "${{ jobs.build.outputs.sha }}",
    );
    const publish = load("release.yml").jobs.publish.steps as Step[];
    const create = publish.find((s) => s.run?.includes("gh release create"))!;
    expect(create.env?.["HEAD_SHA"]).toBe("${{ needs.build.outputs.sha }}");
    expect(create.run).toContain('--target "$HEAD_SHA"');
  });

  it("waits before it reads main's tip", () => {
    expect(Number(head.env?.["WAIT_SECONDS"])).toBeGreaterThanOrEqual(60);
  });

  it("keeps a run that releases nothing out of the release runs' group, where it would replace a pending one", () => {
    expect(load("release.yml").concurrency).toEqual({
      group:
        "${{ inputs.npm_tag && 'release-npm' || github.ref != 'refs/heads/main' && 'release-refused' || 'release' }}",
      "cancel-in-progress": false,
    });
  });
});

describe("finding files", () => {
  it("includes composite actions at any depth", () => {
    const dir = mkdtempSync(join(tmpdir(), "wf-"));
    try {
      mkdirSync(join(dir, ".github", "workflows"), { recursive: true });
      mkdirSync(join(dir, ".github", "actions", "group", "name"), {
        recursive: true,
      });
      writeFileSync(join(dir, ".github", "workflows", "a.yml"), "jobs: {}\n");
      writeFileSync(
        join(dir, ".github", "actions", "group", "name", "action.yml"),
        "runs: {}\n",
      );
      expect(workflowFiles(dir).map((f) => f.slice(dir.length + 1))).toEqual([
        join(".github", "workflows", "a.yml"),
        join(".github", "actions", "group", "name", "action.yml"),
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("the cache guard", () => {
  it("passes an unconditional cache and an unconditional install", () => {
    const text = job(`      - uses: ${SETUP}
        with:
          cache: pnpm
      - run: pnpm install --frozen-lockfile`);
    expect(checkWorkflowText("w.yml", text)).toEqual([]);
  });

  it("passes a cache and an install behind the same condition", () => {
    const text = job(`      - id: plan
        run: echo release=true
      - if: steps.plan.outputs.release == 'true'
        uses: ${SETUP}
        with:
          cache: pnpm
      - if: \${{ steps.plan.outputs.release == 'true' }}
        run: pnpm install --frozen-lockfile`);
    expect(checkWorkflowText("w.yml", text)).toEqual([]);
  });

  it("passes setup-node without a cache next to a conditional install", () => {
    const text = job(`      - uses: ${SETUP}
      - if: steps.plan.outputs.release == 'true'
        run: pnpm install`);
    expect(checkWorkflowText("w.yml", text)).toEqual([]);
  });

  it("fails an unconditional cache with a conditional install (the bug)", () => {
    const text = job(`      - uses: ${SETUP}
        with:
          cache: pnpm
      - name: Install
        if: steps.plan.outputs.release == 'true'
        run: pnpm install --frozen-lockfile`);
    const problems = checkWorkflowText("w.yml", text);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('job "build"');
    expect(problems[0]).toContain("Install");
  });

  it("fails a conditional cache with an unconditional install", () => {
    const text = job(`      - if: github.event_name == 'push'
        uses: ${SETUP}
        with:
          cache: pnpm
      - run: pnpm install`);
    expect(checkWorkflowText("w.yml", text)).toHaveLength(1);
  });

  it("fails a cache with no install after it", () => {
    const text = job(`      - uses: ${SETUP}
        with:
          cache: npm
      - run: node scripts/release.mjs plan`);
    expect(checkWorkflowText("w.yml", text)[0]).toContain(
      "no npm install step",
    );
  });

  it("fails a pnpm/action-setup cache behind a conditional install", () => {
    const text = job(`      - uses: ${PNPM}
        with:
          cache: true
      - if: steps.plan.outputs.release == 'true'
        run: pnpm install`);
    const problems = checkWorkflowText("w.yml", text);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("pnpm/action-setup");
  });

  it("passes pnpm/action-setup with the cache off or unset", () => {
    for (const withBlock of ["", "        with:\n          cache: false\n"]) {
      const text = job(`      - uses: ${PNPM}
${withBlock}      - if: steps.plan.outputs.release == 'true'
        run: pnpm install`);
      expect(checkWorkflowText("w.yml", text)).toEqual([]);
    }
  });

  it("treats the same condition in another quote style as equal", () => {
    const text = job(`      - if: x == 'true'
        uses: ${SETUP}
        with:
          cache: pnpm
      - if: \${{ x == "true" }}
        run: pnpm install`);
    expect(checkWorkflowText("w.yml", text)).toEqual([]);
  });

  it("sees an install with flags before the subcommand", () => {
    const text = job(`      - uses: ${SETUP}
        with:
          cache: pnpm
      - run: pnpm -C sub install
      - run: pnpm --filter x install --frozen-lockfile`);
    expect(checkWorkflowText("w.yml", text)).toEqual([]);
  });

  it("does not take another package manager's install for the cached one", () => {
    const text = job(`      - uses: ${SETUP}
        with:
          cache: pnpm
      - run: npm install -g foo`);
    expect(checkWorkflowText("w.yml", text)[0]).toContain(
      "no pnpm install step",
    );
  });

  it("checks composite actions too", () => {
    const text = `
runs:
  using: composite
  steps:
    - uses: ${SETUP}
      with:
        cache: pnpm
    - if: inputs.install == 'true'
      shell: bash
      run: pnpm install
`;
    expect(checkWorkflowText("a/action.yml", text)).toHaveLength(1);
  });
});
