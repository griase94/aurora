/**
 * The menu's rows: names and descriptions, the checkbox contract, the group's
 * heading, the deprecated names, and the direction the menu takes along.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Host from "./dropdown-menu.test.svelte";

const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
beforeEach(() => warn.mockClear());
afterEach(() => cleanup());

async function open(props: Record<string, unknown> = {}) {
  render(Host, { props });
  await fireEvent.keyDown(screen.getByText("Open"), { key: "Enter" });
  await screen.findByRole("menu");
}
const textOf = (ids: string | null) =>
  (ids ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? null);

describe("a row's name", () => {
  it("is the label; the second line is its description and the keys are said once", async () => {
    await open();
    const row = screen.getByRole("menuitem", { name: "Edit" });
    expect(row).toBe(screen.getByTestId("full"));
    expect(textOf(row.getAttribute("aria-describedby"))).toEqual([null, "What it does"]);
    expect(row.getAttribute("aria-describedby")).toMatch(/^mine /);
    expect(row.getAttribute("aria-keyshortcuts")).toBe("Control+E");
    expect(
      row.querySelector('[data-slot="dropdown-menu-item-shortcut"]')!.getAttribute("aria-hidden"),
    ).toBe("true");
  });

  it("stays the caller's when the caller names the row", async () => {
    await open();
    const row = screen.getByTestId("named");
    expect(row.getAttribute("aria-label")).toBe("Mine");
    expect(row.hasAttribute("aria-labelledby")).toBe(false);
    expect(textOf(row.getAttribute("aria-describedby"))).toEqual(["More"]);
  });

  it("holds for a radio row", async () => {
    await open();
    const row = screen.getByRole("menuitemradio", { name: "Newest" });
    expect(textOf(row.getAttribute("aria-describedby"))).toEqual(["By date"]);
  });
});

describe("what a row draws", () => {
  it("leaves the children of a plain row as they are", async () => {
    await open();
    const row = screen.getByTestId("plain");
    expect(row.firstElementChild!.tagName).toBe("svg");
    expect(row.querySelector("[data-slot]")).toBeNull();
  });

  it("keeps its look through `child` and under a slot name of its own, and points at no line it did not draw", async () => {
    await open();
    const link = screen.getByTestId("link");
    expect(link.tagName).toBe("A");
    expect(link.dataset["slot"]).toBe("own-slot");
    expect(link.hasAttribute("data-menu-row")).toBe(true);
    expect(link.hasAttribute("aria-describedby")).toBe(false);
    expect(link.getAttribute("aria-keyshortcuts")).toBe("Control+L");
  });

  it("maps the deprecated names, and says so", async () => {
    await open();
    for (const id of ["critical", "destructive"]) {
      expect(screen.getByTestId(id).dataset["tone"]).toBe("critical");
      expect(screen.getByTestId(id).dataset["variant"]).toBe("destructive");
    }
    expect(screen.getByTestId("destructive").dataset["inset"]).toBe("");
    expect(screen.getByTestId("plain").hasAttribute("data-inset")).toBe(false);
  });

  it("a disabled row does nothing", async () => {
    const onSelect = vi.fn();
    await open({ onSelect });
    const row = screen.getByTestId("off");
    expect(row.getAttribute("aria-disabled")).toBe("true");
    await fireEvent.click(row);
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.queryByRole("menu")).not.toBeNull();
  });

  it("a disabled row that says why is reached by the arrow keys, one that does not is skipped", async () => {
    await open();
    const before = screen.getByTestId("named");
    before.focus();
    await fireEvent.keyDown(before, { key: "ArrowDown" });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("locked")));
  });

  it.each(["locked", "locked-box", "locked-radio"])("%s says it is off and does nothing", async (id) => {
    const called = vi.fn();
    await open({ onSelect: called, onCheckedChange: called });
    const row = screen.getByTestId(id);
    expect(row.getAttribute("aria-disabled")).toBe("true");
    expect(row.hasAttribute("data-disabled")).toBe(false);
    expect(textOf(row.getAttribute("aria-describedby"))[0]).toBeTruthy();
    const state = row.getAttribute("aria-checked");
    await fireEvent.click(row);
    await fireEvent.keyDown(row, { key: "Enter" });
    expect(called).not.toHaveBeenCalled();
    expect(row.getAttribute("aria-checked")).toBe(state);
    expect(screen.queryByRole("menu")).not.toBeNull();
  });
});

describe("CheckboxItem", () => {
  it("switches, reports the new state once, and leaves the menu open", async () => {
    const onCheckedChange = vi.fn();
    await open({ onCheckedChange });
    const row = screen.getByRole("menuitemcheckbox", { name: "Amount" });
    await fireEvent.click(row);
    await waitFor(() => expect(row.getAttribute("aria-checked")).toBe("true"));
    expect(onCheckedChange.mock.calls).toEqual([[true]]);
    await fireEvent.click(row);
    await waitFor(() => expect(row.getAttribute("aria-checked")).toBe("false"));
    expect(screen.queryByRole("menu")).not.toBeNull();
  });

  it("reports nothing when the caller refuses", async () => {
    const onCheckedChange = vi.fn();
    await open({ refuse: true, onCheckedChange });
    const row = screen.getByTestId("box");
    await fireEvent.click(row);
    expect(row.getAttribute("aria-checked")).toBe("false");
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it("a mixed row is switched on, and closes the menu when asked to", async () => {
    await open();
    const row = screen.getByTestId("mixed");
    expect(row.getAttribute("aria-checked")).toBe("mixed");
    const box = row.querySelector('[data-slot="dropdown-menu-checkbox-item-indicator"]')!;
    expect(box.getAttribute("data-state")).toBe("indeterminate");
    await fireEvent.click(row);
    expect(box.getAttribute("data-state")).toBe("checked");
    await waitFor(() => expect(screen.getByText("Open").getAttribute("aria-expanded")).toBe("false"));
  });
});

describe("a Label", () => {
  it("names the Group and the RadioGroup it stands in", async () => {
    await open();
    expect(screen.getByRole("group", { name: "Columns" })).toBe(screen.getByTestId("group"));
    expect(screen.getByRole("group", { name: "Order" })).toBe(screen.getByTestId("radios"));
    // The heading is text, not a group inside the group.
    expect(screen.getByText("Columns").hasAttribute("role")).toBe(false);
    expect(screen.getByText("Alone").dataset["slot"]).toBe("dropdown-menu-label");
  });
});

describe("the writing direction", () => {
  /** The box the menu hangs in: outside the page's markup, it carries the direction. */
  const directed = () => screen.getByRole("menu").closest<HTMLElement>("[data-bits-floating-content-wrapper]")!;

  it.each([
    [{}, "ltr"],
    [{ dir: "rtl" }, "rtl"],
    [{ dir: "ltr", around: "rtl" }, "rtl"],
  ])("with %j the menu is %s", async (props, dir) => {
    await open(props);
    expect(directed().getAttribute("dir")).toBe(dir);
  });

  it("stays while the menu closes", async () => {
    await open({ dir: "ltr", around: "rtl" });
    const box = directed();
    const seen: (string | null)[] = [];
    const watch = new MutationObserver(() => seen.push(box.getAttribute("dir")));
    watch.observe(box, { attributes: true, attributeFilter: ["dir"] });
    await fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    await waitFor(() => expect(screen.getByText("Open").getAttribute("aria-expanded")).toBe("false"));
    watch.disconnect();
    expect(seen).toEqual([]);
  });
});
