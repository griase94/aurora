import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FRESH_DELAY_MS, resetAnnouncer } from "../../../a11y/announce.js";
import { deFallback } from "../../../locales/de/index.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { BUSY_DELAY_MS } from "../_shared/timing.js";
import Progress from "./Progress.svelte";
import Jobs from "./Progress.test.svelte";

afterEach(() => {
  cleanup();
  setAuroraFallback();
});

const slot = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot="${name}"]`);
const text = (name: string) =>
  slot(name)?.textContent?.replace(/\s+/g, " ").trim();
const bar = () => document.querySelector<HTMLElement>('[role="progressbar"]')!;
const attr = (name: string) => bar().getAttribute(name);
const spoken = () => attr("aria-valuetext");
const fill = () => slot("progress-track")?.dataset["fill"];
const stage = () => slot("progress")?.dataset["state"];
const base = {
  label: "Uploading receipt.pdf",
  value: 40,
  delay: "none",
} as const;

describe("Progress: words", () => {
  it("says the share, rounded down below the whole", () => {
    render(Progress, base);
    expect(text("progress-readout")).toBe("40%");
    expect(spoken()).toBe("40%");
    cleanup();
    render(Progress, { ...base, value: 99.9 });
    expect(text("progress-readout")).toBe("99%");
    cleanup();
    render(Progress, { ...base, value: 0.4 });
    expect(text("progress-readout")).toBe("0%");
    expect(fill()).toBe("part");
  });

  it("counts things, or says the caller's words", () => {
    render(Progress, { ...base, value: 1200, max: 24000, readout: "of" });
    expect(text("progress-readout")).toBe("1,200 of 24,000");
    expect(text("progress-value")).toBe("1,200");
    cleanup();
    render(Progress, {
      ...base,
      value: 7,
      max: 24,
      readout: (s) => `${s.format(s.max - s.value)} to go`,
    });
    expect(text("progress-readout")).toBe("17 to go");
    expect(spoken()).toBe("17 to go");
  });

  it("does not ask the caller's words for a stage that has its own", () => {
    const readout = vi.fn(() => "words");
    render(Progress, { ...base, value: 100, readout });
    expect(text("progress-readout")).toBe("Finishing");
    cleanup();
    render(Progress, { ...base, value: null, readout });
    expect(text("progress-readout")).toBe("Running");
    expect(readout).not.toHaveBeenCalled();
  });

  it("speaks German from the pack", () => {
    setAuroraFallback(deFallback);
    render(Progress, { ...base, state: "failed", onRetry: () => {} });
    expect(text("progress-readout")).toBe("Fehlgeschlagen");
    expect(spoken()?.replace(/\s/g, " ")).toBe("Fehlgeschlagen, 40 %");
    expect(screen.getByRole("button").textContent?.trim()).toBe(
      "Erneut versuchen",
    );
  });

  it("takes an instance's own words", () => {
    render(Progress, {
      ...base,
      state: "failed",
      messages: { jobFailed: "File too large" },
    });
    expect(text("progress-readout")).toBe("File too large");
  });

  it("lets a pause be heard between label and words", () => {
    render(Progress, base);
    expect(slot("progress")?.textContent?.replace(/\s+/g, " ").trim()).toBe(
      "Uploading receipt.pdf, 40%",
    );
  });
});

describe("Progress: role and values", () => {
  it("is a progressbar named by its label", () => {
    render(Progress, { ...base, value: 6, max: 24 });
    expect(
      screen.getByRole("progressbar", { name: "Uploading receipt.pdf" }),
    ).toBe(bar());
    expect(attr("aria-valuemin")).toBe("0");
    expect(attr("aria-valuemax")).toBe("24");
    expect(attr("aria-valuenow")).toBe("6");
  });

  it("bare: the root is the bar, with no words", () => {
    render(Progress, {
      layout: "bare",
      "aria-label": "Upload",
      value: 40,
      delay: "none",
    });
    expect(screen.getByRole("progressbar", { name: "Upload" })).toBe(
      slot("progress"),
    );
    expect(slot("progress")?.textContent?.trim()).toBe("");
    expect(spoken()).toBe("40%");
  });

  it.each([
    ["null", null, 100],
    ["NaN", Number.NaN, 100],
    ["no whole", 5, 0],
    ["a whole that is no number", 5, Number.NaN],
  ])("%s: running, and no number", (_, value, max) => {
    render(Progress, { ...base, value, max });
    expect(text("progress-readout")).toBe("Running");
    expect(spoken()).toBe("Running");
    expect(bar().hasAttribute("aria-valuenow")).toBe(false);
    expect(fill()).toBe("unknown");
    expect(slot("progress-travel")).not.toBeNull();
  });

  it.each([100, 130])(
    "at %d of 100 it is finishing, not done",
    (value) => {
      render(Progress, { ...base, value });
      expect(stage()).toBe("finishing");
      expect(text("progress-readout")).toBe("Finishing");
      expect(attr("aria-valuenow")).toBe("100");
      expect(slot("progress-glyph")).toBeNull();
      expect(fill()).toBe("all");
    },
  );

  it("below zero is nothing done", () => {
    render(Progress, { ...base, value: -5 });
    expect(attr("aria-valuenow")).toBe("0");
    expect(fill()).toBe("none");
  });
});

describe("Progress: the end", () => {
  it.each([
    ["the last share", 40],
    ["no share", null],
  ])("done is full, with a check, after %s", (_, value) => {
    render(Progress, { ...base, value, state: "done" });
    expect(stage()).toBe("done");
    expect(text("progress-readout")).toBe("Done");
    expect(slot("progress-glyph")).not.toBeNull();
    expect(fill()).toBe("all");
    expect(attr("aria-valuenow")).toBe("100");
  });

  it("failed rests where it stopped, and says where", () => {
    render(Progress, { ...base, state: "failed" });
    expect(text("progress-readout")).toBe("Failed");
    expect(spoken()).toBe("Failed, 40%");
    expect(attr("aria-valuenow")).toBe("40");
    expect(fill()).toBe("part");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("failed without a share claims none", () => {
    render(Progress, { ...base, value: null, state: "failed" });
    expect(spoken()).toBe("Failed");
    expect(bar().hasAttribute("aria-valuenow")).toBe(false);
    expect(fill()).toBe("none");
  });

  it("the retry stands only beside a failure, and hands its focus to the bar", async () => {
    const onRetry = vi.fn();
    const { rerender } = render(Progress, { ...base, onRetry });
    expect(screen.queryByRole("button")).toBeNull();
    await rerender({ state: "failed" });
    const button = screen.getByRole("button", { name: "Try again" });
    button.focus();
    await fireEvent.click(button);
    expect(onRetry).toHaveBeenCalledOnce();
    await rerender({ state: "running", value: 0 });
    await tick();
    expect(document.activeElement).toBe(bar());
  });

  it("takes no focus that was somewhere else", async () => {
    const { rerender } = render(Progress, {
      ...base,
      state: "failed",
      onRetry: () => {},
    });
    await rerender({ state: "running" });
    await tick();
    expect(document.activeElement).not.toBe(bar());
  });

  it("a second failure gives the focus back to the retry", async () => {
    const { rerender } = render(Progress, {
      ...base,
      state: "failed",
      onRetry: () => {},
    });
    screen.getByRole("button").focus();
    await rerender({ state: "running" });
    await tick();
    expect(document.activeElement).toBe(bar());
    await rerender({ state: "failed" });
    await tick();
    expect(document.activeElement).toBe(screen.getByRole("button"));
  });

  it("failed at the whole does not say a share", () => {
    const readout = vi.fn(() => "0 to go");
    render(Progress, { ...base, value: 100, state: "failed", readout });
    expect(spoken()).toBe("Failed");
    expect(readout).not.toHaveBeenCalled();
  });

  it("the share can go and come back", async () => {
    const { rerender } = render(Progress, base);
    await rerender({ value: null });
    expect(fill()).toBe("unknown");
    expect(bar().hasAttribute("aria-valuenow")).toBe(false);
    await rerender({ value: 60 });
    expect(fill()).toBe("part");
    expect(attr("aria-valuenow")).toBe("60");
  });

  it("jumps back and travels forward", async () => {
    const { rerender } = render(Progress, base);
    const jumps = () => slot("progress-track")!.hasAttribute("data-jump");
    expect(jumps()).toBe(false);
    await rerender({ value: 20 });
    expect(jumps()).toBe(true);
    await rerender({ value: 30 });
    expect(jumps()).toBe(false);
  });
});

describe("Progress: time", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetAnnouncer();
  });
  afterEach(() => {
    cleanup();
    resetAnnouncer();
    vi.useRealTimers();
  });

  const waiting = () => slot("progress")!.hasAttribute("data-waiting");
  const region = () => slot("announcer")?.textContent ?? "";
  const pass = async (ms: number) => {
    await vi.advanceTimersByTimeAsync(ms);
    await tick();
  };
  /** What is in the region once a message had time to arrive. */
  const heard = async () => {
    await pass(FRESH_DELAY_MS);
    return region();
  };
  /** Until the region is empty again. */
  const quiet = () => pass(2000);
  const job = { label: "Uploading receipt.pdf", value: 0 };

  it("keeps its place hidden until the delay is over", async () => {
    render(Progress, job);
    await pass(BUSY_DELAY_MS - 1);
    expect(waiting()).toBe(true);
    await pass(1);
    expect(waiting()).toBe(false);
  });

  it("waits as long as it is told", async () => {
    render(Progress, { ...job, delay: "none" });
    expect(waiting()).toBe(false);
    cleanup();
    render(Progress, { ...job, delay: 1000 });
    await pass(999);
    expect(waiting()).toBe(true);
    await pass(1);
    expect(waiting()).toBe(false);
  });

  it("shows a failure and a result at once", async () => {
    const { rerender } = render(Progress, job);
    await rerender({ state: "failed" });
    expect(waiting()).toBe(false);
    cleanup();
    render(Progress, { ...job, state: "done" });
    expect(waiting()).toBe(false);
  });

  it("says the start, half and the end, each once", async () => {
    const { rerender } = render(Progress, job);
    await pass(BUSY_DELAY_MS - 1);
    expect(region()).toBe("");
    await pass(1);
    expect(await heard()).toBe("Uploading receipt.pdf, 0%");
    await quiet();
    for (const value of [10, 30, 49]) {
      await rerender({ value });
      expect(await heard()).toBe("");
    }
    await rerender({ value: 52 });
    expect(await heard()).toBe("Uploading receipt.pdf, 52%");
    await quiet();
    for (const value of [70, 40, 60, 100]) {
      await rerender({ value });
      expect(await heard()).toBe("");
    }
    await rerender({ state: "done" });
    expect(await heard()).toBe("Uploading receipt.pdf, Done");
    await quiet();
    await rerender({ value: 100 });
    expect(await heard()).toBe("");
  });

  it("a job that starts past half says that once", async () => {
    const { rerender } = render(Progress, { ...job, value: 62 });
    await pass(BUSY_DELAY_MS);
    expect(await heard()).toBe("Uploading receipt.pdf, 62%");
    await quiet();
    await rerender({ value: 63 });
    expect(await heard()).toBe("");
  });

  it("a job shorter than the delay says nothing", async () => {
    const { rerender } = render(Progress, job);
    await pass(BUSY_DELAY_MS - 100);
    await rerender({ value: 100, state: "done" });
    expect(await heard()).toBe("");
    await quiet();
    expect(region()).toBe("");
    expect(waiting()).toBe(false);
  });

  it("a result that was there from the start is not news", async () => {
    render(Progress, { ...job, state: "failed" });
    expect(await heard()).toBe("");
    cleanup();
    render(Progress, { ...job, state: "done" });
    expect(await heard()).toBe("");
  });

  it("says a failure once, also of a short job, and the end after a retry", async () => {
    const { rerender } = render(Progress, { ...job, value: 60 });
    await rerender({ state: "failed" });
    expect(await heard()).toBe("Uploading receipt.pdf, Failed");
    await quiet();
    expect(await heard()).toBe("");
    // The share is still there: the start says it, and half does not again.
    await rerender({ state: "running" });
    expect(await heard()).toBe("");
    await pass(BUSY_DELAY_MS - FRESH_DELAY_MS);
    expect(await heard()).toBe("Uploading receipt.pdf, 60%");
    await quiet();
    expect(await heard()).toBe("");
    await rerender({ state: "done" });
    expect(await heard()).toBe("Uploading receipt.pdf, Done");
  });

  it.each([50, BUSY_DELAY_MS + 100])(
    "a job object replaced every %d ms is one run",
    async (every) => {
      const said: string[] = [];
      const { rerender } = render(Jobs, {
        job: { value: 0, state: "running" },
      });
      const listen = async (ms: number) => {
        for (let t = 0; t < ms; t += 10) {
          await pass(10);
          const now = region();
          if (now && now !== said.at(-1)) said.push(now);
        }
      };
      for (let value = 1; value <= 40; value += 1) {
        await rerender({ job: { value, state: "running" } });
        await listen(every);
      }
      await rerender({ job: { value: 55, state: "running" } });
      await listen(1000);
      await rerender({ job: { value: 100, state: "done" } });
      await listen(1000);
      expect(said).toHaveLength(3);
      expect(said[1]).toBe("Uploading receipt.pdf, 55%");
      expect(said[2]).toBe("Uploading receipt.pdf, Done");
    },
  );

  it("after a retry the start is not said over the bar's own name", async () => {
    const { rerender } = render(Progress, {
      ...job,
      state: "failed",
      onRetry: () => {},
    });
    screen.getByRole("button").focus();
    await rerender({ state: "running", value: 0 });
    await pass(BUSY_DELAY_MS);
    expect(document.activeElement).toBe(bar());
    expect(await heard()).toBe("");
  });

  it("a quick retry of a failed job says its end", async () => {
    const { rerender } = render(Progress, { ...job, state: "failed" });
    await rerender({ state: "running" });
    await pass(100);
    await rerender({ state: "done" });
    expect(await heard()).toBe("Uploading receipt.pdf, Done");
  });

  it("a new job in the same line is said again", async () => {
    const { rerender } = render(Progress, job);
    await pass(BUSY_DELAY_MS);
    await rerender({ state: "done" });
    await heard();
    await quiet();
    await rerender({ state: "running", value: 5 });
    await pass(BUSY_DELAY_MS);
    expect(await heard()).toBe("Uploading receipt.pdf, 5%");
  });

  it("a bare bar is announced by the name it points to", async () => {
    const name = document.createElement("span");
    name.id = "file";
    name.textContent = "receipt.pdf";
    document.body.append(name);
    render(Progress, {
      layout: "bare",
      "aria-labelledby": "file",
      value: null,
    });
    await pass(BUSY_DELAY_MS);
    expect(await heard()).toBe("receipt.pdf, Running");
    name.remove();
  });

  it("says nothing once it is gone", async () => {
    const { unmount } = render(Progress, job);
    unmount();
    await pass(BUSY_DELAY_MS);
    expect(await heard()).toBe("");
  });
});
