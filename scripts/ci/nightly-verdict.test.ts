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

type Step = { if?: string; run?: string };
const workflow = parseYaml(
  readFileSync(
    fileURLToPath(
      new URL("../../.github/workflows/kit-nightly.yml", import.meta.url),
    ),
    "utf8",
  ),
) as {
  jobs: Record<string, { if?: string }> & {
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
case "$1 $2" in "issue list") printf '%s' "$OPEN_ISSUE" ;; esac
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
      EVENT: "schedule",
      REF: "refs/heads/main",
      SHA: "0123456789abcdef",
      RUN_URL: "https://example.test/run",
      GH_REPO: "owner/repo",
      GITHUB_STEP_SUMMARY: join(dir, "summary"),
      OPEN_ISSUE: "",
      ...env,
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
    expect(calls).toContain("issue close 125");
  });

  it("is red for a finding of the geometry sweep, and files no other issue than the night's own", () => {
    const { code, calls } = verdict({ geometry: "failure" });
    expect(code).toBe(1);
    expect(calls).toMatch(/issue create --title The kit nightly is red/);
    expect(calls).toContain("(geometry): https://example.test/run");
    expect(calls.match(/issue (create|comment)/g)).toHaveLength(1);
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
