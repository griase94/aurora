/**
 * Disclosure and DisclosureGroup in the DOM: who holds `open`, a refused
 * change, what the browser opens by itself, one open at a time, and where
 * focus goes. That a pressed row stands still on screen is measured in
 * apps/docs/tests/kit/disclosure.spec.ts.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import ErrorSummary from "../field-messages/ErrorSummary.svelte";
import { holdInPlace } from "./hold-in-place.js";
import Group from "./disclosure.test.svelte";
import Single from "./disclosure-single.test.svelte";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const root = (id = "root") => screen.getByTestId(id);
const details = (id = "root") => root(id).querySelector("details")!;
const row = (id = "root") => root(id).querySelector("summary")!;
const state = (id = "root") => root(id).getAttribute("data-state");
const states = () => ["a", "b", "c"].map((id) => state(id));

describe("Disclosure", () => {
  it("opens and closes on a press and reports each change once", async () => {
    const onOpenChange = vi.fn();
    render(Single, { props: { onOpenChange } });
    expect(state()).toBe("closed");
    await fireEvent.click(row());
    expect(state()).toBe("open");
    expect(details().open).toBe(true);
    await fireEvent.click(row());
    expect(state()).toBe("closed");
    expect(details().open).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it("a refused change never opens it, whoever asks", async () => {
    const onOpenChange = vi.fn();
    render(Single, { props: { refuse: true, onOpenChange } });
    const press = await fireEvent.click(row());
    expect(press).toBe(false); // the browser's own toggle is prevented
    expect(details().open).toBe(false);
    details().open = true; // as find-in-page does
    await tick();
    expect(details().open).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("does not report what the caller sets", async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(Single, { props: { onOpenChange } });
    await rerender({ open: true });
    expect(state()).toBe("open");
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("follows the browser when it opens the row by itself", async () => {
    const onOpenChange = vi.fn();
    render(Single, { props: { onOpenChange } });
    details().open = true;
    await tick();
    expect(state()).toBe("open");
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
  });

  it("disabled: stays reachable, says why, does not open", async () => {
    render(Single, { props: { disabled: true, reason: "Not yet checked." } });
    expect(row().getAttribute("aria-disabled")).toBe("true");
    expect(row().textContent).toContain("Not yet checked.");
    await fireEvent.click(row());
    expect(details().open).toBe(false);
  });

  it("puts the title into a heading, and the actions outside of the summary", () => {
    render(Single, { props: { headingLevel: 3, parts: true } });
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(
      "Travel",
    );
    expect(row().textContent).toContain("12 receipts");
    const menu = screen.getByRole("button", { name: "Menu" });
    expect(row().contains(menu)).toBe(false);
    expect(details().contains(menu)).toBe(false);
  });

  it("lazy: the content comes with the first opening and stays", async () => {
    render(Single, { props: { lazy: true } });
    expect(root().querySelector("input")).toBeNull();
    await fireEvent.click(row());
    const field = root().querySelector("input");
    expect(field).not.toBeNull();
    await fireEvent.click(row());
    expect(root().querySelector("input")).toBe(field);
  });

  it("closing with focus inside brings focus to the row", async () => {
    const { rerender } = render(Single, { props: { open: true } });
    root().querySelector("input")!.focus();
    await rerender({ open: false });
    expect(document.activeElement).toBe(row());
  });

  it("opens at once when the browser finds an invalid field inside", async () => {
    render(Single);
    root()
      .querySelector("input")!
      .dispatchEvent(new Event("invalid", { cancelable: true }));
    // Before the next flush: the browser moves focus right after the event.
    expect(details().open).toBe(true);
    await tick();
    expect(state()).toBe("open");
  });

  it("a link of the ErrorSummary opens it and focuses the field", async () => {
    render(Single);
    render(ErrorSummary, {
      props: {
        items: [
          {
            key: "field",
            label: "Field",
            message: "Fill it in.",
            target: '[aria-label="field"]',
          },
        ],
      },
    });
    const field = root().querySelector("input")!;
    field.scrollIntoView = vi.fn();
    await fireEvent.click(screen.getByRole("link"));
    await tick();
    expect(state()).toBe("open");
    expect(document.activeElement).toBe(field);
  });
});

describe("DisclosureGroup", () => {
  it("multiple: each row on its own", async () => {
    render(Group);
    expect(screen.getByRole("group", { name: "Costs" })).toBeTruthy();
    await fireEvent.click(row("a"));
    await fireEvent.click(row("c"));
    expect(states()).toEqual(["open", "closed", "open"]);
  });

  it("single: opening one closes the other, and both are reported", async () => {
    const onRow = vi.fn();
    const onOpenKeysChange = vi.fn();
    render(Group, {
      props: { type: "single", initial: "a", onRow, onOpenKeysChange },
    });
    expect(states()).toEqual(["open", "closed", "closed"]);
    await fireEvent.click(row("b"));
    expect(states()).toEqual(["closed", "open", "closed"]);
    expect(onRow.mock.calls).toEqual([
      ["a", false],
      ["b", true],
    ]);
    expect(onOpenKeysChange).toHaveBeenCalledExactlyOnceWith(["b"]);
  });

  it("openKeys holds the state, and the caller may refuse", async () => {
    const onRow = vi.fn();
    const onOpenKeysChange = vi.fn();
    const { rerender } = render(Group, {
      props: { type: "single", openKeys: ["b"], onRow, onOpenKeysChange },
    });
    expect(states()).toEqual(["closed", "open", "closed"]);
    await fireEvent.click(row("c"));
    expect(states()).toEqual(["closed", "closed", "open"]);
    expect(onOpenKeysChange).toHaveBeenCalledExactlyOnceWith(["c"]);
    await rerender({ refuse: true });
    await fireEvent.click(row("a"));
    expect(states()).toEqual(["closed", "closed", "open"]);
    expect(onOpenKeysChange).toHaveBeenCalledTimes(1);
    expect(onRow).toHaveBeenCalledTimes(2);
  });

  it("a Disclosure inside a row's content is none of the group's business", async () => {
    render(Group, { props: { type: "single", initial: "a" } });
    await fireEvent.click(row("inner"));
    expect(state("inner")).toBe("open");
    expect(state("a")).toBe("open");
    expect(root("inner").getAttribute("data-variant")).toBe("plain");
  });
});

describe("holdInPlace", () => {
  it("scrolls by what the element has moved, until the person takes over", () => {
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((f) =>
      frames.push(f),
    );
    const box = document.createElement("div");
    const el = document.createElement("div");
    box.append(el);
    document.body.append(box);
    let top = 300;
    el.getBoundingClientRect = () => ({ top }) as DOMRect;
    const scroller = document.scrollingElement ?? document.documentElement;
    const scrollBy = vi.fn();
    scroller.scrollBy = scrollBy;

    holdInPlace(el, box);
    top = 260;
    frames.shift()!(0);
    expect(scrollBy).toHaveBeenCalledExactlyOnceWith({
      top: -40,
      behavior: "instant",
    });
    window.dispatchEvent(new Event("wheel"));
    top = 200;
    frames.shift()!(16);
    expect(scrollBy).toHaveBeenCalledTimes(1);
    box.remove();
  });
});
