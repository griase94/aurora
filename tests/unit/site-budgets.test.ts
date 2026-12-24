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
  grown,
  HEADROOM,
  NEARLY,
  parseBaselines,
  readBaselines,
  rebaselineHint,
  roomNote,
} from "../../apps/docs/scripts/site-budgets.mjs";

const REPO = resolve(".");
const GOOD = {
  atlas: {
    singleShare: { bytes: 3_000_000, specimens: 80 },
    cssShare: { bytes: 24_000 },
  },
  handbook: {
    previewCss: { bytes: 400_000 },
    previewJs: { bytes: 900_000 },
    pageChunk: { bytes: 500_000 },
  },
};
const parse = (o: unknown) => () => parseBaselines(JSON.stringify(o));

describe("site budgets", () => {
  it("reads the repository's baselines", () => {
    const b = readBaselines(REPO);
    expect(b.atlas.singleShare.specimens).toBeGreaterThan(0);
    expect(
      JSON.parse(readFileSync(resolve(REPO, BASELINE_PATH), "utf8")),
    ).toHaveProperty("about");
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
    expect(
      parse({
        ...GOOD,
        atlas: { ...GOOD.atlas, singleShare: { bytes: 3_000_000 } },
      }),
    ).toThrow(/"atlas\.singleShare\.specimens"/);
    expect(
      parse({
        ...GOOD,
        handbook: { ...GOOD.handbook, previewJs: { bytes: 1, why: "x" } },
      }),
    ).toThrow(/unknown field "handbook\.previewJs\.why"/);
    expect(() => parseBaselines("{")).toThrow(/not JSON/);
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
      `"atlas.singleShare": {"bytes":4100000,"specimens":95} in ${BASELINE_PATH}`,
    );
    expect(hint).toMatch(/say why in the pull request/);
  });
});
