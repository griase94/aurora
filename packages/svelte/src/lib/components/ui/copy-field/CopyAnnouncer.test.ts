/**
 * CopyAnnouncer delegates to the shared announcer: no region of its own, and
 * the first "… kopiert" of a page lands in a region that already existed
 * before the call (a reader skips the first change of a just-inserted one).
 */
import { render, cleanup, fireEvent } from "@testing-library/svelte";
import { describe, it, expect, afterEach, vi, beforeAll, afterAll } from "vitest";
import { FRESH_DELAY_MS, resetAnnouncer, SET_DELAY_MS } from "../../../a11y/announce";
import Harness from "./CopyAnnouncer.test.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(() => {
  cleanup();
  resetAnnouncer();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const regions = () =>
  [...document.querySelectorAll<HTMLElement>('[data-slot="announcer"]')];

describe("CopyAnnouncer", () => {
  it("renders no live region of its own", () => {
    const { getByTestId } = render(Harness);
    expect(getByTestId("page").querySelector("[aria-live]")).toBeNull();
  });

  it("the first message lands in the body region that existed before the call", () => {
    vi.useFakeTimers();
    const { component } = render(Harness);
    const before = regions();
    expect(before, "ensureAnnouncer ran on mount").toHaveLength(1);
    const region = before[0]!;
    component.say("IBAN");
    expect(regions()).toEqual([region]);
    vi.advanceTimersByTime(SET_DELAY_MS);
    expect(region.textContent).toBe("IBAN kopiert");
    vi.advanceTimersByTime(1600);
    expect(region.textContent).toBe("");
  });

  it("a copy inside a modal is spoken there, though the button never had focus (Safari)", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    const { getByTestId } = render(Harness);
    await fireEvent.click(getByTestId("copy-iban"));
    await vi.advanceTimersByTimeAsync(FRESH_DELAY_MS);
    expect(document.activeElement).toBe(document.body);
    const spoken = regions().filter((r) => r.textContent === "IBAN kopiert");
    expect(spoken).toHaveLength(1);
    expect(getByTestId("modal").contains(spoken[0]!)).toBe(true);
  });
});
