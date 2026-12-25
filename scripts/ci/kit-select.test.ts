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
import {
  FORCE_LABEL,
  KIT_SHARDS,
  kitSelection,
  main,
  shardsFor,
  summary,
} from "./kit-select.mjs";
import { UNREAD_BY_DOCS, type KitUnits } from "./kit-units.mjs";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const SCRIPT = fileURLToPath(new URL("./kit-select.mjs", import.meta.url));

const exists = () => true;
/** What the import graph answers; kit-units.test.ts holds the graph itself. */
const FULL: KitUnits = { mode: "full", reason: "a file on every page" };
const some = (share: number): KitUnits => ({
  mode: "units",
  titles: ["Components/Actions/Badge"],
  specs: ["apps/docs/tests/kit/badge.spec.ts"],
  share,
  reason: "1 changed file reaches 1 of 124 pages",
});
const select = (
  files: string[],
  labels: string[] = [],
  graph: KitUnits = FULL,
) => {
  const { reason, ...rest } = kitSelection({
    files,
    labels,
    exists,
    select: () => graph,
  });
  expect(reason, "every selection says why").not.toBe("");
  return rest;
};
const every = Array.from({ length: KIT_SHARDS }, (_, i) => i + 1);

describe("kitSelection", () => {
  it("runs nothing for a change outside the kit's inputs", () => {
    expect(select(["README.md", "scripts/release.mjs"])).toEqual({
      lane: "full",
      kit: "none",
      specs: [],
      units: [],
      shards: [1],
      atlas: false,
      site: false,
    });
  });

  it("runs everything when the lockfile, a manifest or this workflow changes", () => {
    for (const file of [
      "pnpm-lock.yaml",
      "package.json",
      ".github/workflows/ci.yml",
      ".github/actions/playwright-chromium/action.yml",
      "tests/_helpers/shard.ts",
      "scripts/ci/kit-select.mjs",
      "scripts/ci/kit-units.mjs",
    ])
      expect(select([file]), file).toEqual({
        lane: "full",
        kit: "full",
        specs: [],
        units: [],
        shards: every,
        atlas: true,
        site: true,
      });
  });

  it("runs everything when git had to quote a changed path", () => {
    expect(select(['"packages/svelte/src/a\\nb.svelte"'])).toMatchObject({
      kit: "full",
      shards: every,
      atlas: true,
      site: true,
    });
  });

  it("runs what a package or docs change reaches, on the shards it needs", () => {
    for (const file of [
      "packages/svelte/src/lib/components/ui/badge/badge.svelte",
      "apps/docs/src/lib/kit/handbuch/Stage.svelte",
    ])
      expect(select([file], [], some(0.1)), file).toEqual({
        lane: "full",
        kit: "units",
        specs: [],
        units: [
          "Components/Actions/Badge",
          "apps/docs/tests/kit/badge.spec.ts",
        ],
        shards: every.slice(0, shardsFor(0.1)),
        atlas: true,
        site: true,
      });
  });

  it("runs the full kit when the graph cannot narrow the change", () => {
    expect(
      select(["packages/tokens/src/lib/tokens.css"], [], FULL),
    ).toMatchObject({ kit: "full", shards: every, atlas: true, site: true });
  });

  it("runs neither the Atlas nor the site for what no docs build reads", () => {
    const nothing: KitUnits = {
      mode: "units",
      titles: [],
      specs: [],
      share: 0,
      reason: "0 changed files reach 0 of 124 pages",
    };
    const unread = UNREAD_BY_DOCS.map((dir) => `${dir}/README.md`);
    expect(select(unread, [], nothing)).toMatchObject({
      kit: "none",
      atlas: false,
      site: false,
    });
    // One file of the package that is built brings both back, and so does the label.
    for (const file of [
      "packages/svelte/src/lib/index.ts",
      "packages/svelte/templates/index-list/template.json",
      "packages/svelte/skills.md",
    ])
      expect(select([...unread, file], [], nothing), file).toMatchObject({
        atlas: true,
        site: true,
      });
    expect(select(unread, [FORCE_LABEL])).toMatchObject({
      kit: "full",
      atlas: true,
      site: true,
    });
  });

  it("runs no kit when no page and no spec reads the change, but the Atlas and the site", () => {
    const nothing: KitUnits = {
      mode: "units",
      titles: [],
      specs: [],
      share: 0,
      reason: "0 changed files reach 0 of 124 pages",
    };
    expect(
      select(["packages/svelte/upgrade/entries.json"], [], nothing),
    ).toMatchObject({ kit: "none", atlas: true, site: true });
  });

  it("never asks the graph about a draft, the label or a shared input", () => {
    const asked = () => {
      throw new Error("asked");
    };
    const file = "packages/svelte/src/lib/index.ts";
    for (const input of [
      { files: [file], draft: true },
      { files: [file], labels: [FORCE_LABEL] },
      { files: [file, "pnpm-lock.yaml"] },
    ])
      expect(() =>
        kitSelection({ ...input, exists, select: asked }),
      ).not.toThrow();
  });

  it("scales the shards with the stories, one to ten", () => {
    expect(shardsFor(0)).toBe(2);
    expect(shardsFor(1)).toBe(KIT_SHARDS);
    const steps = Array.from({ length: 101 }, (_, i) => shardsFor(i / 100));
    expect([...steps].sort((a, b) => a - b)).toEqual(steps);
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
      units: [],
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
      units: [],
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
      units: [],
      shards: [1],
      atlas: false,
      site: false,
      reason: "a draft runs no browser job",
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
      units: [],
      shards: [1],
      atlas: false,
      site: false,
      reason: "a draft runs no browser job",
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
      units: [],
      shards: every,
      atlas: true,
      site: true,
      reason: `the label ${FORCE_LABEL}`,
    });
  });

  it(`runs everything with the ${FORCE_LABEL} label`, () => {
    expect(select(["README.md"], ["aurora:skip", FORCE_LABEL])).toEqual({
      lane: "full",
      kit: "full",
      specs: [],
      units: [],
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
        units: [],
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
        units: [],
        shards: [1],
        atlas: true,
        site: false,
      });
    expect(select(["tests/unit/kit-index.test.ts"]).atlas).toBe(false);
  });
});

