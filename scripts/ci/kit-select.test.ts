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
import { describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";
import { FORCE_LABEL, KIT_SHARDS, kitSelection, main } from "./kit-select.mjs";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const SCRIPT = fileURLToPath(new URL("./kit-select.mjs", import.meta.url));

const exists = () => true;
const select = (files: string[], labels: string[] = []) =>
  kitSelection({ files, labels, exists });
const every = Array.from({ length: KIT_SHARDS }, (_, i) => i + 1);

describe("kitSelection", () => {
  it("runs nothing for a change outside the kit's inputs", () => {
    expect(select(["README.md", "scripts/release.mjs"])).toEqual({
      lane: "full",
      kit: "none",
      specs: [],
      shards: [1],
      atlas: false,
      site: false,
    });
  });

  it("runs everything when a package, the lockfile or this workflow changes", () => {
    for (const file of [
      "packages/svelte/src/lib/components/ui/button/Button.svelte",
      "packages/tokens/src/tokens.css",
      "pnpm-lock.yaml",
      "package.json",
      ".github/workflows/ci.yml",
      ".github/actions/playwright-chromium/action.yml",
      "tests/_helpers/shard.ts",
      "scripts/ci/kit-select.mjs",
    ])
      expect(select([file]), file).toEqual({
        lane: "full",
        kit: "full",
        specs: [],
        shards: every,
        atlas: true,
        site: true,
      });
  });

  it("runs the full kit, the Atlas and the site for a docs source change", () => {
    expect(
      select(["apps/docs/src/lib/kit/showcase/Wall.svelte"]),
    ).toMatchObject({ kit: "full", shards: every, atlas: true, site: true });
  });

  it("runs only the changed kit spec files when nothing else in the kit changed", () => {
    expect(
      select([
        "apps/docs/tests/kit/links.spec.ts",
        "apps/docs/tests/kit/anatomy.spec.ts",
        "README.md",
      ]),
    ).toEqual({
      lane: "full",
      kit: "specs",
      specs: [
        "apps/docs/tests/kit/anatomy.spec.ts",
        "apps/docs/tests/kit/links.spec.ts",
      ],
      shards: [1],
      atlas: false,
      site: false,
    });
  });

  it("runs the full kit when a kit helper changes beside a spec", () => {
    expect(
      select([
        "apps/docs/tests/kit/links.spec.ts",
        "apps/docs/tests/kit/_helpers/stories.ts",
      ]),
    ).toMatchObject({ kit: "full", atlas: false, site: false });
  });

  it("skips a deleted spec", () => {
    expect(
      kitSelection({
        files: ["apps/docs/tests/kit/gone.spec.ts"],
        exists: () => false,
      }).kit,
    ).toBe("none");
  });

  it("runs only the Atlas for a change to its own tests", () => {
    expect(select(["apps/docs/tests/atlas/sweep.spec.ts"])).toEqual({
      lane: "full",
      kit: "none",
      specs: [],
      shards: [1],
      atlas: true,
      site: false,
    });
  });

  it("leaves the Atlas out for a Storybook config change and builds the site", () => {
    expect(select(["apps/docs/.storybook/preview.ts"])).toMatchObject({
      kit: "full",
      atlas: false,
      site: true,
    });
  });

  it("runs no browser job for a draft, whatever the diff", () => {
    expect(
      kitSelection({
        files: ["packages/svelte/src/lib/index.ts", "apps/docs/src/x.ts"],
        draft: true,
        exists,
      }),
    ).toEqual({
      lane: "draft",
      kit: "none",
      specs: [],
      shards: [1],
      atlas: false,
      site: false,
    });
  });

  it(`runs no browser job for a draft with the ${FORCE_LABEL} label either`, () => {
    // A draft is still being pushed to: with the label it ran every browser
    // job on every push. The label takes effect once the pull request is ready.
    expect(
      kitSelection({
        files: ["packages/svelte/src/lib/index.ts"],
        labels: [FORCE_LABEL],
        draft: true,
        exists,
      }),
    ).toEqual({
      lane: "draft",
      kit: "none",
      specs: [],
      shards: [1],
      atlas: false,
      site: false,
    });
  });

  it(`runs everything once a pull request with the ${FORCE_LABEL} label is ready`, () => {
    expect(
      kitSelection({
        files: ["README.md"],
        labels: [FORCE_LABEL],
        draft: false,
        exists,
      }),
    ).toEqual({
      lane: "full",
      kit: "full",
      specs: [],
      shards: every,
      atlas: true,
      site: true,
    });
  });

  it(`runs everything with the ${FORCE_LABEL} label`, () => {
    expect(select(["README.md"], ["aurora:skip", FORCE_LABEL])).toEqual({
      lane: "full",
      kit: "full",
      specs: [],
      shards: every,
      atlas: true,
      site: true,
    });
  });

  it("runs the full kit for the visual spec or its baselines (specs mode leaves @visual out)", () => {
    for (const file of [
      "apps/docs/tests/kit/visual.spec.ts",
      "apps/docs/tests/kit/visual.spec.ts-snapshots/a--b-Light-390-chromium-linux.png",
    ])
      expect(select([file]), file).toEqual({
        lane: "full",
        kit: "full",
        specs: [],
        shards: every,
        atlas: false,
        site: false,
      });
  });

  it("runs the Atlas for the unit files only its job runs, and their vitest config", () => {
    for (const file of [
      "tests/unit/kit-showcase-snippets.test.ts",
      "tests/unit/kit-showcase-truth.test.ts",
      "vitest.config.ts",
    ])
      expect(select([file]), file).toEqual({
        lane: "full",
        kit: "none",
        specs: [],
        shards: [1],
        atlas: true,
        site: false,
      });
    expect(select(["tests/unit/kit-index.test.ts"]).atlas).toBe(false);
  });
});

describe("main", () => {
  const run = (env: Record<string, string>, exists = () => true) => {
    const out: string[] = [];
    const err: string[] = [];
    const code = main({
      env,
      exists,
      write: (t) => out.push(t),
      error: (t) => err.push(t),
    });
    return { code, out: out.join(""), err: err.join("") };
  };

  it("prints every output once the selection succeeded", () => {
    const r = run({ CHANGED_FILES: "apps/docs/tests/kit/links.spec.ts\n" });
    expect(r.code).toBe(0);
    expect(r.out).toBe(
      [
        "lane=full",
        "kit=specs",
        'kit_specs=["apps/docs/tests/kit/links.spec.ts"]',
        "kit_shards=[1]",
        "kit_shard_total=1",
        "atlas=false",
        "site=false",
        "",
      ].join("\n"),
    );
  });

  it("reads DRAFT: only the exact string true is a draft", () => {
    const files = "packages/svelte/src/lib/index.ts\n";
    expect(run({ CHANGED_FILES: files, DRAFT: "true" }).out).toContain(
      "lane=draft\nkit=none\n",
    );
    expect(run({ CHANGED_FILES: files, DRAFT: "false" }).out).toContain(
      "lane=full\nkit=full\n",
    );
    expect(run({ CHANGED_FILES: files, DRAFT: "" }).out).toContain("kit=full");
    // The draft rule wins over the label, read from the environment too.
    const labels = JSON.stringify([FORCE_LABEL]);
    expect(
      run({ CHANGED_FILES: files, DRAFT: "true", LABELS: labels }).out,
    ).toContain("lane=draft\nkit=none\n");
    expect(
      run({ CHANGED_FILES: "README.md\n", DRAFT: "false", LABELS: labels }).out,
    ).toContain("lane=full\nkit=full\n");
  });

  it("exits non-zero and prints no output for LABELS that are not an array of strings", () => {
    for (const labels of ['{"name":"ci:full"}', "[1]", "not json", "null"]) {
      const r = run({ LABELS: labels, CHANGED_FILES: "README.md" });
      expect(r.code, labels).not.toBe(0);
      expect(r.out, labels).toBe("");
    }
  });

  it("exits non-zero and prints no output when the selection throws", () => {
    const r = run(
      { CHANGED_FILES: "apps/docs/tests/kit/links.spec.ts" },
      () => {
        throw new Error("disk gone");
      },
    );
    expect(r.code).not.toBe(0);
    expect(r.out).toBe("");
    expect(r.err).toContain("disk gone");
  });

  it("sets the process exit code when run as a script", () => {
    const r = spawnSync(process.execPath, [SCRIPT], {
      env: { ...process.env, LABELS: '{"a":1}', CHANGED_FILES: "README.md" },
      encoding: "utf8",
    });
    expect(r.status).toBe(2);
    expect(r.stdout).toBe("");
  });
});

// The workflow side of the selection (ci.yml): the step that runs the
// selector fails closed, and ci-ok refuses a missing or malformed selection.
describe("ci.yml uses the selection fail-closed", () => {
  type Step = { id?: string; run?: string; env?: Record<string, string> };
  type Job = { steps: Step[] };
  const ci = parseYaml(
    readFileSync(join(REPO, ".github/workflows/ci.yml"), "utf8"),
  ) as { jobs: Record<string, Job> };
  const selectStep = ci.jobs["changes"]!.steps.find((s) => s.id === "kit")!;
  const okStep = ci.jobs["ci-ok"]!.steps.find((s) => s.run)!;

  it("the select step runs under pipefail and writes outputs only from a finished selection", () => {
    const run = selectStep.run!;
    expect(run).toMatch(/^set -euo pipefail$/m);
    expect(run).not.toMatch(/\|\s*tee/);
    const lines = run.split("\n");
    const selected = lines.findIndex((l) =>
      /^selection="\$\(.*node scripts\/ci\/kit-select\.mjs\)"$/.test(l),
    );
    const written = lines.findIndex((l) => l.includes("$GITHUB_OUTPUT"));
    expect(selected).toBeGreaterThan(-1);
    expect(written).toBeGreaterThan(selected);
  });

  // `always()` also runs in a run cancelled as a whole (a twin run of the
  // same head, or a run replaced by a new push), where every need reads
  // "cancelled": it then reported a red ci-ok beside the real verdict.
  it("ci-ok's condition is !cancelled(), not always()", () => {
    const job = ci.jobs["ci-ok"] as unknown as { if?: string };
    expect(job.if).toBe("${{ !cancelled() }}");
  });

  it("ci-ok validates the selection and checks every job against it", () => {
    for (const [name, output] of [
      ["KIT", "kit"],
      ["ATLAS", "atlas"],
      ["SITE", "site"],
    ])
      expect(okStep.env?.[name!]).toBe(
        `\${{ needs.changes.outputs.${output} }}`,
      );
    const run = okStep.run!;
    expect(run).toMatch(/^set -euo pipefail$/m);
    expect(run).toContain("none | specs | full)");
    expect(run).toContain("true | false)");
    const needs = (ci.jobs["ci-ok"] as unknown as { needs: string[] }).needs;
    for (const job of needs)
      expect(run, job).toMatch(new RegExp(`^\\s*expect ${job} `, "m"));
  });

  it("a draft lane reports as ci-draft, never as ci-ok", () => {
    expect((ci.jobs["ci-ok"] as unknown as { name: string }).name).toBe(
      "${{ needs.changes.outputs.lane == 'draft' && 'ci-draft' || 'ci-ok' }}",
    );
    expect(
      (ci.jobs["changes"] as unknown as { outputs: Record<string, string> })
        .outputs["lane"],
    ).toBe("${{ steps.kit.outputs.lane }}");
    expect(selectStep.env?.["DRAFT"]).toBe(
      "${{ github.event.pull_request.draft }}",
    );
  });

  // The last job's own shell, fed the results and the selection of a run.
  describe("the ci-ok step's shell", () => {
    const jq = spawnSync("jq", ["--version"]).status === 0;
    const needs = (ci.jobs["ci-ok"] as unknown as { needs: string[] }).needs;
    const ok = (env: Record<string, string>, skipped: string[]) =>
      spawnSync("bash", ["-e", "-c", okStep.run!], {
        env: {
          ...process.env,
          NEEDS: JSON.stringify(
            Object.fromEntries(
              needs.map((job) => [
                job,
                { result: skipped.includes(job) ? "skipped" : "success" },
              ]),
            ),
          ),
          PACKAGES: "true",
          EXAMPLES: "false",
          FOUNDATIONS: "false",
          TOOLING: "false",
          RELEASE: "false",
          SVELTEKIT: "false",
          LANE: "full",
          KIT: "full",
          ATLAS: "true",
          SITE: "true",
          ...env,
        },
        encoding: "utf8",
      });
    const browser = ["kit", "atlas", "site"];
    const none = { KIT: "none", ATLAS: "false", SITE: "false" };

    it.skipIf(!jq)("passes a full run and says nothing about drafts", () => {
      const r = ok({}, []);
      expect(r.status, r.stdout).toBe(0);
      expect(r.stdout).not.toContain("ci-draft");
    });

    it.skipIf(!jq)("passes a draft lane and names what did not run", () => {
      const r = ok({ ...none, LANE: "draft" }, browser);
      expect(r.status, r.stdout).toBe(0);
      expect(r.stdout).toContain("title=ci-draft");
    });

    it.skipIf(!jq)(
      "fails a skipped browser job the selection asked for",
      () => {
        expect(ok({}, ["kit"]).status).toBe(1);
      },
    );

    it.skipIf(!jq)("fails a selection without a lane", () => {
      expect(ok({ ...none, LANE: "" }, browser).status).toBe(1);
    });
  });

  // The step's own shell lines, run as GitHub runs them (bash -e), with a
  // selector that fails and with a diff that fails: the step fails and
  // $GITHUB_OUTPUT stays empty.
  describe("the select step's shell", () => {
    const head = spawnSync("git", ["rev-parse", "HEAD"], {
      cwd: REPO,
      encoding: "utf8",
    }).stdout.trim();
    const step = (env: Record<string, string>, stubNode: boolean) => {
      const dir = mkdtempSync(join(tmpdir(), "kit-select-step-"));
      try {
        const output = join(dir, "output");
        writeFileSync(output, "");
        let path = process.env["PATH"] ?? "";
        if (stubNode) {
          writeFileSync(join(dir, "node"), "#!/bin/sh\nexit 2\n");
          chmodSync(join(dir, "node"), 0o755);
          path = `${dir}:${path}`;
        }
        const r = spawnSync("bash", ["-e", "-c", selectStep.run!], {
          cwd: REPO,
          env: { ...process.env, PATH: path, GITHUB_OUTPUT: output, ...env },
          encoding: "utf8",
        });
        return { status: r.status, output: readFileSync(output, "utf8") };
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    };

    it.skipIf(!head)("writes the outputs when the selector succeeds", () => {
      const r = step({ BASE_SHA: head, HEAD_SHA: head, LABELS: "[]" }, false);
      expect(r.status).toBe(0);
      expect(r.output).toMatch(/^kit=none$/m);
    });

    it.skipIf(!head)("fails and writes nothing when the selector fails", () => {
      const r = step({ BASE_SHA: head, HEAD_SHA: head, LABELS: "[]" }, true);
      expect(r.status).not.toBe(0);
      expect(r.output).toBe("");
    });

    it("fails and writes nothing when git diff fails", () => {
      const r = step(
        { BASE_SHA: "no-such-ref", HEAD_SHA: "no-such-ref", LABELS: "[]" },
        false,
      );
      expect(r.status).not.toBe(0);
      expect(r.output).toBe("");
    });
  });
});
