/**
 * Disclosure and DisclosureGroup in the DOM: who holds `open`, a refused
 * change, what the browser opens by itself, one open at a time, and where
 * focus goes. That a pressed row stands still on screen is measured in
 * apps/docs/tests/kit/disclosure.spec.ts.
 *
 * Setting `details.open` fires `toggle` at once in happy-dom. A browser fires
 * it in a later task, so a row it opens by itself, and a refused one, show for
 * a moment there; no test here can say how that looks.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import ErrorSummary from "../field-messages/ErrorSummary.svelte";
import { holdInPlace } from "./hold-in-place.js";
import Group from "./disclosure.test.svelte";
import Single from "./disclosure-single.test.svelte";

// The real one, with its calls on record.
vi.mock(import("./hold-in-place.js"), async (load) => {
  const real = await load();
  return { holdInPlace: vi.fn(real.holdInPlace) };
});

afterEach(() => {
  cleanup();
  vi.mocked(holdInPlace).mockClear();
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

  it("disabled: an invalid field inside still opens it", async () => {
    render(Single, { props: { disabled: true } });
    root()
      .querySelector("input")!
      .dispatchEvent(new Event("invalid", { cancelable: true }));
    await tick();
    expect(state()).toBe("open");
    expect(details().open).toBe(true);
    await fireEvent.click(row());
    expect(state()).toBe("open");
  });

  it("a refused opening by the browser brings focus back to the row", async () => {
    render(Single, { props: { refuse: true } });
    root().querySelector("input")!.focus();
    details().open = true;
    await tick();
    expect(details().open).toBe(false);
    expect(document.activeElement).toBe(row());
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
    // Opened without a transition, which is only gone while the jump lands.
    const page = document.documentElement;
    expect(page.hasAttribute("data-au-jump")).toBe(true);
    await vi.waitFor(() =>
      expect(page.hasAttribute("data-au-jump")).toBe(false),
    );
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

  it("single: holds for what the caller opens too, and reports none of it", async () => {
    const onRow = vi.fn();
    const { rerender } = render(Group, {
      props: { type: "single", initial: ["b", "c"], onRow },
    });
    expect(states()).toEqual(["closed", "open", "closed"]);
    await rerender({ initial: ["a", "b", "c"] });
    expect(states()).toEqual(["open", "closed", "closed"]);
    expect(details("b").open).toBe(false);
    expect(onRow).not.toHaveBeenCalled();
  });

  it("single: several openKeys open one, the first on mount, then the new one", async () => {
    const onOpenKeysChange = vi.fn();
    const { rerender } = render(Group, {
      props: { type: "single", openKeys: ["b", "a"], onOpenKeysChange },
    });
    expect(states()).toEqual(["closed", "open", "closed"]);
    await rerender({ openKeys: ["c", "b"] });
    expect(states()).toEqual(["closed", "closed", "open"]);
    expect(onOpenKeysChange).not.toHaveBeenCalled();
  });

  it("a group that becomes single keeps its first open row", async () => {
    const { rerender } = render(Group, {
      props: { initial: ["a", "b", "c"] },
    });
    expect(states()).toEqual(["open", "open", "open"]);
    await rerender({ type: "single" });
    expect(states()).toEqual(["open", "closed", "closed"]);
  });

  it("two single groups on a page do not close each other", async () => {
    render(Group, { props: { type: "single", initial: "a", two: true } });
    await fireEvent.click(row("b"));
    expect(states()).toEqual(["closed", "open", "closed"]);
    expect(state("x")).toBe("open");
    await fireEvent.click(row("y"));
    expect(state("x")).toBe("closed");
    expect(state("b")).toBe("open");
  });

  it("holds a pressed row in place, not one the browser jumps into", async () => {
    render(Group, { props: { type: "single", initial: "a" } });
    root("c")
      .querySelector("input")!
      .dispatchEvent(new Event("invalid", { cancelable: true }));
    await tick();
    expect(states()).toEqual(["closed", "closed", "open"]);
    details("b").open = true; // as find-in-page does
    await tick();
    expect(states()).toEqual(["closed", "open", "closed"]);
    expect(holdInPlace).not.toHaveBeenCalled();
    await fireEvent.click(row("c"));
    expect(holdInPlace).toHaveBeenCalledTimes(1);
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
  function stage() {
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((f) =>
      frames.push(f),
    );
    const box = document.createElement("div");
    document.body.append(box);
    const scroller = document.scrollingElement ?? document.documentElement;
    const scrollBy = vi.fn();
    scroller.scrollBy = scrollBy;
    /** A row in the box, and where it stands. */
    const place = (top: number) => {
      const at = { top };
      const el = document.createElement("div");
      el.getBoundingClientRect = () => ({ ...at }) as DOMRect;
      box.append(el);
      return { el, at };
    };
    /** Runs what waits for the next frame. */
    const frame = () => frames.splice(0).forEach((f) => f(0));
    return { box, scrollBy, place, frame };
  }

  it("scrolls by what the element has moved, until the person takes over", () => {
    const { box, scrollBy, place, frame } = stage();
    const { el, at } = place(300);
    holdInPlace(el, box);
    at.top = 260;
    frame();
    expect(scrollBy).toHaveBeenCalledExactlyOnceWith({
      top: -40,
      behavior: "instant",
    });
    window.dispatchEvent(new Event("wheel"));
    at.top = 200;
    frame();
    expect(scrollBy).toHaveBeenCalledTimes(1);
    box.remove();
  });

  it("goes on after a second press on the held row, not after one elsewhere", () => {
    const { box, scrollBy, place, frame } = stage();
    const { el, at } = place(300);
    holdInPlace(el, box);
    el.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    at.top = 260;
    frame();
    expect(scrollBy).toHaveBeenCalledTimes(1);
    box.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    frame();
    expect(scrollBy).toHaveBeenCalledTimes(1);
    box.remove();
  });

  it("a new hold ends the one before", () => {
    const { box, scrollBy, place, frame } = stage();
    const first = place(300);
    const second = place(500);
    holdInPlace(first.el, box);
    holdInPlace(second.el, box);
    first.at.top = 200;
    second.at.top = 480;
    frame();
    expect(scrollBy).toHaveBeenCalledExactlyOnceWith({
      top: -20,
      behavior: "instant",
    });
    window.dispatchEvent(new Event("wheel"));
    box.remove();
  });
});
