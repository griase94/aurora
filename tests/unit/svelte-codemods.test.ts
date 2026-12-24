// @vitest-environment node
/**
 * The codemod runner (packages/svelte/codemods) and every rule it ships.
 *
 * One test for all rules: each rule module satisfies the contract, and each
 * fixture pair in `fixtures/<rule-id>/` rewrites as written and stays put when
 * the rule runs on its own output. A fixture is `<name>.<ext>.in.txt` with its
 * expected `<name>.<ext>.out.txt`; the rule sees the path `<name>.<ext>`. An
 * optional `<name>.<ext>.manual.txt` lists the manual notes, one per line.
 *
 * The runner itself is proved with a rule written in this file, so the package
 * ships no rule it does not need.
 */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fileTempRoot } from "../_helpers/temp-root";
import {
  globToRegExp,
  loadRules,
  parseArgs,
  ruleProblems,
  runRules,
  selects,
} from "../../packages/svelte/codemods/run.mjs";

const CODEMODS = resolve("packages/svelte/codemods");
const RUNNER = join(CODEMODS, "run.mjs");
const TMP = fileTempRoot("codemods");

type Rule = Parameters<typeof ruleProblems>[0] & {
  apply: (text: string, path: string) => { text: string; manual: string[] };
};

/** Fixture names (`<name>.<ext>`) of a rule, from its `.in.txt` files. */
function fixtureNames(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".in.txt"))
    .map((f) => f.slice(0, -".in.txt".length))
    .sort();
}

/** The contract and fixtures of one rule, as test cases. */
function describeRule(rule: Rule, dir: string) {
  describe(`rule ${rule.id}`, () => {
    it("satisfies the contract", () => {
      expect(ruleProblems(rule)).toEqual([]);
    });
    const names = fixtureNames(dir);
    it("has fixtures", () => {
      expect(names.length).toBeGreaterThan(0);
    });
    for (const name of names) {
      const read = (ext: string) =>
        readFileSync(join(dir, `${name}.${ext}`), "utf8");
      it(`${name}: rewrites as the fixture says`, () => {
        const res = rule.apply(read("in.txt"), name);
        expect(res.text).toBe(read("out.txt"));
        const manualFile = join(dir, `${name}.manual.txt`);
        if (existsSync(manualFile))
          expect(res.manual).toEqual(
            read("manual.txt").split("\n").filter(Boolean),
          );
      });
      it(`${name}: is idempotent`, () => {
        const once = rule.apply(read("in.txt"), name).text;
        expect(rule.apply(once, name).text).toBe(once);
      });
    }
  });
}

const rules = await loadRules();
for (const rule of rules)
  describeRule(rule as Rule, join(CODEMODS, "fixtures", rule.id));

describe("choice-controls, run twice", () => {
  const rule = rules.find((r) => r.id === "choice-controls") as Rule;
  const dir = join(CODEMODS, "fixtures", "choice-controls");
  /** The notes without their line, and without those about a class the run moved. */
  const open = (manual: string[]) =>
    manual
      .map((n) => n.replace(/^line \d+: /, ""))
      .filter((n) => !n.startsWith("Checkbox class moved to boxProps"));

  it.each(fixtureNames(dir))("%s: what was left is reported again", (name) => {
    const first = rule.apply(
      readFileSync(join(dir, `${name}.in.txt`), "utf8"),
      name,
    );
    const second = rule.apply(first.text, name);
    expect(open(second.manual)).toEqual(open(first.manual));
    expect(second.manual).toHaveLength(open(second.manual).length);
  });

  it("keeps the file's own line ending", () => {
    const file = [
      "<script>",
      '  import { Checkbox } from "@aurora/svelte/checkbox";',
      "</script>",
      '<Checkbox labelClass="w-full" />',
      "",
    ].join("\r\n");
    const { text } = rule.apply(file, "a.svelte");
    expect(text).toContain("choice-controls/checkbox");
    expect(text.replaceAll("\r\n", "")).not.toContain("\n");
  });
});

