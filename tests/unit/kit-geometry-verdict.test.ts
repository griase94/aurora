// @vitest-environment node
/**
 * The geometry lint's list (apps/docs/tests/kit/geometry-lint.known.json) and
 * the verdict that reads it: an entry excuses one part, says why, and falls
 * out once its finding is gone.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GEOMETRY_RULES } from "../../apps/docs/tests/kit/_helpers/geometry-lint";
import {
  judgeGeometry,
  type Excuse,
  type Seen,
} from "../../apps/docs/tests/kit/_helpers/geometry-verdict";

const box = { x: 0, y: 0, width: 10, height: 10 };
const seen = (over: Partial<Seen> = {}): Seen => ({
  rule: "glyph-centre",
  target: 'toast · div "Saved"',
  detail: "-5 px across",
  box,
  story: "feedback-toast--faces",
  width: 390,
  theme: "Light",
  ...over,
});
const excuse = (over: Partial<Excuse> = {}): Excuse => ({
  story: "feedback-toast--faces",
  rule: "glyph-centre",
  target: "toast",
  kind: "known",
  reason: "a grid tile keeps an inherited justify-content",
  owner: "overlays",
  ...over,
});
const judge = (s: Seen[], e: Excuse[], widths = [320, 390]) =>
  judgeGeometry({
    seen: s,
    excuses: e,
    stories: ["feedback-toast--faces", "feedback-toast--long"],
    widths,
  });

describe("judgeGeometry", () => {
  it("joins one fault over its widths and themes", () => {
    const { faults } = judge(
      [seen(), seen({ theme: "Dark" }), seen({ width: 320, theme: "Dark" })],
      [],
    );
    expect(faults).toHaveLength(1);
    expect(faults[0]!.where).toBe("390, 320 Dark");
  });

  it("excuses the named part and nothing beside it", () => {
    const other = seen({ target: 'button · button "Undo"' });
    const { faults, stale } = judge([seen(), other], [excuse()]);
    expect(faults.map((f) => f.target)).toEqual([other.target]);
    expect(stale).toEqual([]);
  });

  it("does not excuse another rule, story or width", () => {
    const wrong = [
      excuse({ rule: "contrast" }),
      excuse({ story: "feedback-toast--long" }),
      excuse({ widths: [320] }),
    ];
    for (const e of wrong) expect(judge([seen()], [e]).faults).toHaveLength(1);
  });

  it("reaches every story of a page with --*", () => {
    const e = excuse({ story: "feedback-toast--*" });
    expect(judge([seen()], [e]).faults).toEqual([]);
    const near = seen({ story: "feedback-toaster--faces" });
    expect(judge([near], [e]).faults).toHaveLength(1);
  });

  it("calls an entry stale when its finding is gone", () => {
    expect(judge([], [excuse()]).stale).toHaveLength(1);
  });

  it("judges staleness only on stories and widths it measured", () => {
    expect(judge([], [excuse({ story: "other-page--a" })]).stale).toEqual([]);
    expect(judge([], [excuse({ widths: [3440] })]).stale).toEqual([]);
  });
});

describe("geometry-lint.known.json", () => {
  const list = JSON.parse(
    readFileSync("apps/docs/tests/kit/geometry-lint.known.json", "utf8"),
  ) as Excuse[];

  it("names one part and a reason in every entry", () => {
    for (const e of list) {
      const where = `${e.story} ${e.rule}`;
      expect(Object.keys(GEOMETRY_RULES), where).toContain(e.rule);
      expect(e.story, where).toMatch(/^[a-z0-9äöüß-]+--([a-z0-9äöüß-]+|\*)$/);
      expect(e.target.trim().length, where).toBeGreaterThan(2);
      expect(e.reason.trim().length, where).toBeGreaterThan(20);
      expect(["allow", "known"], where).toContain(e.kind);
      // A fault that waits for its fix says whose it is.
      if (e.kind === "known") expect(e.owner, where).toBeTruthy();
    }
  });
});
