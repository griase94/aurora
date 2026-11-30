// @vitest-environment node
/**
 * The per-file verdict of axe-stories.spec.ts under KIT_MECHANICS
 * (apps/docs/tests/kit/_helpers/file-verdict.ts). A story that threw never reached its
 * scans, so the exemptions only it would have fired read as stale: next to
 * "did not finish" the verdict listed spurious "stale exemptions".
 * The flag-off per-title test, which stops at the first throw, never judged
 * staleness then either.
 */
import { describe, expect, it, vi } from "vitest";
import { fileFailures } from "../../apps/docs/tests/kit/_helpers/file-verdict";

const stories = [{ id: "a--one" }, { id: "a--two" }];

describe("the per-file axe verdict", () => {
  it("does not judge staleness when a story threw", () => {
    const stale = vi.fn(() => ["A: knownIssues[0] … update the entry"]);
    expect(
      fileFailures({
        stories,
        thrown: new Map([["a--two", "Dark: story crashed"]]),
        blocking: () => [],
        stale,
      }),
    ).toEqual(["a--two did not finish\nDark: story crashed"]);
    // Not called at all: the call records the stale rows of the G3 ledger.
    expect(stale).not.toHaveBeenCalled();
  });

  it("judges staleness when every story finished", () => {
    expect(
      fileFailures({
        stories,
        thrown: new Map(),
        blocking: (s) => (s.id === "a--one" ? ["Light: label (1 node)"] : []),
        stale: () => ["A: knownIssues[0] … update the entry"],
      }),
    ).toEqual([
      "axe violations on a--one\nLight: label (1 node)",
      "stale exemptions:\n  A: knownIssues[0] … update the entry",
    ]);
  });

  it("is green when every story finished clean and nothing is stale", () => {
    expect(
      fileFailures({
        stories,
        thrown: new Map(),
        blocking: () => [],
        stale: () => [],
      }),
    ).toEqual([]);
    expect(
      fileFailures({
        stories,
        thrown: new Map(),
        blocking: () => [],
        stale: null,
      }),
    ).toEqual([]);
  });

  it("asks for the blocking violations of the stories that finished, in order", () => {
    const blocking = vi.fn(() => []);
    fileFailures({
      stories,
      thrown: new Map([["a--one", "Light: x"]]),
      blocking,
      stale: null,
    });
    expect(blocking.mock.calls).toEqual([[{ id: "a--two" }]]);
  });
});
