/** Focus moves on when the control that holds it goes away. */
import { cleanup, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ignoreHeldEnter } from "./hand-off-focus.js";
import Host from "./hand-off-focus.test.svelte";

afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
});

const settle = async () => {
  await tick();
  await tick();
};
const named = (name: string) =>
  screen.getByRole(name.endsWith("row") ? "link" : "button", { name });

describe("handOffFocus", () => {
  it("goes to the first control that now stands at the place", async () => {
    const { rerender } = render(Host);
    named("Try again").focus();
    await rerender({ here: false });
    await settle();
    expect(document.activeElement).toBe(named("First row"));
  });

  it("goes to the last control before the place when nothing took it, never to a text field", async () => {
    const { rerender } = render(Host);
    named("Try again").focus();
    await rerender({ here: false, rows: false });
    await settle();
    expect(document.activeElement).toBe(named("Filters"));
  });

  it("takes the caller's target first, and does nothing on false", async () => {
    let answer: () => HTMLElement | null | false = () => named("After");
    const first = render(Host, { props: { prefer: () => answer() } });
    named("Try again").focus();
    await first.rerender({ here: false });
    await settle();
    expect(document.activeElement).toBe(named("After"));
    first.unmount();

    answer = () => false;
    const second = render(Host, { props: { prefer: () => answer() } });
    named("Try again").focus();
    await second.rerender({ here: false });
    await settle();
    expect(document.activeElement).toBe(document.body);
  });

  it("a held Enter does not press the control that got focus, the next press does", async () => {
    const { rerender } = render(Host);
    named("Try again").focus();
    await rerender({ here: false });
    await settle();
    const enter = (repeat: boolean) => {
      const e = new KeyboardEvent("keydown", {
        key: "Enter",
        repeat,
        bubbles: true,
        cancelable: true,
      });
      named("First row").dispatchEvent(e);
      return e.defaultPrevented;
    };
    const heard = vi.fn();
    named("First row").addEventListener("keydown", heard);
    expect(enter(true)).toBe(true);
    named("First row").dispatchEvent(
      new KeyboardEvent("keyup", { key: "Shift", bubbles: true }),
    );
    expect(enter(true)).toBe(true);
    expect(heard).not.toHaveBeenCalled();
    named("First row").dispatchEvent(
      new KeyboardEvent("keyup", { key: "Enter", bubbles: true }),
    );
    expect(enter(false)).toBe(false);
    expect(enter(true)).toBe(false);
  });

  it("leaves focus alone when the person is elsewhere, or nowhere", async () => {
    const { rerender } = render(Host);
    named("Try again").focus();
    named("After").focus();
    await settle();
    await rerender({ here: false });
    await settle();
    expect(document.activeElement).toBe(named("After"));

    await rerender({ here: true });
    named("Try again").focus();
    named("Try again").blur();
    await settle();
    await rerender({ here: false });
    await settle();
    expect(document.activeElement).toBe(document.body);
  });

  it("does nothing when the whole page goes", async () => {
    const chrome = document.createElement("button");
    document.body.prepend(chrome);
    const { unmount } = render(Host);
    named("Try again").focus();
    unmount();
    await settle();
    expect(document.activeElement).toBe(document.body);
    chrome.remove();
  });

  it("leaves a change of page to the router, and hands on after a change of the query", async () => {
    // One root in a wrapper that stays, and a page whose heading stays.
    for (const wrapped of [true, false]) {
      for (const [url, target] of [
        ["/other", null],
        ["?status=open", "First row"],
      ] as const) {
        history.replaceState(null, "", "/");
        const { rerender, unmount } = render(Host, { props: { wrapped } });
        named("Try again").focus();
        history.pushState(null, "", url);
        await rerender({ here: false });
        await settle();
        expect(document.activeElement, `${url}, wrapped: ${wrapped}`).toBe(
          target ? named(target) : document.body,
        );
        unmount();
      }
    }
  });

  it("passes over what cannot take focus", async () => {
    const { rerender } = render(Host, { props: { off: true } });
    named("Try again").focus();
    // The rows are there when the call returns, focus moves a tick later.
    const done = rerender({ here: false });
    named("Refuses").focus = () => {};
    await done;
    await settle();
    expect(document.activeElement).toBe(named("First row"));
  });

  it("brings the target into view only while the place is on screen", async () => {
    for (const [bottom, shown] of [
      [100, 1],
      [-500, 0],
    ] as const) {
      const { rerender, unmount } = render(Host);
      screen.getByRole("heading").getBoundingClientRect = () => ({ bottom }) as DOMRect;
      named("Try again").focus();
      const done = rerender({ here: false });
      const row = named("First row");
      const focus = vi.spyOn(row, "focus");
      const show = vi.fn();
      row.scrollIntoView = show;
      await done;
      await settle();
      expect(document.activeElement).toBe(row);
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
      expect(show).toHaveBeenCalledTimes(shown);
      if (shown) expect(show).toHaveBeenCalledWith({ block: "nearest" });
      unmount();
    }
  });

  it("does not reveal a target that stands in sight in pinned chrome", async () => {
    for (const [top, position, stuck, shown] of [
      [10, "sticky", true, 0],
      // Its group's end has pushed it off its line.
      [6, "sticky", true, 1],
      // At rest, or pinned sideways only, as a table's first column.
      [10, "sticky", false, 1],
      // A head that says it is past its line but has let go of it.
      [10, "static", true, 1],
      [-10, "sticky", true, 1],
    ] as const) {
      const after = () => named("After");
      const { rerender, unmount } = render(Host, { props: { prefer: after } });
      after().style.cssText = `position: ${position}; top: 10px`;
      after().toggleAttribute("data-stuck", stuck);
      after().getBoundingClientRect = () => ({ top, bottom: top + 44 }) as DOMRect;
      const show = vi.fn();
      after().scrollIntoView = show;
      named("Try again").focus();
      await rerender({ here: false });
      await settle();
      expect(document.activeElement).toBe(after());
      expect(show).toHaveBeenCalledTimes(shown);
      unmount();
    }
  });

  describe("a control that turns inert before it is removed", () => {
    const fade = async () => {
      const host = render(Host);
      const button = named("Try again");
      button.focus();
      screen.getByTestId("box").setAttribute("inert", "");
      button.blur();
      await settle();
      return host;
    };

    it("still hands its focus on", async () => {
      const { rerender } = await fade();
      await rerender({ here: false });
      await settle();
      expect(document.activeElement).toBe(named("First row"));
    });

    it("does not when the person has moved on meanwhile", async () => {
      const moves = [
        () => {
          named("After").focus();
          named("After").blur();
        },
        () => document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })),
      ];
      for (const move of moves) {
        const { rerender, unmount } = await fade();
        move();
        await rerender({ here: false });
        await settle();
        expect(document.activeElement).toBe(document.body);
        unmount();
      }
    });
  });
});

describe("ignoreHeldEnter", () => {
  it("keeps one pair of listeners, however often it is asked without a key", () => {
    const add = vi.spyOn(document, "addEventListener");
    ignoreHeldEnter();
    ignoreHeldEnter();
    const signals = add.mock.calls.map(
      ([, , options]) => (options as AddEventListenerOptions).signal!,
    );
    add.mockRestore();
    expect(signals.map((s) => s.aborted)).toEqual([true, true, false, false]);
    document.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter" }));
    expect(signals.every((s) => s.aborted)).toBe(true);
  });
});