describe("fixtures", () => {
  it("belong to a rule that exists", () => {
    const root = join(CODEMODS, "fixtures");
    const folders = existsSync(root) ? readdirSync(root) : [];
    expect(folders.filter((f) => !rules.some((r) => r.id === f))).toEqual([]);
  });
});

// A rule of the test's own: `oldName` becomes `newName` in .svelte and .ts.
const fake: Rule = {
  id: "fake-rename",
  description: "renames oldName to newName",
  files: "**/*.{svelte,ts}",
  apply(text) {
    const out = text.replaceAll("oldName", "newName");
    return {
      text: out,
      manual: /TODO-old/.test(out) ? ["finish the TODO-old by hand"] : [],
    };
  },
};

describe("the shared fake rule", () => {
  const dir = mkdtempSync(join(TMP, "fixtures-"));
  writeFileSync(join(dir, "a.svelte.in.txt"), "<Button oldName />\n");
  writeFileSync(join(dir, "a.svelte.out.txt"), "<Button newName />\n");
  describeRule(fake, dir);
});

describe("the contract check", () => {
  it("names what a rule lacks", () => {
    expect(ruleProblems({ id: "Bad_Id" } as never)).toEqual([
      'id "Bad_Id" is not kebab-case',
      "Bad_Id: no description",
      "Bad_Id: files is neither a glob nor a predicate",
      "Bad_Id: no apply",
    ]);
  });
});

describe("globs", () => {
  it("match like the rules need them", () => {
    expect(selects("**/*.svelte", "src/a/b.svelte")).toBe(true);
    expect(selects("**/*.svelte", "b.svelte")).toBe(true);
    expect(selects("**/*.{ts,svelte}", "src/b.ts")).toBe(true);
    expect(selects("**/*.{ts,svelte}", "src/b.css")).toBe(false);
    expect(selects("*.svelte", "src/deep/b.svelte")).toBe(true);
    expect(selects("src/*.svelte", "src/deep/b.svelte")).toBe(false);
    expect(selects((p) => p.endsWith(".md"), "x.md")).toBe(true);
    expect(globToRegExp("a.b").test("axb")).toBe(false);
  });
});

