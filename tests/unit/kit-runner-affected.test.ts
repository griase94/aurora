// @vitest-environment node
/**
 * apps/docs/tests/kit/run-kit-tests.sh runs the affected stories by default, locally:
 * it asks `scripts/ci-select/local.ts kit` and acts on its
 * exit code. CI (CI set), `--full` and a caller who names the tests run what
 * they ran before. The script runs for real with `pnpm` replaced by a stub
 * that records each call and answers the selector as the case says.
 */
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const ROOT = realpathSync(join(import.meta.dirname, "..", ".."));
/** The app's change selector; the kit's own repository has none, and there
 * the default local run is the sample (the last describe below). */
const SELECTOR = existsSync(join(ROOT, "scripts/ci-select/local.ts"));

const cleanups: (() => void)[] = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()?.();
});

interface Case {
  args?: string[];
  /** The checkout the script runs in (default: this one). */
  root?: string;
  /** The selector's exit code. */
  rc?: number;
  /** What the selector writes into its --units file; nothing when absent. */
  units?: string;
  env?: Record<string, string>;
}

function run(c: Case) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "kit-affected-")));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  const bin = join(dir, "bin");
  mkdirSync(bin);
  const log = join(dir, "reached");
  writeFileSync(
    join(bin, "pnpm"),
    `#!/bin/sh
echo "pnpm $*" >> "${log}"
case "$*" in
  *scripts/ci-select/local.ts*)
    prev=""
    for a in "$@"; do
      if [ "$prev" = "--units" ] && [ -n "$STUB_UNITS" ]; then printf '%s\\n' "$STUB_UNITS" > "$a"; fi
      prev="$a"
    done
    exit "\${STUB_RC:-0}" ;;
esac
exit 0
`,
  );
  chmodSync(join(bin, "pnpm"), 0o755);
  const sb = join(dir, "storybook-static");
  mkdirSync(sb);
  writeFileSync(join(sb, "index.json"), "{}");
  const root = c.root ?? ROOT;
  const r = spawnSync(
    "bash",
    [join(root, "apps/docs/tests/kit/run-kit-tests.sh"), ...(c.args ?? [])],
    {
      cwd: root,
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${bin}:${process.env["PATH"] ?? ""}`,
        // A parent lease: the runner must not queue for one in this test.
        SLOT_GRANT: "1:kit:test",
        CI: "",
        KIT_SELECTION: "",
        KIT_PORT: "1",
        KIT_NO_FREE_PORT: "1",
        KIT_STATIC_DIR: sb,
        KIT_UNITS_FILE: join(dir, "units.txt"),
        STUB_RC: String(c.rc ?? 0),
        STUB_UNITS: c.units ?? "",
        ...c.env,
      },
      timeout: 30_000,
    },
  );
  const calls = existsSync(log)
    ? readFileSync(log, "utf8").trim().split("\n")
    : [];
  return {
    status: r.status,
    stdout: r.stdout,
    stderr: r.stderr,
    units: join(dir, "units.txt"),
    selector: calls.filter((l) => l.includes("scripts/ci-select/local.ts")),
    shard: calls.filter((l) => l.includes("tests/_helpers/shard.ts")),
    playwright: calls.filter((l) => l.startsWith("pnpm exec playwright test")),
  };
}

describe.skipIf(!SELECTOR)(
  "run-kit-tests.sh, locally and without a target",
  { timeout: 30_000 },
  () => {
    it("runs the selected stories through shard.ts --select", () => {
      const r = run({ units: "Components/Status & identity/Badge" });
      expect(r.status, r.stderr).toBe(0);
      expect(r.selector).toEqual([
        `pnpm exec tsx scripts/ci-select/local.ts kit --units ${r.units}`,
      ]);
      // One call deals the shard and checks that Playwright selects it.
      expect(r.shard).toEqual([
        `pnpm exec tsx tests/_helpers/shard.ts 1/1 test-results/kit-shard-1-of-1.txt --label kit --select ${r.units} -- --config apps/docs/playwright.kit.config.ts --grep-invert @visual|@geometry`,
      ]);
      expect(r.playwright).toEqual([
        "pnpm exec playwright test --config apps/docs/playwright.kit.config.ts --grep-invert @visual|@geometry --test-list test-results/kit-shard-1-of-1.txt",
      ]);
    });

    it("stops with exit 0 and starts nothing when nothing is affected", () => {
      const r = run({ rc: 10 });
      expect(r.status, r.stderr).toBe(0);
      expect(r.shard).toEqual([]);
      expect(r.playwright).toEqual([]);
    });

    it("runs the round-robin sample for a global change, and names it", () => {
      const r = run({ rc: 11 });
      expect(r.status, r.stderr).toBe(0);
      expect(r.stdout).toContain(
        "sample: bash apps/docs/tests/kit/run-kit-tests.sh --shard=1/10",
      );
      expect(r.shard[0]).toMatch(
        /shard\.ts 1\/10 test-results\/kit-shard-1-of-10\.txt --label kit -- /,
      );
      expect(r.shard[0]).not.toContain("--select");
      expect(r.playwright).toHaveLength(1);
    });

    it("takes KIT_SAMPLE as the sample's share", () => {
      const r = run({ rc: 11, env: { KIT_SAMPLE: "1/20" } });
      expect(r.shard[0]).toMatch(/shard\.ts 1\/20 /);
    });

    it("fails when the selector fails, and starts nothing", () => {
      const r = run({ rc: 1 });
      expect(r.status).toBe(1);
      expect(r.stderr).toMatch(/the selection failed \(exit 1\)/);
      expect(r.playwright).toEqual([]);
    });

    it("fails when the selector says 'selected' but writes no units", () => {
      const r = run({ rc: 0 });
      expect(r.status).toBe(1);
      expect(r.stderr).toMatch(/named no units file/);
      expect(r.playwright).toEqual([]);
    });

    it("hands --base to the selector, and modifiers to Playwright", () => {
      const r = run({
        args: ["--base", "HEAD~2", "--project", "chromium-390"],
        units: "Components/Status & identity/Badge",
      });
      expect(r.status, r.stderr).toBe(0);
      expect(r.selector[0]).toMatch(/local\.ts kit --units \S+ --base HEAD~2$/);
      expect(r.playwright[0]).toMatch(/--project chromium-390 --test-list /);
      expect(r.playwright[0]).not.toContain("--base");
    });
  },
);

describe(
  "run-kit-tests.sh runs what it ran before",
  { timeout: 30_000 },
  () => {
    it("in CI: the whole suite, never the selector", () => {
      const r = run({ env: { CI: "true" }, args: ["--shard=2/10"] });
      expect(r.status, r.stderr).toBe(0);
      expect(r.selector).toEqual([]);
      expect(r.shard[0]).toMatch(
        /shard\.ts 2\/10 test-results\/kit-shard-2-of-10\.txt --label kit -- /,
      );
      expect(r.shard[0]).not.toContain("--select");
      expect(r.shard[0]).not.toContain("--timings");
    });

    it("in CI with KIT_TIMINGS: the shard is dealt by those timings", () => {
      const r = run({
        env: { CI: "true", KIT_TIMINGS: "ci-shards/kit.json" },
        args: ["--shard=2/10"],
      });
      expect(r.status, r.stderr).toBe(0);
      expect(r.shard).toEqual([
        "pnpm exec tsx tests/_helpers/shard.ts 2/10 test-results/kit-shard-2-of-10.txt --label kit --timings ci-shards/kit.json -- --config apps/docs/playwright.kit.config.ts --grep-invert @visual|@geometry",
      ]);
    });

    it("with --full, which never reaches Playwright", () => {
      const r = run({ args: ["--full"] });
      expect(r.status, r.stderr).toBe(0);
      expect(r.selector).toEqual([]);
      expect(r.shard).toEqual([]);
      expect(r.playwright).toEqual([
        "pnpm exec playwright test --config apps/docs/playwright.kit.config.ts --grep-invert @visual|@geometry",
      ]);
    });

    it.each([
      [["apps/docs/tests/kit/links.spec.ts"]],
      [["links.spec.ts:40"]],
      [["-g", "Button"]],
      [["--grep=Button"]],
      [["--last-failed"]],
      [["--ui"]],
      [["--list"]],
      [["--test-list", "x.txt"]],
      // A bare Playwright file filter names a spec, as before
      // the affected default; it was intersected with the selection.
      [["links"]],
      [["axe-stories"]],
      [["--workers", "2", "links"]],
      [["--project", "chromium-390", "--headed", "docs-pages"]],
      [["-u", "all", "links"]],
    ])("when the caller names the tests: %j", (args) => {
      const r = run({ args });
      expect(r.status, r.stderr).toBe(0);
      expect(r.selector).toEqual([]);
      expect(r.playwright[0]).toContain(args.join(" "));
    });

    it("runs the geometry lint only for a caller who names it", () => {
      const named = run({ args: ["geometry-lint.spec.ts", "-g", "Toast"] });
      expect(named.playwright[0]).toContain("--grep-invert @visual ");
      const rules = run({ args: ["geometry-lint-rules.spec.ts"] });
      expect(rules.playwright[0]).toContain("--grep-invert @visual|@geometry ");
    });

    it.each([
      [["--workers", "2"]],
      [["-j", "50%"]],
      [["--reporter", "line"]],
      [["--project", "chromium", "chromium-390"]],
      [["--retries", "0", "--headed"]],
      [["-u", "all"]],
      [["--grep-invert", "Dark"]],
    ])("a modifier and its value name no tests: %j", (args) => {
      if (!SELECTOR) return; // the selector's call is what it counts
      const r = run({ args, units: "Components/Status & identity/Badge" });
      expect(r.status, r.stderr).toBe(0);
      expect(r.selector).toHaveLength(1);
      expect(r.playwright[0]).toContain(`${args.join(" ")} --test-list `);
    });
  },
);

describe(
  "run-kit-tests.sh ignores a selection it did not make",
  { timeout: 30_000 },
  () => {
    it("with --full, a KIT_SELECTION in the environment narrows nothing", () => {
      const r = run({
        args: ["--full"],
        env: { KIT_SELECTION: "select:/tmp/x.txt" },
      });
      expect(r.status, r.stderr).toBe(0);
      expect(r.shard).toEqual([]);
    });

    it("in CI, neither", () => {
      const r = run({ env: { CI: "true", KIT_SELECTION: "sample" } });
      expect(r.status, r.stderr).toBe(0);
      expect(r.shard).toEqual([]);
      expect(r.stdout).not.toContain("sample:");
    });
  },
);

/**
 * CI's kit gate: a pull request's kit job shards run the
 * units the selection engine chose, handed over as a file. `--select FILE`
 * narrows the list before it is dealt, in CI too, so `--shard=i/N` splits
 * the selection, and the timings still deal it.
 */
describe(
  "run-kit-tests.sh --select FILE: the units ci.yml's kit gate chose",
  { timeout: 30_000 },
  () => {
    function unitsFile(text: string): string {
      const dir = realpathSync(mkdtempSync(join(tmpdir(), "kit-select-")));
      cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
      const file = join(dir, "kit-units.txt");
      writeFileSync(file, text);
      return file;
    }

    it("in CI: deals the selected units over the shards, by the timings", () => {
      const file = unitsFile("Components/Badge\ntests/kit/links.spec.ts\n");
      const r = run({
        env: { CI: "true", KIT_TIMINGS: "ci-shards/kit.json" },
        args: ["--shard=2/3", "--select", file],
      });
      expect(r.status, r.stderr).toBe(0);
      expect(r.selector, "CI never asks the selector itself").toEqual([]);
      expect(r.shard).toEqual([
        `pnpm exec tsx tests/_helpers/shard.ts 2/3 test-results/kit-shard-2-of-3.txt --label kit --select ${file} --timings ci-shards/kit.json -- --config apps/docs/playwright.kit.config.ts --grep-invert @visual|@geometry`,
      ]);
      expect(r.playwright).toEqual([
        "pnpm exec playwright test --config apps/docs/playwright.kit.config.ts --grep-invert @visual|@geometry --test-list test-results/kit-shard-2-of-3.txt",
      ]);
    });

    it("takes --select=FILE too, and the file never reaches Playwright", () => {
      const file = unitsFile("Components/Badge\n");
      const r = run({
        env: { CI: "true" },
        args: ["--shard=1/1", `--select=${file}`],
      });
      expect(r.status, r.stderr).toBe(0);
      expect(r.shard[0]).toContain(`--select ${file}`);
      expect(r.playwright[0]).not.toContain(file);
    });

    it.each([
      ["an empty file", ""],
      ["a missing file", null],
    ])("fails on %s and starts nothing", (_what, text) => {
      const file =
        text === null
          ? join(tmpdir(), "kit-select-does-not-exist.txt")
          : unitsFile(text);
      const r = run({
        env: { CI: "true" },
        args: ["--shard=1/2", "--select", file],
      });
      expect(r.status).toBe(1);
      expect(r.stderr).toMatch(/--select .*names no unit/);
      expect(r.shard).toEqual([]);
      expect(r.playwright).toEqual([]);
    });
  },
);

describe(
  "run-kit-tests.sh in a checkout without the change selector",
  { timeout: 30_000 },
  () => {
    it("runs the sample, says why, and never calls the selector", () => {
      // A checkout of its own: the script, and no scripts/ci-select/.
      const root = realpathSync(
        mkdtempSync(join(tmpdir(), "kit-no-selector-")),
      );
      cleanups.push(() => rmSync(root, { recursive: true, force: true }));
      spawnSync("git", ["init", "-q", root]);
      mkdirSync(join(root, "apps/docs/tests/kit"), { recursive: true });
      writeFileSync(
        join(root, "apps/docs/tests/kit/run-kit-tests.sh"),
        readFileSync(join(ROOT, "apps/docs/tests/kit/run-kit-tests.sh")),
      );
      const r = run({ root, units: "Components/Status & identity/Badge" });
      expect(r.status, r.stderr).toBe(0);
      expect(r.stderr).toContain("no change selector here");
      expect(r.selector).toEqual([]);
      expect(r.shard[0]).toMatch(/shard\.ts 1\/10 /);
      expect(r.shard[0]).not.toContain("--select");
    });
  },
);
