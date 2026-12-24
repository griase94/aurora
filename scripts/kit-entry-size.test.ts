// @vitest-environment node
/**
 * The size of the package's entries against a base: what counts as loaded at
 * once, how much an entry may grow without a reason, and that a commit's
 * sources measured beside the checkout weigh the same as in it.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fileTempRoot } from "../tests/_helpers/temp-root.js";
import { publicEntries } from "./aurora-entries.mjs";
import {
  FLOOR,
  FRAME,
  FRAME_NAME,
  changed,
  compareSizes,
  entryName,
  fileShares,
  grewText,
  limit,
  measureCommit,
  measureTree,
  overText,
  rowText,
  splitSize,
} from "./kit-entry-size.mjs";

const TMP = fileTempRoot("entry-size");

const size = (now: number, later = 0) => ({ now, later });
const compare = (
  base: Record<string, ReturnType<typeof size>>,
  head: Record<string, ReturnType<typeof size>>,
) => compareSizes(new Map(Object.entries(base)), new Map(Object.entries(head)));

describe("what grew", () => {
  const row = (
    base: Record<string, number> | undefined,
    head: Record<string, number>,
  ) =>
    compareSizes(
      new Map([["popover", { ...size(1000), files: base }]]),
      new Map([["popover", { ...size(2000), files: head }]]),
    )[0]!;

  it("adds up a file over the chunks, by its path in the tree", () => {
    const module = (length: number) => ({
      code: length
        ? `//#region a/path\n${"x".repeat(length)}\n//#endregion`
        : null,
    });
    expect(
      fileShares(
        [
          { modules: { "/t/src/a.svelte": module(10), "/t/b.ts": module(0) } },
          {
            modules: {
              "/t/src/a.svelte?svelte&type=style": module(5),
              "/other/c.ts": module(9),
              "\0rolldown/runtime.js": module(7),
            },
          },
        ],
        "/t",
      ),
    ).toEqual({ "src/a.svelte": 15 });
  });

  it("names the files with the largest growth first", () => {
    expect(
      grewText(row({ a: 10, b: 10, c: 30 }, { a: 15, b: 10, c: 5, d: 90 })),
    ).toBe("grew, in characters before compression: d +90 (new here), a +5");
    expect(grewText(row({}, { a: 1, b: 2, c: 3 }), 2)).toMatch(
      /c \+3 \(new here\), b \+2 \(new here\), and 1 more$/,
    );
  });

  it("says nothing where nothing grew or a side has no files", () => {
    expect(grewText(row({ a: 10 }, { a: 4 }))).toBe("");
    expect(grewText(row(undefined, { a: 4 }))).toBe("");
  });
});

describe("splitSize", () => {
  const chunk = (
    fileName: string,
    imports: string[] = [],
    isEntry = false,
  ) => ({
    fileName,
    imports,
    isEntry,
    code: `export const name = "${fileName}";`,
  });

  it("counts the entry with all it imports at once, and the rest on opening", () => {
    const one = splitSize([chunk("e.js", [], true)]).now;
    const s = splitSize([
      chunk("e.js", ["a.js"], true),
      chunk("a.js", ["b.js"]),
      chunk("b.js", ["a.js"]),
      chunk("sheet.js", ["b.js", "deep.js"]),
      chunk("deep.js"),
    ]);
    expect(s.now).toBeGreaterThan(one * 2);
    expect(s.now).toBeLessThan(one * 4);
    expect(s.later).toBeGreaterThan(0);
    expect(s.later).toBeLessThan(s.now);
  });
});

describe("the room", () => {
  it("is a tenth of the base, and never less than the floor", () => {
    expect(limit(10_000, 0.1)).toBe(11_000);
    expect(limit(700, 0.1)).toBe(700 + FLOOR);
  });

  it("asks for a reason past it, not at it", () => {
    const [at] = compare({ table: size(10_000) }, { table: size(11_000) });
    const [past] = compare({ table: size(10_000) }, { table: size(11_001) });
    expect(at?.over).toEqual([]);
    expect(past?.over).toEqual(["now"]);
    expect(overText(past!)).toBe(
      "more than 10 % over its base at once (10000 B, up to 11000 B without a reason)",
    );
  });

  it("is smaller for the frame, which every page loads", () => {
    const grow = { base: size(40_000), head: size(41_000) };
    const [frame, table] = compare(
      { [FRAME_NAME]: grow.base, table: grow.base },
      { [FRAME_NAME]: grow.head, table: grow.head },
    );
    expect(frame?.over).toEqual(["now"]);
    expect(table?.over).toEqual([]);
  });

  it("is counted apart for what loads on opening", () => {
    const [row] = compare(
      { popover: size(2_000, 10_000) },
      { popover: size(2_000, 14_000) },
    );
    expect(row?.over).toEqual(["later"]);
    expect(rowText(row!)).toBe(
      "popover: at once 2000 B; on opening 14000 B, +4000 B (+40.0 %)",
    );
  });

  it("asks about what loads on opening also where the whole stays within its room", () => {
    const [grown] = compare(
      { dialog: size(40_000, 500) },
      { dialog: size(40_000, 4_500) },
    );
    expect(grown?.over).toEqual(["later"]);
    const [first] = compare(
      { [FRAME_NAME]: size(45_000) },
      { [FRAME_NAME]: size(45_000, 900) },
    );
    expect(first?.over).toEqual(["later"]);
  });

  it("does not take code that moves to 'on opening' for growth, only the way back", () => {
    const early = { "date-field": size(30_000, 0) };
    const late = { "date-field": size(12_000, 18_500) };
    expect(compare(early, late)[0]?.over).toEqual([]);
    expect(compare(late, early)[0]?.over).toEqual(["now"]);
    // The room is a tenth of what moved, not a free pass beside it.
    const grown = { "date-field": size(12_000, 20_000) };
    const [row] = compare(early, grown);
    expect(row?.over).toEqual(["later"]);
    expect(overText(row!)).toContain(
      'on opening, with what left "at once" (18000 B, up to 19800 B',
    );
  });

  it("does not exist for a new entry or a removed one", () => {
    const [fresh, gone] = compare({ old: size(900) }, { meter: size(50_000) });
    expect(fresh?.over).toEqual([]);
    expect(rowText(fresh!)).toBe("meter: at once 50000 B, new");
    expect(gone?.over).toEqual([]);
    expect(rowText(gone!)).toBe("old: gone");
    expect([fresh, gone].map((r) => changed(r!))).toEqual([true, true]);
  });
});

describe("the package's entries", () => {
  it("have every name the frame bundles", () => {
    const names = publicEntries().map((e) => entryName(e.specifier));
    expect(FRAME.filter((n) => !names.includes(n))).toEqual([]);
  });

  // Vitest sets NODE_ENV=test, and Vite builds for production only when it
  // says so: measured that way, every entry was 100 to 200 B larger.
  it("are measured as a production build, and the caller's NODE_ENV stays", async () => {
    const before = process.env["NODE_ENV"];
    const sizes = await measureTree(undefined, ["popover"]);
    expect(process.env["NODE_ENV"]).toBe(before);
    // Its phone sheet loads on opening, and is the larger part.
    const popover = sizes.get("popover")!;
    expect(popover.later).toBeGreaterThan(popover.now);

    const link = join(mkdtempSync(join(TMP, "link-")), "size.mjs");
    symlinkSync(resolve("scripts/kit-entry-size.mjs"), link);
    const env = { ...process.env };
    delete env["NODE_ENV"];
    const r = spawnSync(
      process.execPath,
      [link, "--base", "HEAD", "--only", "popover"],
      { encoding: "utf8", env },
    );
    expect(r.stderr).toBe("");
    expect(r.stdout).toContain(`popover: at once ${popover.now} B`);
  }, 120_000);

  const clean =
    spawnSync("git", ["diff", "--quiet", "HEAD", "--", "packages"]).status ===
    0;
  it.skipIf(!clean)(
    "weigh the same from a commit's sources as in the checkout",
    async () => {
      const only = ["popover", "parse/iban", "sveltekit", FRAME_NAME];
      expect(await measureCommit("HEAD", only)).toEqual(
        await measureTree(undefined, only),
      );
    },
    120_000,
  );

  // A named entry stands in a table, not in a folder: the checkout's table
  // names files that a base from before them does not have.
  it("are the base's own where the checkout has a named entry more, or one less", async () => {
    const root = mkdtempSync(join(TMP, "repo-"));
    const git = (...args: string[]) => {
      const r = spawnSync(
        "git",
        ["-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args],
        { cwd: root, encoding: "utf8" },
      );
      expect(r.status, r.stderr).toBe(0);
    };
    const put = (file: string, text: string) => {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      writeFileSync(join(root, file), text);
    };
    const table = (...names: string[]) =>
      put(
        "scripts/aurora-entries.mjs",
        `export const publicEntries = () => ${JSON.stringify(
          names.map((n) => ({
            specifier: `@aurora/svelte/${n}`,
            file: `packages/${n}.js`,
          })),
        )};\n`,
      );
    put("packages/old.js", "export const old = 1;\n");
    table("old");
    git("init", "--quiet");
    git("add", ".");
    git("commit", "--quiet", "-m", "base");
    put("packages/fresh.js", "export const fresh = 1;\n");
    table("fresh");
    const base = await measureCommit("HEAD", undefined, root);
    expect([...base.keys()]).toEqual(["old", FRAME_NAME]);
  }, 60_000);

  it("are refused by a name that is none", () => {
    const r = spawnSync(
      process.execPath,
      ["scripts/kit-entry-size.mjs", "--base", "HEAD", "--only", "popovr"],
      { encoding: "utf8" },
    );
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("no entry popovr");
  }, 60_000);
});