describe("the runner", () => {
  function app() {
    const root = mkdtempSync(join(TMP, "app-"));
    mkdirSync(join(root, "src"));
    mkdirSync(join(root, "node_modules"));
    writeFileSync(join(root, "src", "a.svelte"), "<Button oldName />\n");
    writeFileSync(join(root, "src", "b.ts"), "// TODO-old oldName\n");
    writeFileSync(join(root, "src", "c.css"), "oldName {}\n");
    writeFileSync(join(root, "node_modules", "d.ts"), "oldName\n");
    return root;
  }

  it("lists changes without writing, and prints manual notes", () => {
    const root = app();
    const res = runRules({ rules: [fake], paths: ["."], cwd: root });
    expect(res.changed.map((c) => c.path)).toEqual([
      "src/a.svelte",
      "src/b.ts",
    ]);
    expect(res.manual).toEqual([
      {
        path: "src/b.ts",
        rule: "fake-rename",
        note: "finish the TODO-old by hand",
      },
    ]);
    expect(readFileSync(join(root, "src", "a.svelte"), "utf8")).toContain(
      "oldName",
    );
  });

  it("leaves the stylesheet of kept looks alone", () => {
    const root = app();
    writeFileSync(join(root, "src", "aurora-keep.css"), "oldName {}\n");
    const css = { ...fake, files: "**/*.css" };
    const res = runRules({ rules: [css], paths: ["src"], cwd: root });
    expect(res.changed.map((c) => c.path)).toEqual(["src/c.css"]);
  });

  it("writes with write, and a second run changes nothing", () => {
    const root = app();
    runRules({ rules: [fake], paths: ["src"], write: true, cwd: root });
    expect(readFileSync(join(root, "src", "a.svelte"), "utf8")).toBe(
      "<Button newName />\n",
    );
    expect(readFileSync(join(root, "src", "c.css"), "utf8")).toBe(
      "oldName {}\n",
    );
    expect(
      runRules({ rules: [fake], paths: ["src"], cwd: root }).changed,
    ).toEqual([]);
  });

  it("parses its options", () => {
    expect(
      parseArgs(["--write", "--rule", "a,b", "--rule=c", "src"]),
    ).toMatchObject({
      write: true,
      check: false,
      ruleIds: ["a", "b", "c"],
      paths: ["src"],
    });
    expect(() => parseArgs(["--nope"])).toThrow(/unknown option/);
  });

  describe("on the command line", () => {
    const rulesDir = mkdtempSync(join(TMP, "rules-"));
    writeFileSync(
      join(rulesDir, "fake-rename.mjs"),
      `export default { id: "fake-rename", description: "renames", files: "**/*.svelte",
         apply: (t) => ({ text: t.replaceAll("oldName", "newName"), manual: ["look at it"] }) };\n`,
    );
    const cli = (cwd: string, ...args: string[]) =>
      spawnSync(process.execPath, [RUNNER, "--rules-dir", rulesDir, ...args], {
        cwd,
        encoding: "utf8",
      });

    it("--check exits 1 when a rule would change a file, and prints the notes", () => {
      const root = app();
      const r = cli(root, "--check", "src");
      expect(r.status).toBe(1);
      expect(r.stdout).toContain("would rewrite src/a.svelte (fake-rename)");
      expect(r.stdout).toContain("src/a.svelte: look at it");
      expect(readFileSync(join(root, "src", "a.svelte"), "utf8")).toContain(
        "oldName",
      );
    });

    it("--help and -h print the usage and exit 0", () => {
      for (const flag of ["--help", "-h"]) {
        const r = cli(app(), flag);
        expect(r.status).toBe(0);
        expect(r.stdout).toContain("usage: aurora-codemods");
        expect(r.stdout).toContain("--write");
        expect(r.stderr).toBe("");
      }
    });

    it("says a run without --write is a dry run, and names the flag", () => {
      const root = app();
      const dry = cli(root, "src");
      expect(dry.stdout).toMatch(/dry run: nothing was written.*--write/);
      // A check says by its exit code what is left; it asks for no rewrite.
      expect(cli(root, "--check", "src").stdout).not.toContain("dry run");
      expect(cli(root, "--write", "src").stdout).not.toContain("dry run");
    });

    it("counts manual notes apart and lists them as path:line", () => {
      const root = app();
      writeFileSync(
        join(rulesDir, "noted.mjs"),
        `export default { id: "noted", description: "notes", files: "**/*.ts",
           apply: (t) => ({ text: t, manual: ["line 7: check it", "no line here"] }) };\n`,
      );
      try {
        const r = cli(root, "--rule", "noted", "src");
        expect(r.stdout).toContain("manual, finish by hand (2):");
        expect(r.stdout).toContain("  src/b.ts:7: check it");
        expect(r.stdout).toContain("  src/b.ts: no line here");
        expect(r.stdout).toContain(
          "0 file(s) to rewrite, 2 manual note(s), 3 scanned",
        );
      } finally {
        rmSync(join(rulesDir, "noted.mjs"));
      }
    });

    it("--write rewrites, then --check passes", () => {
      const root = app();
      expect(cli(root, "--write", "src").status).toBe(0);
      expect(cli(root, "--check", "src").status).toBe(0);
    });

    it("refuses an unknown rule, a missing path and a dangling --rule with exit 2", () => {
      const root = app();
      expect(cli(root, "--rule", "nope", "src").status).toBe(2);
      expect(cli(root).status).toBe(2);
      expect(cli(root, "src", "--rule").status).toBe(2);
      expect(cli(root, "nowhere").status).toBe(2);
    });

    it("runs when reached through a symlinked package folder, as under pnpm", () => {
      const root = app();
      const link = join(mkdtempSync(join(TMP, "link-")), "aurora-svelte");
      symlinkSync(CODEMODS, link);
      const r = spawnSync(
        process.execPath,
        [join(link, "run.mjs"), "--rules-dir", rulesDir, "--check", "src"],
        { cwd: root, encoding: "utf8" },
      );
      expect(r.status).toBe(1);
      expect(r.stdout).toContain("would rewrite src/a.svelte");
    });
  });
});
