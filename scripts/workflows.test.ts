/**
 * Workflow guards. No job enables a package-manager cache (setup-node or
 * pnpm/action-setup) while its install step can be skipped. The failure it prevents: a push to main
 * that plans no release skipped the install, the pnpm store never existed, and
 * setup-node's post step failed the run. And the day's release starts after a
 * green night only, and releases the commit that night tested.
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

  /**
   * The step run in a clone whose main moved on after the night began: the
   * checkout stands on main's tip, as GitHub starts a `workflow_run`.
   */
  const inClone = (
    ask: "night" | "nothing" | "a branch",
    env: Record<string, string> = {},
  ) => {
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
    const commit = (cwd: string, name: string) => {
      git(cwd, "commit", "--quiet", "--allow-empty", "-m", name);
      return git(cwd, "rev-parse", "HEAD");
    };
    try {
      const origin = join(dir, "origin");
      const clone = join(dir, "clone");
      const output = join(dir, "output");
      mkdirSync(origin);
      git(origin, "init", "--quiet", "--initial-branch=main");
      const night = commit(origin, "the night's commit");
      const tip = commit(origin, "merged since");
      git(origin, "checkout", "--quiet", "-b", "side");
      const side = commit(origin, "never merged");
      git(origin, "checkout", "--quiet", "main");
      git(dir, "clone", "--quiet", origin, clone);
      writeFileSync(output, "");
      const r = spawnSync("bash", ["-e", "-c", head.run!], {
        cwd: clone,
        env: {
          ...process.env,
          RUN_SHA: tip,
          SHA: { night, nothing: "", "a branch": side }[ask],
          DRY_RUN: "false",
          GITHUB_OUTPUT: output,
          ...env,
        },
        encoding: "utf8",
      });
      return {
        night,
        tip,
        status: r.status,
        said: r.stdout,
        output: readFileSync(output, "utf8"),
        checkedOut: git(clone, "rev-parse", "HEAD"),
      };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };

  it("is the one the night tested, and that tree is checked out, when main moved on since", () => {
    const r = inClone("night");
    expect(r.night).not.toBe(r.tip);
    expect(r.output).toBe(`sha=${r.night}\n`);
    expect(r.checkedOut).toBe(r.night);
  });

  it("is main's tip for a run by hand", () => {
    const r = inClone("nothing");
    expect(r.output).toBe(`sha=${r.tip}\n`);
    expect(r.checkedOut).toBe(r.tip);
  });

  it("is refused when it is not on main, but for a pull request's dry run", () => {
    const refused = inClone("a branch");
    expect(refused.status).toBe(1);
    expect(refused.said).toContain("is not on main");
    expect(refused.output).toBe("");
    expect(inClone("a branch", { DRY_RUN: "true" }).status).toBe(0);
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
});

// One release a day, once everything is green, and none for a night that is no
// verdict on main.
describe("the day's release", () => {
  const read = (file: string) =>
    parseYaml(readFileSync(join(REPO, ".github/workflows", file), "utf8"));
  const release = read("release.yml");
  const nightly = read("kit-nightly.yml");

  /** What a GitHub expression comes to, given the contexts it reads. */
  const evaluate = (expression: string, contexts: Record<string, unknown>) =>
    new Function(
      ...Object.keys(contexts),
      `return (${expression.replace(/^\$\{\{|\}\}$/g, "").replace(/\s+/g, " ")});`,
    )(...Object.values(contexts));
  const started = (by: {
    event: "workflow_run" | "workflow_dispatch";
    nightly?: { event: string; conclusion: string; from?: string };
    ref?: string;
    npmTag?: string;
  }) => {
    const contexts = {
      github: {
        ref: by.ref ?? "refs/heads/main",
        event_name: by.event,
        sha: "tip",
        repository: "someone/aurora",
        event: {
          workflow_run: {
            ...by.nightly,
            head_sha: "night",
            head_repository: {
              full_name: by.nightly?.from ?? "someone/aurora",
            },
          },
        },
      },
      inputs: { npm_tag: by.npmTag ?? "" },
    };
    const { proved, build } = release.jobs;
    return {
      // `build` waits for `proved` and is skipped with it.
      releases: evaluate(proved.if, contexts) as boolean,
      sha: evaluate(build.with.sha, contexts) as string,
      group: evaluate(release.concurrency.group, contexts) as string,
    };
  };

  it("starts when the nightly ends, by the nightly's own name, and by hand; never on a push", () => {
    expect(Object.keys(release.on)).toEqual([
      "workflow_run",
      "workflow_dispatch",
    ]);
    expect(release.on.workflow_run).toEqual({
      workflows: [nightly.name],
      types: ["completed"],
      branches: ["main"],
    });
  });

  it("releases the commit of a green scheduled night", () => {
    const night = { event: "schedule", conclusion: "success" };
    expect(started({ event: "workflow_run", nightly: night })).toEqual({
      releases: true,
      sha: "night",
      group: "release",
    });
  });

  it.each([
    ["a red night", { event: "schedule", conclusion: "failure" }],
    ["a stopped night", { event: "schedule", conclusion: "cancelled" }],
    [
      "a nightly started by hand",
      { event: "workflow_dispatch", conclusion: "success" },
    ],
    [
      "a pull request's run of that name",
      { event: "pull_request", conclusion: "success" },
    ],
    [
      "a fork's own schedule",
      { event: "schedule", conclusion: "success", from: "stranger/aurora" },
    ],
  ])(
    "releases nothing after %s, and cannot replace a waiting release",
    (_, night) => {
      const r = started({ event: "workflow_run", nightly: night });
      expect(r.releases).toBe(false);
      expect(r.group).toBe("release-refused");
    },
  );

  it("lets every waiting release run have its turn", () => {
    // A night's older commit must not replace a run that waits to release main's tip.
    expect(release.concurrency.queue).toBe("max");
    expect(release.concurrency["cancel-in-progress"]).toBe(false);
  });

  it("releases main's tip by hand, from main only", () => {
    expect(started({ event: "workflow_dispatch" })).toEqual({
      releases: true,
      sha: "tip",
      group: "release",
    });
    const branch = started({
      event: "workflow_dispatch",
      ref: "refs/heads/side",
    });
    expect(branch).toMatchObject({ releases: false, group: "release-refused" });
    const npm = started({ event: "workflow_dispatch", npmTag: "v0.1.0" });
    expect(npm).toMatchObject({ releases: false, group: "release-npm" });
  });

  it("waits for a night that ran the fast lane too", () => {
    expect(nightly.jobs.verdict.needs).toContain("fast");
    const runs = nightly.jobs.fast.steps.map((s: { run?: string }) => s.run);
    expect(runs).toEqual(
      expect.arrayContaining(["pnpm lint", "pnpm check", "pnpm test:fast"]),
    );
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
