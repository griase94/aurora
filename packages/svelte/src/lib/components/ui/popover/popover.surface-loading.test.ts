/**
 * Popover while its surface's code is on its way, or does not arrive. The
 * loader is a stand-in the test answers by hand.
 */
import { cleanup, fireEvent, render, waitFor } from "@testing-library/svelte";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Harness from "./popover.test.svelte";

const loader = vi.hoisted(() => ({
  asked: 0,
  surface: null as unknown,
  pending: undefined as Promise<boolean> | undefined,
  answer: (_ok: boolean): void => {},
  changed: (): void => {},
}));

vi.mock("./load-surface.svelte.js", async () => {
  const { createSubscriber } = await import("svelte/reactivity");
  const real = (await vi.importActual<{ default: unknown }>("./popover-surface.svelte")).default;
  const subscribe = createSubscriber((update) => {
    loader.changed = update;
  });
  return {
    popoverSurface: {
      get current() {
        subscribe();
        return loader.surface;
      },
    },
    loadPopoverSurface() {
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

beforeEach(() => {
  loader.asked = 0;
  loader.surface = null;
  loader.pending = undefined;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const surface = () => document.querySelector<HTMLElement>("[data-popover-content]");
const trigger = () => document.querySelector<HTMLElement>('[data-slot="popover-trigger"]')!;
const settle = (ms = 40) => new Promise((r) => setTimeout(r, ms));

it("is asked for before anything opens", async () => {
  render(Harness);
  await waitFor(() => expect(loader.asked).toBeGreaterThan(0));
  expect(surface()).toBeNull();
});

it("a press that comes first opens it when it arrives, focus and callbacks as ever", async () => {
  const onOpenChange = vi.fn();
  const onOpenChangeComplete = vi.fn();
  render(Harness, { props: { parts: true, onOpenChange, onOpenChangeComplete } });
  trigger().focus();
  await fireEvent.click(trigger());
  await settle();
  expect(surface()).toBeNull();
  // It says what is there: nothing has opened yet.
  expect(trigger().getAttribute("aria-expanded")).toBe("false");
  expect(onOpenChangeComplete).not.toHaveBeenCalled();
  loader.answer(true);
  await waitFor(() => expect(surface()?.dataset.state).toBe("open"));
  expect(trigger().getAttribute("aria-expanded")).toBe("true");
  await waitFor(() => expect(surface()!.contains(document.activeElement)).toBe(true));
  await waitFor(() => expect(onOpenChangeComplete.mock.calls).toEqual([[true]]));
  expect(onOpenChange.mock.calls).toEqual([[true]]);
  await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  await waitFor(() => expect(surface()).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(trigger()));
  expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

it("a second press while it loads takes the first one back", async () => {
  const onOpenChange = vi.fn();
  const onOpenChangeComplete = vi.fn();
  render(Harness, { props: { onOpenChange, onOpenChangeComplete } });
  await fireEvent.click(trigger());
  await fireEvent.click(trigger());
  loader.answer(true);
  await settle();
  expect(surface()).toBeNull();
  expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  // Nothing stood, so there is one word: it is gone.
  expect(onOpenChangeComplete.mock.calls).toEqual([[false]]);
});

it("a press on its anchor while it loads is the caller's own", async () => {
  const onOpenChange = vi.fn();
  render(Harness, { props: { cell: true, onOpenChange } });
  await fireEvent.click(trigger());
  await fireEvent.pointerDown(document.querySelector('[data-testid="cell"]')!);
  expect(onOpenChange.mock.calls).toEqual([[true]]);
  loader.answer(true);
  await waitFor(() => expect(surface()?.dataset.state).toBe("open"));
});

it.each([
  ["a press elsewhere", () => fireEvent.pointerDown(document.body)],
  ["Tab", () => fireEvent.keyDown(trigger(), { key: "Tab" })],
  ["Esc", () => fireEvent.keyDown(trigger(), { key: "Escape" })],
])("%s while it loads takes the opening back", async (_name, act) => {
  const onOpenChange = vi.fn();
  render(Harness, { props: { onOpenChange } });
  await fireEvent.click(trigger());
  await act();
  expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  loader.answer(true);
  await settle();
  expect(surface()).toBeNull();
});

it("Esc while it loads is not heard by what lies around it", async () => {
  render(Harness);
  await fireEvent.click(trigger());
  const around = vi.fn();
  document.addEventListener("keydown", around);
  const goesOn = await fireEvent.keyDown(trigger(), { key: "Escape" });
  document.removeEventListener("keydown", around);
  expect(around).not.toHaveBeenCalled();
  expect(goesOn).toBe(false);
});

it("with interactOutsideBehavior=\"ignore\" a press elsewhere leaves it on its way", async () => {
  render(Harness, { props: { content: { interactOutsideBehavior: "ignore" } } });
  await fireEvent.click(trigger());
  await fireEvent.pointerDown(document.body);
  loader.answer(true);
  await waitFor(() => expect(surface()?.dataset.state).toBe("open"));
});

it("a mouse that rests on the trigger too early opens nothing, a later one does", async () => {
  const onOpenChange = vi.fn();
  render(Harness, { props: { hover: true, onOpenChange } });
  await fireEvent.pointerEnter(trigger(), { pointerType: "mouse" });
  await settle();
  await fireEvent.pointerLeave(trigger(), { pointerType: "mouse" });
  loader.answer(true);
  await settle();
  expect(onOpenChange).not.toHaveBeenCalled();
  await fireEvent.pointerEnter(trigger(), { pointerType: "mouse" });
  await waitFor(() => expect(onOpenChange.mock.calls).toEqual([[true]]));
});

it.each([{ open: true }, { content: { forceMount: true } }])("draws %o as soon as it is there", async (props) => {
  render(Harness, { props });
  await settle();
  expect(surface()).toBeNull();
  loader.answer(true);
  await waitFor(() => expect(surface()).not.toBeNull());
});

it("closes again when it cannot be loaded, and asks again at the next opening", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const onOpenChange = vi.fn();
  render(Harness, { props: { onOpenChange } });
  await fireEvent.click(trigger());
  loader.answer(false);
  await waitFor(() => expect(onOpenChange.mock.calls).toEqual([[true], [false]]));
  expect(warn).toHaveBeenCalledTimes(1);
  await settle();
  const before = loader.asked;
  await fireEvent.click(trigger());
  await waitFor(() => expect(loader.asked).toBe(before + 1));
  loader.answer(true);
  await waitFor(() => expect(surface()?.dataset.state).toBe("open"));
});

it("an unmount while it loads is quiet", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  render(Harness);
  await fireEvent.click(trigger());
  await settle();
  cleanup();
  loader.answer(false);
  await settle();
  // Svelte's own warnings may still come from timers of the test before.
  expect(warn).not.toHaveBeenCalledWith(expect.stringContaining("Aurora"));
});

it("once it is there, the next popover draws in the same turn", async () => {
  loader.surface = await vi
    .importActual<{ default: unknown }>("./popover-surface.svelte")
    .then((m) => m.default);
  render(Harness);
  await fireEvent.click(trigger());
  expect(surface()).not.toBeNull();
});
