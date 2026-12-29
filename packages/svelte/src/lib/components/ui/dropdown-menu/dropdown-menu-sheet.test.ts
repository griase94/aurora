/**
 * The menu as a sheet: when it is one, its name, its keys, the ways it is
 * left, where focus goes, and that it is still a menu.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DialogHost from "./dropdown-menu-in-dialog.test.svelte";
import Host from "./dropdown-menu-sheet.test.svelte";
import { loadMenuSheet } from "./sheet-surface.svelte.js";
import { resetPresentationQueries } from "../overlay/presentation.svelte.js";

vi.mock("../../../a11y/announce.js", () => ({ announce: () => {} }));

const real = window.matchMedia;
/** The device: a finger on a phone, or a mouse on a wide screen. */
function device(phone: boolean) {
  const phoneOnly = [
    "(pointer: coarse)",
    "(width < 40rem)",
    "(width < 768px)",
  ];
  window.matchMedia = ((query: string) => ({
    matches: phone && phoneOnly.includes(query),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  resetPresentationQueries();
}

beforeEach(async () => {
  device(true);
  await loadMenuSheet();
});
afterEach(() => {
  cleanup();
  window.matchMedia = real;
  resetPresentationQueries();
});

const slot = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot="${name}"]`);
const menu = () => document.querySelector<HTMLElement>('[role="menu"]');
const trigger = () => screen.getByTestId("trigger");
let tapped = 0;
/** A finger: it opens as it lifts. */
async function tap(el: HTMLElement) {
  // Not at the place of the tap before: at once at the same place is a double tap.
  const at = { clientX: 0, clientY: (tapped += 100) };
  await fireEvent.pointerDown(el, { pointerType: "touch", button: 0, ...at });
  await fireEvent.pointerUp(el, { pointerType: "touch", button: 0, ...at });
  await fireEvent.click(el, { detail: 1 });
}
/** A mouse: it opens as it goes down, so its lift and its click are still to come. */
const mouseDown = (el: HTMLElement) =>
  fireEvent.pointerDown(el, { pointerType: "mouse", button: 0 });
async function open(
  props: Record<string, unknown> = {},
  how: "tap" | "mouse" | "key" = "tap",
) {
  const view = render(Host, { props: { presentation: "auto", ...props } });
  if (how === "tap") await tap(trigger());
  else if (how === "mouse") await mouseDown(trigger());
  else {
    trigger().focus();
    await fireEvent.keyDown(trigger(), { key: "Enter" });
  }
  await waitFor(() => expect(menu()).toBeTruthy());
  return view;
}
const gone = () => waitFor(() => expect(menu()).toBeNull());

describe("when it is a sheet", () => {
  it("is one under a finger on a small screen, and only when asked", async () => {
    await open();
    expect(menu()!.closest('[data-slot="sheet-content"]')).toBeTruthy();
    cleanup();
    await open({ presentation: undefined });
    expect(slot("sheet-content")).toBeNull();
    expect(menu()!.dataset["slot"]).toBe("dropdown-menu-content");
  });

  it("stays beside its trigger for a mouse and in a kiosk; `sheet` forces it", async () => {
    await open({ density: "kiosk" });
    expect(slot("sheet-content")).toBeNull();
    cleanup();
    device(false);
    await open();
    expect(slot("sheet-content")).toBeNull();
    cleanup();
    await open({ presentation: "sheet" });
    expect(slot("sheet-content")).toBeTruthy();
  });
});

describe("its name", () => {
  it("is the trigger's: the sheet wears it as a title and the menu carries it", async () => {
    await open();
    expect(slot("sheet-title")!.textContent).toBe("Actions for Anna Huber");
    expect(menu()!.getAttribute("aria-labelledby")).toBe(
      slot("sheet-title")!.id,
    );
    // The page behind is out of reach, its trigger too: no reference or the right one.
    expect([null, menu()!.id]).toContain(trigger().getAttribute("aria-controls"));
  });

  it("is its own where it has one", async () => {
    await open({ label: "More" });
    expect(slot("sheet-title")!.textContent).toBe("More");
    expect(menu()!.getAttribute("aria-label")).toBe("More");
    expect(menu()!.hasAttribute("aria-labelledby")).toBe(false);
  });

  it("is the trigger's beside the trigger, too", async () => {
    await open({ presentation: "anchored" });
    expect(menu()!.getAttribute("aria-labelledby")).toBe(trigger().id);
  });
});

describe("the ways out", () => {
  it.each(["Escape", "the X", "a row"])(
    "%s closes it once, and focus is back on the trigger",
    async (way) => {
      const onOpenChange = vi.fn();
      const onSelect = vi.fn();
      await open({ onOpenChange, onSelect });
      if (way === "Escape")
        await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
      else if (way === "the X")
        await fireEvent.click(
          slot("sheet-close-anchor")!.querySelector("button")!,
        );
      else await fireEvent.click(screen.getByText("Edit"));
      await gone();
      expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
      expect(onSelect).toHaveBeenCalledTimes(way === "a row" ? 1 : 0);
      await waitFor(() => expect(document.activeElement).toBe(trigger()));
    },
  );

  it("returns focus to the trigger, not to a field that had it before the tap", async () => {
    const view = render(Host, { props: { presentation: "auto" } });
    screen.getByLabelText("Search").focus();
    await tap(trigger());
    await waitFor(() => expect(menu()).toBeTruthy());
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await gone();
    await waitFor(() => expect(document.activeElement).toBe(trigger()));
    view.unmount();
  });

  it("stays while a controlled `open` refuses", async () => {
    render(Host, { props: { presentation: "auto", open: true, refuse: true } });
    await waitFor(() => expect(menu()).toBeTruthy());
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await new Promise((done) => setTimeout(done, 50));
    expect(menu()).toBeTruthy();
  });

  it("stays open for a checkbox row", async () => {
    await open();
    const row = screen.getByText("Pinned").closest<HTMLElement>("[role]")!;
    await fireEvent.click(row);
    expect(row.getAttribute("aria-checked")).toBe("true");
    expect(menu()).toBeTruthy();
  });
});

describe("its keys", () => {
  it("opened by a key it starts on the first row; arrows and letters move, Enter picks", async () => {
    const onSelect = vi.fn();
    await open({ onSelect }, "key");
    const row = (text: string) =>
      screen.getByText(text).closest<HTMLElement>("[data-menu-row]")!;
    await waitFor(() => expect(document.activeElement).toBe(row("Edit")));
    await fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(row("Pinned"));
    await fireEvent.keyDown(document.activeElement!, { key: "l" });
    await waitFor(() => expect(document.activeElement).toBe(row("Largest")));
    row("Edit").focus();
    await fireEvent.keyDown(document.activeElement!, { key: "Enter" });
    await gone();
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it.each([false, true])("Tab (Shift: %s) goes to the X and does not leave: the page behind is not reachable", async (shiftKey) => {
    await open({}, "key");
    await waitFor(() => expect(menu()!.contains(document.activeElement)).toBe(true));
    await fireEvent.keyDown(document.activeElement!, { key: "Tab", shiftKey });
    expect(document.activeElement).toBe(
      slot("sheet-close-anchor")!.querySelector("button"),
    );
    expect(menu()).toBeTruthy();
    // And back: the menu is a stop of its own.
    expect(menu()!.tabIndex).toBe(0);
  });
});

describe("the press that opened it", () => {
  const row = (text: string) =>
    screen.getByText(text).closest<HTMLElement>("[data-menu-row]")!;

  it("picks no row that has come under it, by its lift or by its click", async () => {
    const onSelect = vi.fn();
    // A mouse: a tap at once is the Sheet's own to refuse (opening-press.ts).
    await open({ onSelect }, "mouse");
    // The mouse went down on the trigger and lifts over the sheet.
    await fireEvent.pointerUp(row("Edit"), { pointerType: "mouse", button: 0 });
    await fireEvent.click(row("Edit"), { detail: 1 });
    expect(onSelect).not.toHaveBeenCalled();
    expect(menu()).toBeTruthy();
  });

  it("is over with the next one: a press on a row picks it, at every opening", async () => {
    const onSelect = vi.fn();
    await open({ onSelect }, "mouse");
    for (const times of [1, 2]) {
      await fireEvent.click(row("Edit"), { detail: 1 });
      expect(onSelect).toHaveBeenCalledTimes(times - 1);
      await tap(row("Edit"));
      expect(onSelect).toHaveBeenCalledTimes(times);
      await gone();
      if (times === 1) await mouseDown(trigger());
      await waitFor(() => expect(!!menu()).toBe(times === 1));
    }
  });
});

it("takes the direction with it", async () => {
  await open({ dir: "rtl" });
  expect(menu()!.getAttribute("dir")).toBe("rtl");
  expect(slot("sheet-content")!.getAttribute("dir")).toBe("rtl");
});

it("in a frame it is a picture: it takes no focus and no key closes it", async () => {
  render(Host, {
    props: { presentation: "sheet", open: true, framed: true },
  });
  await waitFor(() => expect(menu()).toBeTruthy());
  const field = screen.getByLabelText("Search");
  field.focus();
  await new Promise((done) => setTimeout(done, 50));
  expect(document.activeElement).toBe(field);
  await fireEvent.keyDown(field, { key: "Escape" });
  await new Promise((done) => setTimeout(done, 50));
  expect(menu()).toBeTruthy();
});

describe.each([
  { presentation: "sheet", family: "dialog" },
  { presentation: "anchored", family: "dialog" },
  { presentation: "sheet", family: "sheet" },
  { presentation: "anchored", family: "sheet" },
] as const)("a row that belongs to a dialog around the menu: %j", ({ presentation, family }) => {
  const row = (name: string) => screen.getByRole("menuitem", { name });
  const dialog = () => screen.queryByTestId("dialog");

  it("opens that dialog, and the menu closes", async () => {
    render(DialogHost, { props: { presentation, family } });
    await tap(trigger());
    await waitFor(() => expect(menu()).toBeTruthy());
    expect(dialog()).toBeNull();
    await tap(row("Rename"));
    await waitFor(() => expect(dialog()).toBeTruthy());
    await gone();
    await waitFor(() => expect(dialog()!.contains(document.activeElement)).toBe(true));
    expect(dialog()!.dataset["state"]).toBe("open");
  });

  // Twice: the rows are new at each opening.
  it.each(["Enter", " "])("opens it by key %j too, and focus comes back to the menu's button", async (key) => {
    render(DialogHost, { props: { presentation, family } });
    for (let round = 0; round < 2; round++) {
      await tap(trigger());
      await waitFor(() => expect(menu()).toBeTruthy());
      const rename = row("Rename");
      rename.focus();
      await fireEvent.keyDown(rename, { key });
      await waitFor(() => expect(dialog()).toBeTruthy());
      await gone();
      expect(dialog()!.dataset["state"]).toBe("open");
      await waitFor(() => expect(dialog()!.contains(document.activeElement)).toBe(true));
      await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
      await waitFor(() => expect(dialog()).toBeNull());
      await waitFor(() => expect(document.activeElement).toBe(trigger()));
    }
  });

  it("goes where the app says once the row has left", async () => {
    render(DialogHost, { props: { presentation, family, returnTo: "elsewhere" } });
    await tap(trigger());
    await waitFor(() => expect(menu()).toBeTruthy());
    await tap(row("Rename"));
    await waitFor(() => expect(dialog()).toBeTruthy());
    await gone();
    await waitFor(() => expect(dialog()!.contains(document.activeElement)).toBe(true));
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(dialog()).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("elsewhere")));
  });

  it.each([
    ["tap", undefined],
    ["Enter", undefined],
    ["tap", "elsewhere"],
    ["Enter", "elsewhere"],
  ])("opened from the row's onSelect (%s), focus goes to %s, else to the menu's button", async (how, returnTo) => {
    render(DialogHost, { props: { presentation, family, selects: true, returnTo } });
    await tap(trigger());
    await waitFor(() => expect(menu()).toBeTruthy());
    const rename = row("Rename");
    if (how === "tap") await tap(rename);
    else {
      rename.focus();
      await fireEvent.keyDown(rename, { key: how });
    }
    await waitFor(() => expect(dialog()).toBeTruthy());
    await gone();
    await waitFor(() => expect(dialog()!.contains(document.activeElement)).toBe(true));
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(dialog()).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(returnTo ? screen.getByTestId(returnTo) : trigger()));
  });

  it.each(["elsewhere", "beside"])("leaves the next opening to its own opener (%s)", async (opener) => {
    render(DialogHost, { props: { presentation, family, beside: opener === "beside" } });
    const escape = () => fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await tap(trigger());
    await waitFor(() => expect(menu()).toBeTruthy());
    await tap(row("Rename"));
    await waitFor(() => expect(dialog()).toBeTruthy());
    await gone();
    await waitFor(() => expect(dialog()!.contains(document.activeElement)).toBe(true));
    await escape();
    await waitFor(() => expect(dialog()).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger()));

    // Safari does not focus a button that is pressed: a Trigger is known by its press.
    const other = screen.getByTestId(opener);
    if (opener === "elsewhere") other.focus();
    await fireEvent.click(other);
    await waitFor(() => expect(dialog()).toBeTruthy());
    await waitFor(() => expect(dialog()!.contains(document.activeElement)).toBe(true));
    await escape();
    await waitFor(() => expect(dialog()).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(other));
  });

  it("gives focus back to the row where the menu stays open", async () => {
    render(DialogHost, { props: { presentation, family, stay: true } });
    await tap(trigger());
    await waitFor(() => expect(menu()).toBeTruthy());
    const rename = row("Rename");
    rename.focus();
    await fireEvent.keyDown(rename, { key: "Enter" });
    await waitFor(() => expect(dialog()).toBeTruthy());
    await waitFor(() => expect(dialog()!.contains(document.activeElement)).toBe(true));
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(dialog()).toBeNull());
    expect(menu()).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(rename));
  });

  it.each(["tap", "Enter", " "])("does nothing while it is off and says why (%j)", async (how) => {
    for (const within of [false, true]) {
      const view = render(DialogHost, { props: { presentation, family, within, locked: true } });
      if (within) await waitFor(() => expect(dialog()).toBeTruthy());
      await tap(trigger());
      await waitFor(() => expect(menu()).toBeTruthy());
      const off = screen.getByRole("menuitem");
      expect(off.getAttribute("aria-disabled")).toBe("true");
      if (how === "tap") await tap(off);
      else await fireEvent.keyDown(off, { key: how });
      await new Promise((done) => setTimeout(done, 50));
      expect(!!dialog() && dialog()!.dataset["state"] === "open").toBe(within);
      expect(menu()).toBeTruthy();
      view.unmount();
    }
  });

  it.each(["tap", "Enter"])("closes that dialog (%s)", async (how) => {
    render(DialogHost, { props: { presentation, family, within: true } });
    await waitFor(() => expect(dialog()).toBeTruthy());
    await tap(trigger());
    await waitFor(() => expect(menu()).toBeTruthy());
    if (how === "tap") await tap(row("Leave"));
    else await fireEvent.keyDown(row("Leave"), { key: how });
    await waitFor(() => expect(dialog()).toBeNull());
    expect(menu()).toBeNull();
  });
});
