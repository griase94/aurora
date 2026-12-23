/**
 * Skeleton: the loading contract list pages build against.
 *  - every shape renders inside one aria-busy frame whose bars are hidden;
 *  - the frame speaks „Lädt …" once, and only if it is still up after the
 *    announce delay (a quick load stays silent);
 *  - the row shape stands on EntityRow's own container and grid slots, so
 *    the swap from loading to loaded does not jump (the rendered heights are
 *    compared in the Handbuch's States story).
 */
import { afterEach, describe, expect, it, vi, beforeAll, afterAll } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { Skeleton, ANNOUNCE_AFTER_MS } from "./index.js";
import { announceLoading, ANNOUNCE_DEDUPE_MS } from "./Skeleton.svelte";

vi.mock("../../../a11y/announce", () => ({ announce: vi.fn() }));
import { announce } from "../../../a11y/announce";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(announce).mockClear();
});

describe("Skeleton", () => {
  it.each(["line", "block", "row", "stat", "chart"] as const)(
    "%s: one busy frame, every bar hidden from assistive tech",
    (shape) => {
      const { container } = render(Skeleton, { props: { shape, count: 2 } });
      const frame = container.querySelector('[data-slot="skeleton"]')!;
      expect(frame.getAttribute("aria-busy")).toBe("true");
      expect(frame.getAttribute("data-shape")).toBe(shape);
      const bars = frame.querySelectorAll(".skeleton-bar");
      expect(bars.length).toBeGreaterThan(0);
      for (const bar of bars) expect(bar.closest('[aria-hidden="true"]')).not.toBeNull();
      expect(frame.querySelector(".sr-only")?.textContent).toBe("Lädt …");
    },
  );

  it("speaks once after the delay, never for a quick load", () => {
    vi.useFakeTimers();
    const quick = render(Skeleton, { props: { shape: "row" } });
    vi.advanceTimersByTime(ANNOUNCE_AFTER_MS - 1);
    quick.unmount();
    vi.advanceTimersByTime(ANNOUNCE_AFTER_MS);
    expect(announce).not.toHaveBeenCalled();

    render(Skeleton, { props: { shape: "row" } });
    vi.advanceTimersByTime(ANNOUNCE_AFTER_MS);
    expect(announce).toHaveBeenCalledTimes(1);
    expect(vi.mocked(announce).mock.calls[0]?.[0]).toBe("Lädt …");
  });

  it("a nested frame with label null stays silent", () => {
    vi.useFakeTimers();
    const { container } = render(Skeleton, { props: { shape: "line", label: null } });
    vi.advanceTimersByTime(ANNOUNCE_AFTER_MS * 2);
    expect(announce).not.toHaveBeenCalled();
    expect(container.querySelector(".sr-only")).toBeNull();
  });

  it("the row stands on EntityRow's container and grid slots", () => {
    const { container } = render(Skeleton, {
      props: { shape: "row", count: 3, leading: true },
    });
    const rows = container.querySelectorAll('[data-slot="skeleton-row"]');
    expect(rows).toHaveLength(3);
    expect(rows[0]!.className).toContain("@container");
    const grid = rows[0]!.querySelector(':scope > [data-slot="entity-row-grid"]');
    const slots = (el: Element) =>
      [...el.children].map((c) => c.getAttribute("data-slot"));
    expect(slots(grid!)).toEqual(["entity-row-lead", "entity-row-body"]);
    expect(slots(grid!.lastElementChild!)).toEqual([
      "entity-row-title",
      "entity-row-meta",
      "entity-row-trail",
    ]);
  });

  it("lines: the last of several is the short one", () => {
    const { container } = render(Skeleton, { props: { shape: "line", lines: 3 } });
    const bars = container.querySelectorAll(".skeleton-bar");
    expect(bars).toHaveLength(3);
    expect(bars[2]!.className).toContain("w-3/5");
  });
});

describe("announceLoading", () => {
  it("frames that come up together speak once; the same label speaks again after the window", () => {
    const speak = vi.fn();
    const t0 = 1_000_000;
    expect(announceLoading("Lädt die Liste …", speak, t0)).toBe(true);
    expect(announceLoading("Lädt die Liste …", speak, t0 + 10)).toBe(false);
    expect(announceLoading("Lädt die Liste …", speak, t0 + ANNOUNCE_DEDUPE_MS - 1)).toBe(false);
    // A different label is its own message.
    expect(announceLoading("Lädt die Zahlen …", speak, t0 + 20)).toBe(true);
    expect(announceLoading("Lädt die Liste …", speak, t0 + ANNOUNCE_DEDUPE_MS + 5)).toBe(true);
    expect(speak).toHaveBeenCalledTimes(3);
  });
});

