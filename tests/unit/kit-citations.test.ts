// @vitest-environment node
/**
 * Every `file:line` a Handbuch page cites INTO THE KIT still says what it
 * said when the page was written.
 *
 * The rendered-page check (apps/docs/tests/kit/links.spec.ts) can only see that a cited
 * file exists and that the line is in bounds. A citation that moved inside its
 * file stays in bounds: when a change added seven lines to button.svelte, the
 * Button page went on citing `button.svelte:143-148` for `cta` while those
 * lines had become `link`. Here each range cited into kit source (components,
 * themes, src/app.css, apps/docs/src/lib/kit) is pinned to a hash of its lines in
 * apps/docs/tests/kit/citations/, one file per citing page.
 *
 * What fails, and what does not (delta review, replayed against recent
 * main): a CHANGED block, an unresolvable, unpinned, out-of-bounds or trivial
 * citation, an orphaned pin. A MOVED block fails the change that moved it: a
 * moved citation into a file that differs from the base (a pull request's base
 * in CI, origin/main in a checkout) is its to fix. Moved by an earlier merge, it only warns:
 * its content is intact, the site renders its current lines (kit-gen →
 * generated/kit-citations.json), and the Nightly sweeps the numbers with
 * `--fix` and reports them. Citations into app code (routes, e2e, server, configs)
 * are never pinned: app PRs move them every week, so they only have to exist
 * and be in bounds. The mechanics are in apps/docs/scripts/kit-citations.ts.
 *
 * Fast lane, no build: it reads the page sources, not the rendered site.
 */
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  blockHash,
  check,
  citationsBase,
  citationsIn,
  failures,
  isKitSource,
  key,
  pages,
  parseCitations,
  pinFileName,
  planFix,
  readLock,
  repoFiles,
  stoodAtBase,
  touchedFiles,
  writeLock,
  type Finding,
} from "../../apps/docs/scripts/kit-citations";
import { rewriteCitations } from "../../apps/docs/.storybook/remark-current-citations";

