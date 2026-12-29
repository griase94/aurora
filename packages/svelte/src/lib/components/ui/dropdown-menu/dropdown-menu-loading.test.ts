/**
 * A menu that opens before the sheet's code is there, or without it. The
 * loader is a stand-in the test answers by hand.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Host from "./dropdown-menu-sheet.test.svelte";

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
  const real = (await vi.importActual<{ default: unknown }>("./dropdown-menu-sheet.svelte")).default;
  const subscribe = createSubscriber((update) => {
    loader.changed = update;
  });
  return {
    menuSheet: {
      get current() {
        subscribe();
        return loader.surface;
      },
    },
    loadMenuSheet() {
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
afterEach(cleanup);

const menus = () => document.querySelectorAll<HTMLElement>('[role="menu"]');
const inSheet = () => !!menus()[0]?.closest('[data-slot="sheet-content"]');
const trigger = () => screen.getByTestId("trigger");
const press = () => fireEvent.pointerDown(trigger(), { pointerType: "mouse", button: 0 });
const settle = (ms = 60) => new Promise((r) => setTimeout(r, ms));

function mount() {
  const said: string[] = [];
  render(Host, {
    props: {
      presentation: "sheet",
      onOpenChange: (open: boolean) => said.push(open ? "open" : "close"),
      onOpenChangeComplete: (open: boolean) => said.push(open ? "arrived" : "left"),
    },
  });
  return said;
}

it("shows nothing until the sheet is there, then one sheet, and says so once", async () => {
  const said = mount();
  await press();
  await settle();
  expect(menus()).toHaveLength(0);
  expect(trigger().getAttribute("aria-expanded")).toBe("true");
  loader.answer(true);
  await waitFor(() => expect(inSheet()).toBe(true));
  await waitFor(() => expect(said).toEqual(["open", "arrived"]));
  expect(menus()).toHaveLength(1);
});

it("without its code it stands beside the trigger, asks again at the next opening, and does not change while open", async () => {
  const said = mount();
  await press();
  loader.answer(false);
  await waitFor(() => expect(menus()).toHaveLength(1));
  expect(inSheet()).toBe(false);
  await waitFor(() => expect(said).toEqual(["open", "arrived"]));

  await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  await waitFor(() => expect(said).toEqual(["open", "arrived", "close", "left"]));
  const before = loader.asked;
  await press();
  expect(loader.asked).toBe(before + 1);
  await waitFor(() => expect(said.slice(4)).toEqual(["open", "arrived"]));
  loader.answer(true);
  await settle();
  expect(menus()).toHaveLength(1);
  expect(inSheet()).toBe(false);

  await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  await waitFor(() => expect(menus()).toHaveLength(0));
  await press();
  await waitFor(() => expect(inSheet()).toBe(true));
  expect(menus()).toHaveLength(1);
});

it("closed while it waits it leaves no menu behind, whatever the answer", async () => {
  for (const ok of [false, true]) {
    const said = mount();
    await press();
    await press();
    await waitFor(() => expect(said).toEqual(["open", "close", "left"]));
    loader.answer(ok);
    await settle();
    expect(menus()).toHaveLength(0);
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    cleanup();
  }
});
