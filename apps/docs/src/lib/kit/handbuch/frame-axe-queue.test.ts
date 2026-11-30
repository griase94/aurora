import { beforeEach, describe, expect, it, vi } from "vitest";

// axe-core throws "Axe is already running" when two runs overlap. The mock
// does the same, so a regression in the queue fails here by name.
let running = 0;
let maxRunning = 0;
const run = vi.fn(async () => {
  if (running > 0) throw new Error("Axe is already running.");
  running += 1;
  maxRunning = Math.max(maxRunning, running);
  await new Promise((done) => setTimeout(done, 15));
  running -= 1;
  return { violations: [] };
});
vi.mock("axe-core", () => ({ default: { run } }));

import { runAxeHere } from "./frame";

describe("runAxeHere", () => {
  // The lane shuffles test order: each test starts from zero.
  beforeEach(() => {
    run.mockClear();
    running = 0;
    maxRunning = 0;
  });

  it("runs overlapping requests one after the other", async () => {
    const results = await Promise.all([
      runAxeHere(),
      runAxeHere(),
      runAxeHere(),
    ]);
    expect(results).toEqual([[], [], []]);
    expect(run).toHaveBeenCalledTimes(3);
    expect(maxRunning).toBe(1);
  });

  it("keeps serving requests after a failed run", async () => {
    run.mockRejectedValueOnce(new Error("boom"));
    await expect(runAxeHere()).rejects.toThrow("boom");
    await expect(runAxeHere()).resolves.toEqual([]);
  });

  it("skips document-level rules for an inline scope, and keeps every rule in a frame", async () => {
    await runAxeHere({} as Element);
    const inline = (run.mock.calls[0] as unknown[])[1] as {
      rules: Record<string, { enabled: boolean }>;
    };
    expect(inline.rules["landmark-no-duplicate-banner"]).toEqual({
      enabled: false,
    });
    expect(inline.rules["color-contrast"]).toEqual({ enabled: true });
    await runAxeHere();
    const frame = (run.mock.calls[1] as unknown[])[1] as {
      rules: Record<string, unknown>;
    };
    expect(Object.keys(frame.rules)).toEqual(["color-contrast"]);
  });
});