describe("main", () => {
  const run = (
    env: Record<string, string>,
    exists = () => true,
    graph: KitUnits = FULL,
  ) => {
    const out: string[] = [];
    const err: string[] = [];
    const code = main({
      env,
      exists,
      select: () => graph,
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
        "kit_reason=only kit spec files changed",
        'kit_specs=["apps/docs/tests/kit/links.spec.ts"]',
        "kit_units=[]",
        "kit_shards=[1]",
        "kit_shard_total=1",
        "atlas=false",
        "site=false",
        "",
      ].join("\n"),
    );
  });

  it("prints the units, and writes the summary a merge is decided on", () => {
    const dir = mkdtempSync(join(tmpdir(), "kit-select-summary-"));
    try {
      const file = join(dir, "summary.md");
      const r = run(
        {
          CHANGED_FILES: "packages/svelte/src/lib/x.ts\n",
          GITHUB_STEP_SUMMARY: file,
        },
        undefined,
        some(0.1),
      );
      expect(r.out).toContain(
        "kit=units\nkit_reason=1 changed file reaches 1 of 124 pages\n",
      );
      expect(r.out).toContain(
        'kit_units=["Components/Actions/Badge","apps/docs/tests/kit/badge.spec.ts"]\n',
      );
      const text = readFileSync(file, "utf8");
      expect(text).toContain(`Selected run on ${shardsFor(0.1)} of 10 shards`);
      expect(text).toContain("1 changed file reaches 1 of 124 pages");
      expect(text).toContain("- Components/Actions/Badge\n");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("calls a full run one, with its reason", () => {
    const s = kitSelection({ files: ["package.json"], exists });
    expect(summary(s)).toContain("### Kit: Full run on 10 of 10 shards");
    expect(summary(s)).toContain("Why: package.json is an input of every");
  });

  it("keeps a path in the reason from writing a second output line", () => {
    const r = run({ CHANGED_FILES: "packages/x\n" }, undefined, {
      mode: "full",
      reason: "a\nkit=none`$(x)` was moved",
    });
    expect(r.out).toContain("kit_reason=a?kit?none??(x)? was moved\n");
    expect(r.out.match(/^kit=/gm)).toHaveLength(1);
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

  it("asks git for the names as they are, umlauts included", () => {
    for (const step of ci.jobs["changes"]!.steps)
      for (const line of (step.run ?? "").match(/^.*\bdiff\b.*$/gm) ?? [])
        if (!line.trim().startsWith("#"))
          expect(line).toContain("git -c core.quotepath=off diff");
  });

  // `always()` also runs in a run cancelled as a whole (a twin run of the
  // same head, or a run replaced by a new push), where every need reads
  // "cancelled": it then reported a red ci-ok beside the real verdict.
  it("ci-ok's condition is !cancelled(), not always()", () => {
    const job = ci.jobs["ci-ok"] as unknown as { if?: string };
    expect(job.if).toBe("${{ !cancelled() }}");
  });

  describe("the browser jobs wait for the cheap ones", () => {
    type Waiting = { if: string; needs: string[] };
    const jobs = ci.jobs as unknown as Record<string, Waiting>;
    /** GitHub's own words in the condition, answered with a run's results. */
    const starts = (
      name: string,
      results: Record<string, string>,
      { labels = [] as string[], selected = true, cancelled = false } = {},
    ) => {
      const terms: [RegExp, boolean | string][] = [
        [/!cancelled\(\)/g, !cancelled],
        [
          /contains\(github\.event\.pull_request\.labels\.\*\.name, 'ci:full'\)/g,
          labels.includes(FORCE_LABEL),
        ],
        [
          /contains\(fromJSON\('\["full", "units", "specs"\]'\), needs\.changes\.outputs\.kit\)/g,
          selected,
        ],
        // Its own output, not another job's.
        [
          new RegExp(`needs\\.changes\\.outputs\\.${name} == 'true'`, "g"),
          selected,
        ],
      ];
      let rule = jobs[name]!.if;
      for (const [re, value] of terms) rule = rule.replace(re, String(value));
      rule = rule.replace(
        /needs\.(\w+)\.result == 'success'/g,
        (_, job: string) => {
          expect(jobs[name]!.needs, `${name} reads ${job}`).toContain(job);
          return String((results[job] ?? "success") === "success");
        },
      );
      // Only true, false, &&, || and parentheses are left to evaluate.
      expect(rule).toMatch(/^(?:true|false|&&|\|\||[()\s])+$/);
      return new Function(`return (${rule});`)() as boolean;
    };

    it.each(["kit", "atlas", "sveltekit"])("%s", (name) => {
      expect(starts(name, {})).toBe(true);
      expect(starts(name, {}, { selected: false })).toBe(false);
      for (const job of ["static", "unit"])
        for (const result of ["failure", "cancelled", "skipped"]) {
          expect(starts(name, { [job]: result }), `${job} ${result}`).toBe(
            false,
          );
          // The way out: every fault in one run.
          expect(
            starts(name, { [job]: result }, { labels: [FORCE_LABEL] }),
            `${job} ${result} with the label`,
          ).toBe(true);
        }
      expect(starts(name, {}, { labels: [FORCE_LABEL], cancelled: true })).toBe(
        false,
      );
      expect(starts(name, {}, { labels: [FORCE_LABEL], selected: false })).toBe(
        false,
      );
    });

    it("sveltekit has nothing to install without pack's tarballs, label or not", () => {
      expect(
        starts("sveltekit", { pack: "failure" }, { labels: [FORCE_LABEL] }),
      ).toBe(false);
    });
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
    expect(run).toContain("none | specs | units | full)");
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
          SIZE: "true",
          LANE: "full",
          KIT: "full",
          ATLAS: "true",
          SITE: "true",
          KIT_REASON: "a reason",
          KIT_SHARD_TOTAL: "10",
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

    it.skipIf(!jq)("asks for the size job when a package changed", () => {
      expect(ok({}, ["size"]).status).toBe(1);
      expect(ok({ SIZE: "" }, []).status).toBe(1);
      expect(ok({ SIZE: "false" }, ["size"]).status).toBe(0);
    });

    it.skipIf(!jq)("says why the browser jobs did not start", () => {
      const r = ok({}, ["unit", "kit", "atlas"]);
      expect(r.status).toBe(1);
      expect(r.stdout).toContain("start only after a green static and unit");
      expect(ok({}, []).stdout).not.toContain("start only after");
      // Nothing waited: a draft, or `ci:full` after a red unit test.
      expect(
        ok({ ...none, LANE: "draft" }, ["unit", ...browser]).stdout,
      ).not.toContain("start only after");
      expect(ok({}, ["unit"]).stdout).not.toContain("start only after");
    });

    it.skipIf(!jq)("says selected or full, the shards and the reason", () => {
      expect(ok({}, []).stdout).toContain(
        "::notice title=kit::full run, 10 shards: a reason",
      );
      const units = ok({ KIT: "units", KIT_SHARD_TOTAL: "3" }, []);
      expect(units.status, units.stdout).toBe(0);
      expect(units.stdout).toContain("selected run, 3 shards: a reason");
    });

    it.skipIf(!jq)("fails a run whose selection gives no reason", () => {
      expect(ok({ KIT: "units", KIT_REASON: "" }, []).status).toBe(1);
    });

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