describe("Handbuch citations", () => {
  it("every cited range resolves, is in bounds and still holds the pinned lines", () => {
    const { findings } = check();
    expect(
      failures(findings).map((f) => f.message),
      "re-read each named citation, correct the page, then `pnpm kit:citations --pin <page:line>`; moved blocks: `pnpm kit:citations --fix`",
    ).toEqual([]);
  });

  it("the lock holds no range that no page cites any more", () => {
    const { live } = check();
    expect(
      Object.keys(readLock()).filter((k) => !live.has(k)),
      "orphaned pins: any `pnpm kit:citations --pin <page:line>` drops them",
    ).toEqual([]);
  });

  it("the one file for every page does not come back", () => {
    // A merge can keep it by mistake; nothing would read it, and its pins with it.
    expect(
      existsSync(
        join(process.cwd(), "apps/docs/tests/kit/citations.lock.json"),
      ),
      "delete it: the pins are in apps/docs/tests/kit/citations/, one file per page",
    ).toBe(false);
  });

  it("names a pin file after its page", () => {
    expect(pinFileName("apps/docs/src/lib/kit/foundations/A.mdx")).toBe(
      "apps--docs--src--lib--kit--foundations--A.mdx.json",
    );
  });

  it("writes one file per page, leaves an unchanged one alone and drops an emptied one", () => {
    const dir = mkdtempSync(join(tmpdir(), "kit-citations-pins-"));
    try {
      const file = (page: string) => join(dir, pinFileName(page));
      writeFileSync(join(dir, "README.md"), "kept\n");
      writeLock(
        new Map([
          ["p/b.mdx → x.ts:9", "h3"],
          ["p/a.mdx → x.ts:2", "h2"],
          ["p/a.mdx → x.ts:1", "h1"],
        ]),
        dir,
      );
      expect(readFileSync(file("p/a.mdx"), "utf8")).toBe(
        '{\n  "page": "p/a.mdx",\n  "pins": {\n    "x.ts:1": "h1",\n    "x.ts:2": "h2"\n  }\n}\n',
      );
      expect(readLock(dir)).toEqual({
        "p/a.mdx → x.ts:1": "h1",
        "p/a.mdx → x.ts:2": "h2",
        "p/b.mdx → x.ts:9": "h3",
      });

      const long = new Date(0);
      utimesSync(file("p/a.mdx"), long, long);
      writeLock(
        new Map([
          ["p/a.mdx → x.ts:1", "h1"],
          ["p/a.mdx → x.ts:2", "h2"],
        ]),
        dir,
      );
      expect(statSync(file("p/a.mdx")).mtimeMs).toBe(0);
      expect(readdirSync(dir).sort()).toEqual([
        "README.md",
        pinFileName("p/a.mdx"),
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("refuses a pin file that is malformed or not named after its page", () => {
    const dir = mkdtempSync(join(tmpdir(), "kit-citations-pins-"));
    try {
      const path = join(dir, pinFileName("p/a.mdx"));
      writeFileSync(path, '{ "page": "p/b.mdx", "pins": {} }\n');
      expect(() => readLock(dir)).toThrow(/belong in p--b\.mdx\.json/);
      writeFileSync(path, '{ "page": "p/a.mdx" }\n');
      expect(() => readLock(dir)).toThrow(/expected/);
      writeFileSync(path, "<<<<<<< ours\n");
      expect(() => readLock(dir)).toThrow(/not JSON/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("refuses two pages whose names would share one pin file", () => {
    const dir = mkdtempSync(join(tmpdir(), "kit-citations-pins-"));
    try {
      expect(() =>
        writeLock(
          new Map([
            ["a/b--c.mdx → x.ts:1", "h1"],
            ["a--b/c.mdx → x.ts:2", "h2"],
          ]),
          dir,
        ),
      ).toThrow(/would share the pin file a--b--c\.mdx\.json/);
      expect(readdirSync(dir)).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("bites: a moved block is found where it went, an edited one is not", () => {
    const before = ["a", "b", "c", "d"];
    const after = ["new", "a", "b", "c", "d"];
    const pinned = blockHash(before, 2, 3);
    expect(blockHash(after, 2, 3)).not.toBe(pinned);
    expect(blockHash(after, 3, 4)).toBe(pinned);
    expect(blockHash(["a", "B", "c"], 2, 2)).not.toBe(blockHash(before, 2, 2));
    // Indentation is formatting, not content.
    expect(blockHash(["  b"], 1, 1)).toBe(blockHash(["b"], 1, 1));
  });

  it("reads the citation forms the pages use: a bare line, a range and a list", () => {
    // A kit fixture, not a page of any application: the parser takes the text
    // and a resolver, so the forms are pinned without a tracked file.
    const resolve = (written: string) => ({
      file: `packages/svelte/src/lib/components/ui/card/${written.split(":")[0]}`,
    });
    const text = [
      "A bare line: `Card.svelte:12`.",
      "A range: `Card.svelte:12-20`.",
      "A list: `Card.svelte:12, 30-35`.",
    ].join("\n");
    const got = parseCitations("fixture.mdx", text, resolve);
    const raws = got.map((c) => c.raw);
    expect(raws.some((r) => /^Card\.svelte:\d+$/.test(r))).toBe(true);
    expect(raws.some((r) => /^Card\.svelte:\d+-\d+$/.test(r))).toBe(true);
    const list = got.find((c) => c.ranges.length > 1);
    expect(list?.file).toBe(
      "packages/svelte/src/lib/components/ui/card/Card.svelte",
    );
    expect(list?.ranges).toEqual([
      { start: 12, end: 12 },
      { start: 30, end: 35 },
    ]);
  });

  it("a moved block fails the change that touched its file, and only warns for anybody else", () => {
    const cited = "packages/svelte/src/lib/components/ui/button/button.svelte";
    const moved = {
      kind: "moved",
      citation: { file: cited },
    } as unknown as Finding;
    const changed = { kind: "changed", citation: { file: cited } } as Finding;
    // This change moved the lines: it fixes them (`--fix`).
    expect(
      failures([moved, changed], { strict: false, touched: new Set([cited]) }),
    ).toEqual([moved, changed]);
    // An earlier merge moved them: the Nightly sweeps them, nobody goes red.
    expect(
      failures([moved, changed], {
        strict: false,
        touched: new Set(["src/routes/app/+page.svelte"]),
      }),
    ).toEqual([changed]);
    // It touched the file, but the block was out of place before: not its to fix.
    expect(
      failures([moved, changed], {
        strict: false,
        touched: new Set([cited]),
        stood: () => false,
      }),
    ).toEqual([changed]);
    // No base: warn.
    expect(
      failures([moved, changed], { strict: false, touched: null }),
    ).toEqual([changed]);
    // A local sweep fails on every moved block.
    expect(failures([moved, changed], { strict: true, touched: null })).toEqual(
      [moved, changed],
    );
  });

  it("reads the touched files from the diff against the base, and refuses a base git cannot find", () => {
    const dir = mkdtempSync(join(tmpdir(), "kit-citations-"));
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd: dir, encoding: "utf8" });
    git("init", "-q", "-b", "main");
    git("config", "user.email", "test@example.invalid");
    git("config", "user.name", "test");
    writeFileSync(join(dir, "a.svelte"), "one\n");
    writeFileSync(join(dir, "b.svelte"), "one\n");
    git("add", ".");
    git("commit", "-qm", "base");
    writeFileSync(join(dir, "a.svelte"), "zero\none\n");
    git("commit", "-qam", "change");
    expect([...(touchedFiles("HEAD~1", dir) ?? [])]).toEqual(["a.svelte"]);
    // An edit that is not committed yet counts.
    writeFileSync(join(dir, "b.svelte"), "zero\none\n");
    expect([...(touchedFiles("HEAD~1", dir) ?? [])]).toEqual([
      "a.svelte",
      "b.svelte",
    ]);
    expect(touchedFiles("", dir)).toBeNull();
    expect(() => touchedFiles("no-such-base", dir)).toThrow(
      /the citations' base no-such-base/,
    );

    // The base nobody names: the pull request's in CI, else origin/main where there is one.
    expect(citationsBase(dir, { GITHUB_EVENT_NAME: "pull_request" })).toBe(
      "HEAD^1",
    );
    expect(citationsBase(dir, {})).toBe("");
    git("update-ref", "refs/remotes/origin/main", "HEAD~1");
    expect(citationsBase(dir, {})).toBe("origin/main");
    expect(citationsBase(dir, { KIT_CITATIONS_BASE: "" })).toBe("");

    // a.svelte's "one" stood on line 1 at the base: this change moved it. A block that
    // was not there at the base either was moved by an earlier merge.
    const moved = (pinned: string) =>
      ({
        kind: "moved",
        range: { start: 1, end: 1 },
        pinned: blockHash([pinned], 1, 1),
        citation: { file: "a.svelte" },
      }) as unknown as Finding;
    expect(stoodAtBase(moved("one"), "HEAD~1", dir)).toBe(true);
    expect(stoodAtBase(moved("two"), "HEAD~1", dir)).toBe(false);
  });

  it("lists the files without git by walking the folder, skipping what git would not list", () => {
    const dir = mkdtempSync(join(tmpdir(), "kit-citations-nogit-"));
    try {
      const put = (rel: string) => {
        mkdirSync(join(dir, dirname(rel)), { recursive: true });
        writeFileSync(join(dir, rel), "x\n");
      };
      for (const f of [
        "packages/svelte/src/lib/components/ui/a/A.stories.svelte",
        "apps/docs/src/lib/kit/Page.mdx",
        "apps/docs/.storybook/main.ts",
        "DESIGN.md",
        "node_modules/x/index.js",
        "apps/docs/src/lib/kit/generated/kit-status.json",
        "apps/docs/storybook-static/index.html",
        "packages/svelte/dist/index.js",
        ".claude/worktrees/w/DESIGN.md",
      ])
        put(f);
      expect(repoFiles(dir)).toEqual([
        "DESIGN.md",
        "apps/docs/.storybook/main.ts",
        "apps/docs/src/lib/kit/Page.mdx",
        "packages/svelte/src/lib/components/ui/a/A.stories.svelte",
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("cites and pins the kit only — packages/ and the docs app", () => {
    expect(
      isKitSource("packages/svelte/src/lib/components/ui/button/button.svelte"),
    ).toBe(true);
    expect(isKitSource("src/app.css")).toBe(false);
    expect(isKitSource("apps/docs/.storybook/preview.css")).toBe(true);
    expect(isKitSource("packages/tokens/src/lib/aurora.css")).toBe(true);
    expect(isKitSource("apps/docs/src/lib/kit/handbuch/Stage.svelte")).toBe(
      true,
    );
    expect(isKitSource("src/routes/app/+layout.svelte")).toBe(false);
    expect(isKitSource("tests/e2e/beitrag-jahresfeld.spec.ts")).toBe(false);
    expect(isKitSource("eslint.config.js")).toBe(false);
    // A named root file that moves with the kit is citable; its folder is not.
    expect(isKitSource("tests/unit/helpers/aurora-contrast-pairs.ts")).toBe(
      true,
    );
    expect(isKitSource("tests/unit/helpers/german-copy.ts")).toBe(false);
    expect(isKitSource("src/lib/components/layout/PageHeader.svelte")).toBe(
      false,
    );
    // An application's own stories are its workshop's, not the Handbook's.
    expect(pages().some((p) => p.startsWith("src/"))).toBe(false);
    expect(
      Object.keys(readLock()).every((k) =>
        isKitSource(k.split(" → ")[1]?.replace(/:[\d-]+$/, "") ?? ""),
      ),
      "the lock pins only kit source",
    ).toBe(true);
  });

  it("checks every range span of a cell, not only the one that names the file", () => {
    const cell =
      "| the server refuses | it shows | `Dialog.svelte:261-271`, `883-895`, `9, 12-14` |";
    const resolve = () => ({ file: "src/lib/components/x/Dialog.svelte" });
    const found = parseCitations(
      "src/lib/components/x/Dialog.mdx",
      cell,
      resolve,
    );
    expect(
      found.map((c) => ({ raw: c.raw, file: c.file, ranges: c.ranges })),
    ).toEqual([
      {
        raw: "Dialog.svelte:261-271",
        file: "src/lib/components/x/Dialog.svelte",
        ranges: [{ start: 261, end: 271 }],
      },
      {
        raw: "883-895",
        file: "src/lib/components/x/Dialog.svelte",
        ranges: [{ start: 883, end: 895 }],
      },
      {
        raw: "9, 12-14",
        file: "src/lib/components/x/Dialog.svelte",
        ranges: [
          { start: 9, end: 9 },
          { start: 12, end: 14 },
        ],
      },
    ]);
    // Each continuation knows where it is written and which path it carries on.
    const second = found[1]!;
    expect(cell.slice(second.column, second.column + second.raw.length)).toBe(
      "883-895",
    );
    expect(second.continues).toBe("Dialog.svelte");
    // A number span in prose, or one after a span that is no citation, is not one.
    expect(
      parseCitations("p.mdx", "type `12102026` and `5`, `1999`", resolve),
    ).toEqual([]);
    expect(
      parseCitations("p.mdx", "`Dialog.svelte:3 here`, `5`", resolve).map(
        (c) => c.raw,
      ),
    ).toEqual(["Dialog.svelte:3"]);
  });

  it("a kit page's second ranges are read and pinned", () => {
    const page =
      "packages/svelte/src/lib/components/ui/field-group/FieldGroup.mdx";
    const second = citationsIn(page).filter((c) => c.continues !== undefined);
    expect(second.map((c) => c.raw)).toEqual(
      expect.arrayContaining(["106-123"]),
    );
    const lock = readLock();
    for (const c of second)
      for (const r of c.ranges)
        expect(lock[key(c, r)], key(c, r)).toBeDefined();
  });

  it("--fix writes ranges that moved onto each other's old lines in one pass", () => {
    // Contributing.mdx: `src/app.css:30`, `:36` and `:42`, all moved
    // by six lines. Applied one by one, 30 became 36 and was then moved again.
    const page = "apps/docs/src/lib/kit/workshop/Contributing.mdx";
    const text =
      "lines (`src/app.css:30`, `src/app.css:36`,\n`src/app.css:42`; and `Dialog.svelte:5`, `30`)";
    const source = Array.from({ length: 60 }, (_, i) => `line ${i + 1} body`);
    const resolve = (w: string) => ({
      file: w.endsWith("app.css")
        ? "src/app.css"
        : "src/lib/components/Dialog.svelte",
    });
    const cited = parseCitations(page, text, resolve);
    const findings: Finding[] = cited.map((c) => ({
      citation: c,
      range: c.ranges[0]!,
      kind: "moved",
      movedTo: c.ranges[0]!.start + 6,
      message: "",
    }));
    const lock = Object.fromEntries(
      cited.map((c) => [key(c, c.ranges[0]!), `old-${c.raw}`]),
    );
    const plan = planFix(
      findings,
      lock,
      () => text,
      () => source,
    );
    expect(plan.pages.get(page)).toBe(
      "lines (`src/app.css:36`, `src/app.css:42`,\n`src/app.css:48`; and `Dialog.svelte:11`, `36`)",
    );
    // Every new key is hashed from the source at its new place, none copied.
    for (const [k, start] of [
      [`${page} → src/app.css:36`, 36],
      [`${page} → src/app.css:42`, 42],
      [`${page} → src/app.css:48`, 48],
      [`${page} → src/lib/components/Dialog.svelte:36`, 36],
    ] as const) {
      expect(plan.lock[k], k).toBe(blockHash(source, start, start));
    }
    expect(plan.done).toContain(`${page}:2 src/app.css:42 → src/app.css:48`);
    expect(plan.done).toContain(
      `${page}:2 Dialog.svelte:30 → Dialog.svelte:36`,
    );
  });

  it("a lines-only span continues only a span that is the whole citation, as the site reads it", () => {
    const text = "a (`see Dialog.svelte:12`, `40`) b (`Dialog.svelte:5`, `30`)";
    const cited = parseCitations("src/stories/kit/cont.mdx", text, () => ({
      file: "src/lib/components/Dialog.svelte",
    }));
    expect(cited.map((c) => [c.raw, c.continues])).toEqual([
      ["Dialog.svelte:12", undefined],
      ["Dialog.svelte:5", undefined],
      ["30", "Dialog.svelte"],
    ]);
  });

  it("--fix re-pins only the moved range; a changed or unpinned range keeps its lock entry", () => {
    const page = "src/stories/kit/fix-pins.mdx";
    const text = "rows (`Dialog.svelte:10, 40, 70`)";
    const source = Array.from({ length: 90 }, (_, i) => `line ${i + 1} body`);
    const [c] = parseCitations(page, text, () => ({
      file: "src/lib/components/Dialog.svelte",
    }));
    expect(c?.ranges.map((r) => r.start)).toEqual([10, 40, 70]);
    const [moved, changed] = [c!.ranges[0]!, c!.ranges[1]!];
    const findings: Finding[] = [
      { citation: c!, range: moved, kind: "moved", movedTo: 13, message: "" },
      { citation: c!, range: changed, kind: "changed", message: "" },
    ];
    const at = (n: number) => `${page} → src/lib/components/Dialog.svelte:${n}`;
    // 70 was never pinned.
    const lock = { [at(10)]: "pin-10", [at(40)]: "pin-40-reviewed" };
    const plan = planFix(
      findings,
      lock,
      () => text,
      () => source,
    );
    expect(plan.pages.get(page)).toBe("rows (`Dialog.svelte:13, 40, 70`)");
    expect(plan.lock[at(13)]).toBe(blockHash(source, 13, 13));
    // The CHANGED range keeps its reviewed pin, so the finding survives.
    expect(plan.lock[at(40)]).toBe("pin-40-reviewed");
    expect(plan.lock[at(70)]).toBeUndefined();
  });

  it("the site renders a moved continuation span at its current lines", () => {
    const tree = {
      type: "tableCell",
      children: [
        { type: "inlineCode", value: "Dialog.svelte:230-259" },
        { type: "text", value: ", " },
        { type: "inlineCode", value: "533-542" },
        { type: "text", value: " and " },
        { type: "inlineCode", value: "533-542" },
      ],
    };
    rewriteCitations(tree, {
      "Dialog.svelte:533-542": "Dialog.svelte:546-555",
    });
    expect(tree.children.map((c) => c.value)).toEqual([
      "Dialog.svelte:230-259",
      ", ",
      "546-555",
      " and ",
      // Not after a citation's span: a number, not a citation.
      "533-542",
    ]);
  });
});
