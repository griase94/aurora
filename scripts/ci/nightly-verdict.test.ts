// @vitest-environment node
/**
 * The verdict of the kit nightly (kit-nightly.yml, job `verdict`): the step's
 * own script, run with a stand-in for `gh` that writes down what it was asked
 * to do. A job that ran into its time limit ends as "cancelled", and the
 * script once took that for a night someone had stopped: it filed nothing.
 * A night that was stopped has no verdict job at all, by the job's condition.
 */
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";

type Step = {
  id?: string;
  if?: string;
  run?: string;
  "continue-on-error"?: string | boolean;
  "timeout-minutes"?: number;
  with?: { name?: string; path?: string };
};
const workflow = parseYaml(
  readFileSync(
    fileURLToPath(
      new URL("../../.github/workflows/kit-nightly.yml", import.meta.url),
    ),
    "utf8",
  ),
) as {
  jobs: Record<
    string,
    {
      if?: string;
      "continue-on-error"?: boolean;
      "timeout-minutes"?: number;
      steps: Step[];
    }
  > & {
    verdict: { if: string; needs: string[]; steps: Step[] };
  };
};
const { needs, steps } = workflow.jobs.verdict;
const script = steps.at(-1)!.run!;

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "nightly-verdict-"));
  // No green night on record and no open issue, unless a test says so.
  writeFileSync(
    join(dir, "gh"),
    `#!/bin/sh
echo "$*" >>"${dir}/calls"
case "$*" in *"\${GH_FAILS:-no such call}"*) exit 1 ;; esac
case "$1 $2" in
  "issue list") printf '%s' "$OPEN_ISSUE" ;;
  # The run's artifacts, read with the workflow's own filter (its last word).
  *"/artifacts"*) for filter; do :; done; printf '%s' "$ARTIFACTS" | jq -r "$filter" ;;
esac
`,
  );
  chmodSync(join(dir, "gh"), 0o755);
  writeFileSync(join(dir, "calls"), "");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** Runs the verdict over the given results; every other job was green. */
function verdict(
  results: Record<string, string>,
  env: Record<string, string> = {},
) {
  // What an earlier run in the same test asked for is not this one's.
  writeFileSync(join(dir, "calls"), "");
  const r = spawnSync("bash", ["-c", script], {
    encoding: "utf8",
    env: {
      PATH: `${dir}:${process.env["PATH"]}`,
      NEEDS: JSON.stringify(
        Object.fromEntries(
          needs.map((job) => [job, { result: results[job] ?? "success" }]),
        ),
      ),
      VISUAL: "success",
      AUDIT: "none",
      AUDIT_APPS: "none",
      EVENT: "schedule",
      REF: "refs/heads/main",
      SHA: "0123456789abcdef",
      RUN_URL: "https://example.test/run",
      GH_REPO: "owner/repo",
      GITHUB_STEP_SUMMARY: join(dir, "summary"),
      RUN_ID: "1",
      OPEN_ISSUE: "",
      ...env,
      ARTIFACTS: JSON.stringify({
        artifacts: ["geometry-findings-1", env["RED_GEOMETRY"] ?? []]
          .flat()
          .map((name) => ({ name })),
      }),
    },
  });
  const calls = readFileSync(join(dir, "calls"), "utf8");
  return { code: r.status, calls, err: r.stderr };
}

