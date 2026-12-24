// @vitest-environment node
/**
 * The geometry lint's list (apps/docs/tests/kit/geometry-lint.known) and
 * the verdict that reads it: an entry excuses one part, says why, and falls
 * out once its finding is gone.
 */
import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import {
  GEOMETRY_RULES,
  UNSIZED_RULES,
} from "../../apps/docs/tests/kit/_helpers/geometry-lint";
import {
  judgeGeometry,
  readExcuses,
  type Excuse,
  type Seen,
} from "../../apps/docs/tests/kit/_helpers/geometry-verdict";

const box = { x: 0, y: 0, width: 10, height: 10 };
const seen = (over: Partial<Seen> = {}): Seen => ({
  rule: "glyph-centre",
  part: "toast · div",
  name: "Saved",
  size: 5,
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
  part: "toast · div",
  max: 5.5,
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
    const other = seen({ part: "button · button", name: "Undo" });
    const { faults, stale } = judge([seen(), other], [excuse()]);
    expect(faults.map((f) => f.target)).toEqual(['button · button "Undo"']);
    expect(stale).toEqual([]);
  });

  it("does not excuse another rule, story, part, name, width or theme", () => {
    const wrong = [
      excuse({ rule: "contrast" }),
      excuse({ story: "feedback-toast--long" }),
      excuse({ widths: [320] }),
      excuse({ theme: "Dark" }),
      excuse({ part: "toast" }),
      excuse({ name: "Deleted" }),
    ];
    for (const e of wrong) expect(judge([seen()], [e]).faults).toHaveLength(1);
  });

  it("does not excuse a fault that grew", () => {
    expect(judge([seen({ size: 6 })], [excuse()]).faults).toHaveLength(1);
    expect(judge([seen()], [excuse({ max: undefined })]).faults).toHaveLength(
      1,
    );
  });

  it("counts every entry that fits as used", () => {
    const two = [excuse(), excuse({ name: "Saved" })];
    expect(judge([seen()], two)).toEqual({ faults: [], stale: [] });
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

describe("geometry-lint.known", () => {
  const list = readExcuses("apps/docs/tests/kit/geometry-lint.known");

  it("names one part and a reason in every entry", () => {
    for (const e of list) {
      const where = `${e.story} ${e.rule}`;
      expect(Object.keys(GEOMETRY_RULES), where).toContain(e.rule);
      expect(e.story, where).toMatch(/^[a-z0-9äöüß-]+--([a-z0-9äöüß-]+|\*)$/);
      // A bare tag is every button of the story: then its words name it.
      expect(e.part.includes(" · ") || !!e.name, where).toBe(true);
      const sized = !UNSIZED_RULES.includes(e.rule);
      expect(typeof e.max === "number", `${where}: max`).toBe(sized);
      expect(e.reason.trim().length, where).toBeGreaterThan(20);
      expect(["allow", "known"], where).toContain(e.kind);
      // A fault that waits for its fix says whose it is.
      if (e.kind === "known") expect(e.owner, where).toBeTruthy();
    }
  });
});

describe("data-kit-dont", () => {
  it("is written by DoDont alone: it takes a part out of the lint", () => {
    const files = execFileSync(
      "git",
      ["grep", "-l", "data-kit-dont", "--", "packages", "apps/docs/src"],
      { encoding: "utf8" },
    );
    expect(files.trim().split("\n")).toEqual([
      "apps/docs/src/lib/kit/handbuch/DoDont.svelte",
    ]);
  });
});
