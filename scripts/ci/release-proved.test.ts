// @vitest-environment node
/**
 * A release started by hand needs a green whole nightly on its commit
 * (release.yml, job `proved`): the step's own script, run with a stand-in for
 * `gh`. Two fault fixes were once released on their pull requests' runs, which
 * had opened a tenth and a quarter of the Handbook's pages.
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

type Job = {
  if?: string;
  needs?: string | string[];
  steps?: { if?: string; run?: string }[];
};
const { jobs } = parseYaml(
  readFileSync(
    fileURLToPath(
      new URL("../../.github/workflows/release.yml", import.meta.url),
    ),
    "utf8",
  ),
) as { jobs: Record<string, Job> };
const step = jobs["proved"]!.steps![0]!;

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "release-proved-"));
  // `run list` prints the ids of the green runs; `api` answers its --jq over
  // the jobs of one run, kept in a file by the run's id.
  writeFileSync(
    join(dir, "gh"),
    `#!/bin/sh
echo "$*" >>"${dir}/calls"
if [ "$1" = run ]; then [ -z "$FAILS" ] || exit 1; echo "$RUNS"; exit 0; fi
id="\${2#*runs/}"; id="\${id%%/*}"
jq -r "$4" "${dir}/$id.json"
`,
  );
  chmodSync(join(dir, "gh"), 0o755);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** Runs the step with the given green runs, each with its kit shards' results. */
function proved(
  runs: Record<string, string[]>,
  { without, ...env }: { FAILS?: string; without?: string } = {},
) {
  for (const [id, shards] of Object.entries(runs))
    writeFileSync(
      join(dir, `${id}.json`),
      JSON.stringify({
        jobs: [
          { name: "nightly verdict", conclusion: "success" },
          ...["static and unit", "atlas (1/2)", "atlas (2/2)", "sveltekit 3"]
            .filter((name) => name !== without)
            .map((name) => ({ name, conclusion: "success" })),
          ...shards.map((conclusion, i) => ({
            name: `kit (${i + 1}/${shards.length})`,
            conclusion,
          })),
        ],
      }),
    );
  const r = spawnSync("bash", ["-c", step.run!], {
    encoding: "utf8",
    env: {
      PATH: `${dir}:${process.env["PATH"]}`,
      SHA: "0123456789abcdef",
      GH_REPO: "owner/repo",
      GITHUB_STEP_SUMMARY: join(dir, "summary"),
      RUNS: Object.keys(runs).join("\n"),
      FAILS: "",
      ...env,
    },
  });
  return { code: r.status, out: r.stdout };
}

describe("a release by hand", () => {
  it("goes on after a green whole nightly on its commit", () => {
    expect(proved({ "7": ["success", "success"] })).toEqual({
      code: 0,
      out: "Nightly run 7 was green on 012345678.\n",
    });
    expect(readFileSync(join(dir, "calls"), "utf8")).toContain(
      "--branch main --commit 0123456789abcdef --status success",
    );
  });

  it("is refused without one, and says what to run", () => {
    const { code, out } = proved({});
    expect(code).toBe(1);
    expect(out).toContain("gh workflow run kit-nightly.yml");
  });

  it("does not take a run of some jobs only for a whole one", () => {
    expect(proved({ "7": ["skipped", "skipped"] }).code).toBe(1);
    expect(proved({ "7": [] }).code).toBe(1);
    expect(proved({ "7": ["skipped"], "8": ["success"] }).code).toBe(0);
    for (const without of ["static and unit", "sveltekit 3"])
      expect(proved({ "7": ["success"] }, { without }).code).toBe(1);
  });

  it("is refused when the runs cannot be read", () => {
    expect(proved({ "7": ["success"] }, { FAILS: "1" }).code).not.toBe(0);
  });

  it("comes before the build, which has no condition of its own", () => {
    // A skipped `proved` skips the build: a run that may not release ends as
    // skipped, not as a green release that released nothing.
    expect(jobs["build"]!.needs).toBe("proved");
    expect(jobs["build"]!.if).toBeUndefined();
    // The scheduled night is a full run itself.
    expect(step.if).toBe("github.event_name == 'workflow_dispatch'");
  });
});
