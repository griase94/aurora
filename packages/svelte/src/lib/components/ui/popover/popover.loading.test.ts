/**
 * Popover while the sheet's code is on its way, or does not arrive. The
 * loader is a stand-in the test answers by hand.
 */
import { cleanup, fireEvent, render, waitFor } from "@testing-library/svelte";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import Harness from "./popover.test.svelte";
import { loadPopoverSurface } from "./load-surface.svelte.js";
import { resetPresentationQueries } from "../overlay/presentation.svelte.js";

vi.mock("../../../a11y/announce.js", () => ({ announce: () => {} }));

const loader = vi.hoisted(() => ({
  asked: 0,
  surface: null as unknown,
  pending: undefined as Promise<boolean> | undefined,
  answer: (_ok: boolean): void => {},
  changed: (): void => {},
}));

vi.mock("./sheet-surface.svelte.js", async () => {
  const { createSubscriber } = await import("svelte/reactivity");
  const real = (await vi.importActual<{ default: unknown }>("./popover-sheet.svelte")).default;
  const subscribe = createSubscriber((update) => {
    loader.changed = update;
  });
  return {
    popoverSheet: {
      get current() {
        subscribe();
        return loader.surface;
      },
    },
    loadPopoverSheet() {
      loader.asked++;
      if (loader.surface) return Promise.resolve(true);
      loader.pending ??= new Promise((resolve) => {
        loader.answer = (ok) => {
          loader.pending = undefined;
          if (ok) loader.surface = real;
          loader.changed();
          resolve(ok);
        };
      });
      return loader.pending;
    },
  };
});

const real = window.matchMedia;
// The surface itself is there; the sheet's code is what is on its way.
beforeAll(() => loadPopoverSurface());
beforeEach(() => {
  loader.asked = 0;
  loader.surface = null;
  loader.pending = undefined;
  // A finger on a small screen.
  window.matchMedia = ((query: string) => ({
    matches: query === "(pointer: coarse)" || query === "(width < 40rem)",
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  resetPresentationQueries();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.matchMedia = real;
  resetPresentationQueries();
});

const surface = () => document.querySelector<HTMLElement>("[data-popover-content]");
const trigger = () => document.querySelector<HTMLElement>('[data-slot="popover-trigger"]')!;
const settle = (ms = 40) => new Promise((r) => setTimeout(r, ms));

it("anchors when the sheet cannot be loaded, and asks again at the next opening", async () => {
  render(Harness);
  await waitFor(() => expect(loader.asked).toBeGreaterThan(0));
  loader.answer(false);
  await settle();
  const before = loader.asked;
  await fireEvent.click(trigger());
  await waitFor(() => expect(surface()?.dataset.slot).toBe("popover-content"));
  expect(loader.asked).toBe(before + 1);
  loader.answer(true);
  await waitFor(() => expect(surface()?.dataset.slot).toBe("sheet-content"));
  expect(document.querySelectorAll("[data-popover-content]")).toHaveLength(1);
});

it("a close while it loads leaves nothing to open when it arrives", async () => {
  const onOpenChange = vi.fn();
  render(Harness, { props: { onOpenChange } });
  await fireEvent.click(trigger());
  await settle();
  expect(trigger().getAttribute("aria-expanded")).toBe("true");
  expect(surface()).toBeNull();
  await fireEvent.click(trigger());
  loader.answer(true);
  await settle();
  expect(surface()).toBeNull();
  expect(trigger().getAttribute("aria-expanded")).toBe("false");
  expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

it("a second opening while it loads shows one sheet", async () => {
  const onOpenChange = vi.fn();
  render(Harness, { props: { onOpenChange } });
  for (let press = 0; press < 3; press++) await fireEvent.click(trigger());
  loader.answer(true);
  await waitFor(() => expect(surface()?.dataset.slot).toBe("sheet-content"));
  await settle();
  expect(document.querySelectorAll("[data-popover-content]")).toHaveLength(1);
  expect(surface()!.dataset.state).toBe("open");
  expect(onOpenChange.mock.calls).toEqual([[true], [false], [true]]);
});

it("an unmount while it loads is quiet", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  render(Harness, { props: { content: { "aria-label": "About the rate" } } });
  await fireEvent.click(trigger());
  await settle();
  cleanup();
  loader.answer(true);
  await settle();
  expect(surface()).toBeNull();
  expect(warn).not.toHaveBeenCalled();
});
