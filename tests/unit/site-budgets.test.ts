// @vitest-environment node
/**
 * The docs site's growing budgets (apps/docs/scripts/site-budgets.mjs): a
 * recorded baseline plus fixed room, read by check-atlas-budgets.mjs and
 * check-handbook-budgets.mjs. The rule, the file's shape
 * and what a line says are judged here, and the Atlas check runs on a tiny build;
 * the Handbook's has kit-handbook-budgets.test.ts.
 */
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fileTempRoot } from "../_helpers/temp-root";
import {
  BASELINE_PATH,
  budgetOf,
  grown,
  HEADROOM,
  NEARLY,
  parseBaselines,
  readBaselines,
  rebaselineHint,
  roomNote,
} from "../../apps/docs/scripts/site-budgets.mjs";

const REPO = resolve(".");
const FILE = readFileSync(resolve(REPO, BASELINE_PATH), "utf8");
type Budget = Record<string, unknown>;
/** Every budget of the repository's file, with numbers of this test's own. */
const GOOD = (() => {
  const place = "apps/docs/src/lib/kit/showcase";
  const file = JSON.parse(FILE) as Record<"atlas" | "handbook", object>;
  const fixed = (group: object) =>
    Object.fromEntries(
      Object.keys(group).map((name): [string, Budget] => [
        name,
        { limit: 432_000, why: `at most 432000: ${place}` },
      ]),
    );
  const atlas = fixed(file.atlas);
  atlas["singleShare"] = {
    bytes: 3_000_000,
    specimens: 80,
    why: `3000000 + 10 %, 80 specimens: ${place}`,
  };
  return { atlas, handbook: fixed(file.handbook) };
})();
/** The same with one Handbook budget changed. */
const withPreviewCss = (change: Budget) => ({
  ...GOOD,
  handbook: {
    ...GOOD.handbook,
    previewCss: { ...GOOD.handbook["previewCss"], ...change },
  },
});
const parse = (o: unknown) => () => parseBaselines(JSON.stringify(o));

describe("site budgets", () => {
  it("reads the repository's baselines", () => {
    const b = readBaselines(REPO);
    expect(b.atlas.singleShare.specimens).toBeGreaterThan(0);
    expect(JSON.parse(FILE)).toHaveProperty("about");
  });

  it("refuses a file that is not the shape the checks read", () => {
    expect(parse(GOOD)).not.toThrow();
    expect(parse({ ...GOOD, extra: 1 })).toThrow(/unknown key "extra"/);
    expect(parse({ atlas: GOOD.atlas })).toThrow(/"handbook" is missing/);
    expect(
      parse({ ...GOOD, atlas: { ...GOOD.atlas, js: { bytes: 1 } } }),
    ).toThrow(/unknown budget "atlas\.js"/);
    expect(
      parse({ ...GOOD, atlas: { ...GOOD.atlas, cssShare: { bytes: 23.7 } } }),
    ).toThrow(/"atlas\.cssShare\.bytes" is not a positive whole number/);
    expect(parse(withPreviewCss({ bytes: 1 }))).toThrow(
      /"handbook\.previewCss" has both a baseline and a limit/,
    );
    expect(
      parse({
        ...GOOD,
        atlas: { ...GOOD.atlas, singleShare: { bytes: 3_000_000 } },
      }),
    ).toThrow(/"atlas\.singleShare\.specimens"/);
    expect(
      parse({
        ...GOOD,
        handbook: { ...GOOD.handbook, previewJs: { bytes: 1, note: "x" } },
      }),
    ).toThrow(/unknown field "handbook\.previewJs\.note"/);
    expect(() => parseBaselines("{")).toThrow(/not JSON/);
  });

  it("refuses an entry that was changed without its reason", () => {
    expect(parse(withPreviewCss({ limit: 460_000 }))).toThrow(
      /"handbook\.previewCss" was changed, but not its reason .*find what grew first/,
    );
    expect(parse(withPreviewCss({ why: undefined }))).toThrow(
      /"handbook\.previewCss" has no reason/,
    );
    // The same number as a baseline is 10 % more, and fewer specimens leave
    // more of them their own room.
    const { limit, ...asBaseline } = GOOD.handbook["previewCss"]!;
    expect(
      parse({
        ...GOOD,
        handbook: {
          ...GOOD.handbook,
          previewCss: { ...asBaseline, bytes: limit },
        },
      }),
    ).toThrow(/"handbook\.previewCss" was changed/);
    const singleShare = { ...GOOD.atlas["singleShare"], specimens: 1 };
    expect(parse({ ...GOOD, atlas: { ...GOOD.atlas, singleShare } })).toThrow(
      /"atlas\.singleShare" was changed/,
    );
  });

  it.each([
    "",
    "bumped to make the check pass",
    "the build got larger, the cause is not known",
    "<what grew, with its file or folder, and why it has to>",
    "utilities and/or tokens",
    "a new story in packages/svelte/src/lib/no-such-folder",
    "raised in apps/docs/site-budgets.json",
    "bumped so CI is green, see apps/docs",
    "raised for the packages",
  ])("refuses a reason that names no place: %j", (text) => {
    expect(
      parse(withPreviewCss({ limit: 460_000, why: `at most 460000: ${text}` })),
    ).toThrow(/names no file/);
  });

  it.each([
    "pnpm-lock.yaml: a new Storybook major",
    "the icons of `apps/docs/.storybook/main.ts`.",
    "DESIGN.md's new tokens",
  ])("takes a reason that names a file: %j", (text) => {
    expect(
      parse(withPreviewCss({ why: `at most 432000: ${text}` })),
    ).not.toThrow();
  });

  it("takes a new number with its reason, as a limit or as a baseline", () => {
    const text =
      "grew from 412 KB -> 447 KB, the <Table> stories in packages/svelte/src/lib/components.";
    expect(
      parse(withPreviewCss({ limit: 460_000, why: `at most 460000: ${text}` })),
    ).not.toThrow();
    const previewCss = { bytes: 447_000, why: `447000 + 10 %: ${text}` };
    const read = parseBaselines(
      JSON.stringify({ ...GOOD, handbook: { ...GOOD.handbook, previewCss } }),
    );
    expect(budgetOf(read.handbook.previewCss)).toBe(491_700);
    expect(
      budgetOf(parseBaselines(JSON.stringify(GOOD)).handbook.previewCss),
    ).toBe(432_000);
  });

  it("grants each baseline its room, in whole bytes", () => {
    expect(HEADROOM).toBe(0.1);
    expect(grown(24_000)).toBe(26_400);
    expect(grown(3_685_801)).toBe(4_054_381);
  });

  it("prints the room left, and says when it is nearly used up", () => {
    const base = 100_000;
    const budget = grown(base);
    expect(roomNote(base, budget, base)).toBe(
      "room 10.0 KB (9 % of the budget)",
    );
    const nearly = budget - Math.floor(NEARLY * HEADROOM * base) + 1;
    expect(roomNote(nearly, budget, base)).toMatch(/: nearly used up/);
    expect(roomNote(nearly, budget)).not.toMatch(/nearly/);
    expect(roomNote(budget + 1500, budget, base)).toBe("1.5 KB over");
  });

  it("names the value to record when the room is used up", () => {
    const hint = rebaselineHint("atlas.singleShare", {
      bytes: 4_100_000,
      specimens: 95,
    });
    expect(hint).toContain(
      '"atlas.singleShare": {"bytes":4100000,"specimens":95,"why":"4100000 + 10 %, 95 specimens: <',
    );
    expect(hint).toContain(BASELINE_PATH);
    expect(hint).toMatch(/^find what grew first/);
  });
});

