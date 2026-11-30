// @vitest-environment node
/**
 * The G3 ledger comparison (apps/docs/tests/kit/_helpers/ab-ledger.ts) is the proof the
 * kit mechanics flag rests on, so its own verdicts are pinned here: a finding
 * only one arm made, a different node count and a missing story all fail the
 * comparison; analysis rows never do.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  diffLedgers,
  missedSettles,
  readLedger,
  type LedgerRow,
} from "../../apps/docs/tests/kit/_helpers/ab-ledger";

const row = (over: Partial<LedgerRow>): LedgerRow => ({
  kind: "story-axe",
  project: "chromium",
  id: "components-actions-button--states",
  pass: "Dark",
  rule: "color-contrast",
  value: { nodes: 2, judged: 2, known390: false },
  ...over,
});

// Every ledger directory of this file, removed when it ends
// (tests/unit/test-temp-cleanup.test.ts).
const ROOT = mkdtempSync(join(tmpdir(), "kit-ledger-"));
afterAll(() => rmSync(ROOT, { recursive: true, force: true }));

function ledger(rows: LedgerRow[]): Map<string, LedgerRow[]> {
  const dir = mkdtempSync(join(ROOT, "run-"));
  // Two worker files, as parallel workers write them.
  const half = Math.ceil(rows.length / 2);
  writeFileSync(
    join(dir, "chromium-0-1.jsonl"),
    rows
      .slice(0, half)
      .map((r) => JSON.stringify(r))
      .join("\n") + "\n",
  );
  writeFileSync(
    join(dir, "chromium-1-2.jsonl"),
    rows
      .slice(half)
      .map((r) => JSON.stringify(r))
      .join("\n"),
  );
  return readLedger(dir);
}

describe("the G3 ledger comparison", () => {
  it("calls two runs with the same findings identical, in any file order", () => {
    const a = ledger([row({}), row({ pass: "Light", rule: "label" })]);
    const b = ledger([row({ pass: "Light", rule: "label" }), row({})]);
    expect(diffLedgers(a, b)).toEqual({
      onlyA: [],
      onlyB: [],
      differ: [],
      same: 2,
    });
  });

  it("reports a violation only one arm found", () => {
    const diff = diffLedgers(ledger([row({})]), ledger([]));
    expect(diff.onlyA).toHaveLength(1);
    expect(diffLedgers(ledger([]), ledger([row({})])).onlyB).toHaveLength(1);
  });

  it("reports a different node count for the same violation", () => {
    const diff = diffLedgers(
      ledger([row({})]),
      ledger([row({ value: { nodes: 3, judged: 3, known390: false } })]),
    );
    expect(diff.differ).toHaveLength(1);
  });

  it("does not compare node targets: generated ids differ between documents", () => {
    const diff = diffLedgers(
      ledger([row({ info: [["#bits-12"]] })]),
      ledger([row({ info: [["#bits-40"]] })]),
    );
    expect(diff.same).toBe(1);
  });

  it("never compares the analysis rows, which differ by design", () => {
    const settle = row({
      kind: "settle",
      rule: "",
      value: { needed: true, late: false },
    });
    const nav = row({ kind: "navigation", rule: "", value: { channel: 3 } });
    const diff = diffLedgers(ledger([settle, nav]), ledger([]));
    expect(diff).toEqual({ onlyA: [], onlyB: [], differ: [], same: 0 });
  });

  it("tells a story that went red in one arm from one that stayed green", () => {
    const green = row({
      kind: "story-verdict",
      pass: "",
      rule: "",
      value: "green",
    });
    const red = { ...green, value: "red" };
    expect(diffLedgers(ledger([green]), ledger([red])).differ).toHaveLength(1);
  });

  it("flags a scan the probe called still where the full loop found motion", () => {
    const settle = (value: { needed: boolean; late: boolean }) =>
      row({ kind: "settle", rule: "", value });
    const rows = ledger([
      settle({ needed: false, late: false }),
      settle({ needed: true, late: true }),
      settle({ needed: true, late: false }),
      { ...settle({ needed: false, late: true }), id: "late-one" },
    ]);
    expect(missedSettles(rows).map((r) => r.id)).toEqual(["late-one"]);
  });
});
