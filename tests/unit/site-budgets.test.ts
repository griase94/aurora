// @vitest-environment node
/**
 * The docs site's growing budgets (apps/docs/scripts/site-budgets.mjs): a
 * recorded baseline plus fixed room, read by check-atlas-budgets.mjs and
 * check-handbook-budgets.mjs. The checks themselves need builds; the rule,
 * the file's shape and what a line says are judged here.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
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
const GOOD = JSON.parse(FILE) as {
  atlas: Record<string, Budget>;
  handbook: Record<string, Budget>;
};
/** The repository's file with one Handbook budget changed. */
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
    expect(GOOD).toHaveProperty("about");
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

  it("refuses a number that was raised without its reason", () => {
    expect(parse(withPreviewCss({ limit: 460_000 }))).toThrow(
      /"handbook\.previewCss" is 460000, and its reason is not about that number .*find what grew first/,
    );
    expect(parse(withPreviewCss({ why: undefined }))).toThrow(
      /"handbook\.previewCss" has no reason/,
    );
  });

  it.each([
    "",
    "bumped",
    "just bumped, as requested in the task",
    "raised as asked, the cause is unknown",
    "the build is larger now, not checked what grew",
    "<what grew, and why it has to>",
  ])("refuses a reason that names nothing: %j", (text) => {
    expect(
      parse(withPreviewCss({ limit: 460_000, why: `460000: ${text}` })),
    ).toThrow(/does not say what grew/);
  });

  it("takes a raised number with its reason, as a limit or as a baseline", () => {
    const text = "the calendar's two stories bring its grid utilities";
    const { why: _, limit: __, ...none } = GOOD.handbook["previewCss"]!;
    expect(
      parse(withPreviewCss({ limit: 460_000, why: `460000: ${text}` })),
    ).not.toThrow();
    const asBaseline = {
      ...GOOD,
      handbook: {
        ...GOOD.handbook,
        previewCss: { ...none, bytes: 447_000, why: `447000: ${text}` },
      },
    };
    const read = parseBaselines(JSON.stringify(asBaseline));
    expect(budgetOf(read.handbook.previewCss)).toBe(491_700);
    expect(budgetOf(readBaselines(REPO).handbook.previewCss)).toBe(432_000);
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
      '"atlas.singleShare": {"bytes":4100000,"specimens":95,"why":"4100000: <',
    );
    expect(hint).toContain(BASELINE_PATH);
    expect(hint).toMatch(/^find what grew first/);
  });
});