// The Atlas job builds Atlas first; here the check runs on a build of a few bytes.
describe("check-atlas-budgets", () => {
  const TMP = fileTempRoot("atlas-budgets");
  const run = ({ single = 1000, frameFiles = 1 } = {}) => {
    const root = mkdtempSync(join(TMP, "case-"));
    const docs = join(root, "apps/docs");
    const multi = join(docs, "storybook-static/showcase");
    mkdirSync(multi, { recursive: true });
    mkdirSync(join(docs, "storybook-static/showcase-single"));
    // Its budgets, and the repository beside its build: a reason may name any
    // file of it, and Tailwind resolves from it.
    writeFileSync(join(root, BASELINE_PATH), FILE);
    for (const [from, to, own] of [
      [REPO, root, ["apps", ".git"]],
      [
        join(REPO, "apps/docs"),
        docs,
        ["storybook-static", "site-budgets.json"],
      ],
    ] as const)
      for (const name of readdirSync(from))
        if (!(own as readonly string[]).includes(name))
          symlinkSync(join(from, name), join(to, name));
    const page = (files: number) =>
      `<link rel="stylesheet" href="./a.css">${'<script type="module" src="./a.js"></script>'.repeat(files)}`;
    writeFileSync(join(multi, "index.html"), page(1));
    writeFileSync(join(multi, "frame.html"), page(frameFiles));
    writeFileSync(join(multi, "a.js"), "export {};");
    writeFileSync(join(multi, "a.css"), "a{color:red}");
    writeFileSync(
      join(docs, "storybook-static/showcase-single/index.html"),
      "x".repeat(single),
    );
    const r = spawnSync(
      "node",
      [join(REPO, "apps/docs/scripts/check-atlas-budgets.mjs"), root],
      { encoding: "utf8" },
    );
    return { code: r.status, out: `${r.stdout}${r.stderr}` };
  };

  it("passes a small build and prints a line for every budget", () => {
    const { code, out } = run();
    expect(out.match(/^✓ .+$/gm)).toHaveLength(5);
    expect(out).toContain("· single file total");
    expect(code).toBe(0);
  });

  it("asks what grew when a budget is over", () => {
    const { code, out } = run({ single: 20_000_000, frameFiles: 500 });
    expect(out).toMatch(
      /✗ over budget: single file.*find what grew first.*"atlas\.singleShare": \{"bytes":20000000,/,
    );
    expect(out).toMatch(
      /✗ over budget: frame entry preloads 500 files.*"atlas\.frameFiles": \{"limit":500,/,
    );
    expect(code).toBe(1);
  });
});