describe("the kit nightly's verdict", () => {
  it("files the issue for a red job", () => {
    const { code, calls } = verdict({ kit: "failure" });
    expect(code).toBe(1);
    expect(calls).toMatch(/issue create .*The kit nightly is red/);
    expect(calls).toContain("(kit): https://example.test/run");
  });

  it("files it too for a job that ran out of time", () => {
    const { code, calls } = verdict({ atlas: "cancelled" });
    expect(code).toBe(1);
    expect(calls).toContain("(atlas: out of time)");
  });

  it("comments on the open issue instead of filing a second one", () => {
    const { calls } = verdict({ kit: "failure" }, { OPEN_ISSUE: "125" });
    expect(calls).toContain("issue comment 125");
    expect(calls).not.toContain("issue create");
  });

  it("leaves the advisory screenshots out of it", () => {
    const { code, calls } = verdict({ visual: "cancelled" });
    expect(code).toBe(0);
    expect(calls).not.toMatch(/issue (create|comment)/);
  });

  it("files nothing for a run started by hand", () => {
    const { code, calls } = verdict(
      { kit: "failure" },
      { EVENT: "workflow_dispatch" },
    );
    expect(code).toBe(1);
    expect(calls).not.toMatch(/issue (create|comment|close)/);
  });

  it("closes the open issue on a green night", () => {
    const { code, calls } = verdict({}, { OPEN_ISSUE: "125" });
    expect(code).toBe(0);
    expect(calls).toContain(
      "issue close 125 --comment The kit nightly is green again",
    );
  });

  it("files a finding of the geometry sweep in an issue of its own, and the night stays green", () => {
    const red = { RED_GEOMETRY: "geometry-red-2" };
    const { code, calls } = verdict({}, red);
    expect(code).toBe(0);
    expect(calls).toMatch(/issue create .*The geometry sweep is red/);
    expect(calls).toContain("(shard 2): https://example.test/run");
    expect(calls).toContain("stops neither the merges nor a release");
    // They count from the last green night, which had the finding already.
    expect(calls).not.toContain("green nightly on record");
    expect(calls).not.toContain("--label kit-nightly-red --body");
  });

  it("files a red night, and leaves a green one green, when the geometry's issue cannot be written", () => {
    const env = {
      RED_GEOMETRY: "geometry-red-2",
      GH_FAILS: "--label geometry-red",
    };
    const red = verdict({ kit: "failure" }, env);
    expect(red.code).toBe(1);
    expect(red.calls).toContain("issue create --title The kit nightly is red");
    expect(verdict({}, env).code).toBe(0);
  });

  it("files and closes nothing for the geometry when the sweep's result cannot be read", () => {
    const { code, calls } = verdict(
      {},
      { GH_FAILS: "/artifacts", OPEN_ISSUE: "125" },
    );
    expect(code).toBe(0);
    expect(calls).not.toContain("--label geometry-red");
  });

  it("closes the geometry's issue after a green sweep, also in a night that is red elsewhere", () => {
    const { code, calls } = verdict({ kit: "failure" }, { OPEN_ISSUE: "125" });
    expect(code).toBe(1);
    expect(calls).toContain(
      "issue close 125 --comment The geometry sweep is green again",
    );
  });

  it("leaves the geometry's issue alone in a night whose sweep did not finish", () => {
    const { code, calls } = verdict(
      { geometry: "failure" },
      { OPEN_ISSUE: "125" },
    );
    expect(code).toBe(1);
    expect(calls).not.toContain("--label geometry-red");
    expect(calls).toContain("issue comment 125 --body Still red");
  });

  it("files an advisory in an issue of its own, and the night stays green", () => {
    const { code, calls } = verdict({}, { AUDIT: "`ws 8.0.0` high GHSA-1" });
    expect(code).toBe(0);
    expect(calls).toContain("issue create --title The dependency audit is red");
    expect(calls).toContain("(`ws 8.0.0` high GHSA-1): https://example.test");
    expect(calls).toContain("stops neither the merges nor a release");
    expect(calls).toContain("`pnpm.overrides` in `package.json`");
    expect(calls).not.toContain("--label kit-nightly-red --body");
  });

  it("closes the audit's issue on a night without a finding, and says when a night could not ask", () => {
    const open = { OPEN_ISSUE: "125" };
    expect(verdict({}, open).calls).toContain(
      "issue close 125 --comment The dependency audit is green again",
    );
    const dead = verdict({ audit: "failure" }, { ...open, AUDIT: "" });
    expect(dead.code).toBe(0);
    expect(dead.calls).toContain("(the audit did not run to its end)");
    expect(dead.calls).not.toContain("The dependency audit is green");
  });

  it("makes the night red for what an app would install, and says when it could not ask about it", () => {
    const red = verdict(
      { "audit-apps": "failure" },
      { AUDIT_APPS: "`bits-ui 2` high GHSA-1" },
    );
    expect(red.code).toBe(1);
    expect(red.calls).toContain("issue create --title The kit nightly is red");
    expect(red.calls).toContain("(audit-apps: `bits-ui 2` high GHSA-1)");
    expect(red.calls).toContain("turns red without a merge too");
    expect(red.calls).toContain('with `"apps": true`, the reason');
    expect(verdict({ kit: "failure" }).calls).not.toContain(
      "without a merge too",
    );
    expect(red.calls).not.toContain(
      "issue create --title The dependency audit",
    );
    const unread = verdict(
      {},
      {
        AUDIT_APPS: "the advisories for what an app installs could not be read",
      },
    );
    expect(unread.code).toBe(0);
    expect(unread.calls).toMatch(
      /issue create --title The dependency audit is red .*what an app installs could not be read/,
    );
  });

  it("holds no release back when the lockfile's audit fails or hangs", () => {
    const job = workflow.jobs["audit"]!;
    expect(job["continue-on-error"]).toBe(true);
    // A job at its limit ends "cancelled", which no flag covers: each step ends before.
    let minutes = 0;
    for (const step of job.steps) {
      expect(step["continue-on-error"]).toBe(true);
      minutes += step["timeout-minutes"]!;
    }
    expect(minutes).toBeLessThan(job["timeout-minutes"]!);
    expect(verdict({ audit: "cancelled" }, { AUDIT: "" }).code).toBe(0);
    expect(workflow.jobs["audit-apps"]!["continue-on-error"]).toBeUndefined();
  });

  it("leaves a green night green when the audit's issue cannot be written", () => {
    const env = { AUDIT: "`a 1` high GHSA-1", GH_FAILS: "--label audit-red" };
    expect(verdict({}, env).code).toBe(0);
  });

  it("lets the sweep be red without a whole run, and makes the sweep alone red", () => {
    const sweep = workflow.jobs["geometry"]!.steps.find(
      (s) => s.id === "sweep",
    )!;
    expect(sweep["continue-on-error"]).toBe("${{ inputs.only != 'geometry' }}");
    const kept = workflow.jobs["geometry"]!.steps.find((s) =>
      s.with?.name?.startsWith("geometry-red-"),
    )!;
    expect(kept.if).toContain("steps.sweep.outcome == 'failure'");
    // Something is always in it, also when the sweep never started.
    const mark = workflow.jobs["geometry"]!.steps.find((s) =>
      s.run?.includes("geometry-red.txt"),
    )!;
    expect(mark.if).toBe(kept.if);
    expect(kept.with!.path).toContain("test-results/kit/");
  });

  it("runs the geometry sweep alone when asked to, and every job in a scheduled night", () => {
    const conditions = Object.fromEntries(
      needs.map((job) => [job, workflow.jobs[job]!.if]),
    );
    // Empty in a scheduled run, so the comparison holds there.
    const others = "${{ inputs.only != 'geometry' }}";
    expect(conditions).toEqual({
      ...Object.fromEntries(needs.map((job) => [job, others])),
      geometry: undefined,
    });
    const skipped = Object.fromEntries(
      needs.filter((job) => job !== "geometry").map((job) => [job, "skipped"]),
    );
    const byHand = { EVENT: "workflow_dispatch" };
    expect(verdict(skipped, byHand).code).toBe(0);
    expect(verdict({ ...skipped, geometry: "failure" }, byHand).code).toBe(1);
  });

  it("does not run in a night that was stopped as a whole", () => {
    // Only the job's own condition can tell: in a step, `cancelled()` asks
    // about the job, which nobody cancelled, and `always()` runs regardless.
    expect(workflow.jobs.verdict.if).toBe("${{ !cancelled() }}");
    expect(steps.filter((s) => s.if)).toEqual([]);
  });
});
