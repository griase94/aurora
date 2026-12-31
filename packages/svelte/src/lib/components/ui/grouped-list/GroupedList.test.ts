import { cleanup, render, screen, within } from "@testing-library/svelte";
import { afterEach, describe, expect, it } from "vitest";
import Host from "./GroupedList.test.svelte";

afterEach(cleanup);

const slots = (name: string) => [
  ...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`),
];
const words = (el: Element | undefined) =>
  el?.textContent?.replace(/\s+/g, " ").trim();

describe("GroupedList: structure", () => {
  it("is a group named by its label, without landmarks of its own", () => {
    render(Host);
    expect(screen.getByRole("group", { name: "Bookings" })).not.toBeNull();
    expect(screen.queryAllByRole("region")).toEqual([]);
  });

  it("heads each group at the level it is told, 2 by default", () => {
    render(Host);
    expect(
      screen.getAllByRole("heading", { level: 2 }).map(words),
    ).toEqual(["September 2026", "August 2026"]);
    cleanup();
    render(Host, { headingLevel: 3 });
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(2);
    expect(screen.queryAllByRole("heading", { level: 2 })).toEqual([]);
  });

  it("names each list by its heading, and its rows lie flush", () => {
    render(Host);
    const list = screen.getByRole("list", { name: "September 2026" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("list", { name: "August 2026" })).not.toBeNull();
    for (const row of slots("entity-row"))
      expect(row.getAttribute("data-variant")).toBe("flush");
  });

  it("reads description, figure label and figure in order", () => {
    render(Host);
    const [first] = slots("list-group");
    expect(words(first!.querySelector('[data-slot="list-group-description"]')!))
      .toBe("2 bookings");
    expect(words(first!.querySelector('[data-slot="list-group-figure"]')!)).toMatch(
      /^Net:\s\+€199\.00$/,
    );
  });

  it("draws no empty box without description, figure or action", () => {
    render(Host);
    const [first, second] = slots("list-group");
    for (const slot of ["description", "figure", "actions"])
      expect(second!.querySelector(`[data-slot="list-group-${slot}"]`)).toBeNull();
    expect(second!.querySelector(".end")).toBeNull();
    expect(first!.querySelector('[data-slot="list-group-actions"]')).toBeNull();
    cleanup();
    render(Host, { action: true });
    expect(
      within(slots("list-group-actions")[0]!).getByRole("button", {
        name: "Export",
      }),
    ).not.toBeNull();
  });

  it("keeps all groups in one surface by default, or makes each a card", () => {
    render(Host);
    expect(slots("grouped-list")[0]!.getAttribute("data-head")).toBe("tint");
    cleanup();
    render(Host, { head: "card" });
    expect(slots("grouped-list")[0]!.getAttribute("data-head")).toBe("card");
  });

  it("marks what pins under a bar only when the heads are sticky", () => {
    render(Host);
    expect(document.querySelectorAll("[data-pinned-under]")).toHaveLength(2);
    cleanup();
    render(Host, { sticky: false });
    expect(document.querySelectorAll("[data-pinned-under]")).toHaveLength(0);
    expect(document.querySelectorAll("[data-stuck-sentinel]")).toHaveLength(0);
  });

  it("is busy while loading and draws no groups", () => {
    render(Host, { loading: true });
    const list = screen.getByRole("group", { name: "Bookings" });
    expect(list.getAttribute("aria-busy")).toBe("true");
    expect(slots("list-group")).toEqual([]);
    expect(list.textContent).toContain("Loading Bookings");
  });

  it("estimatedRows lets the browser skip rows off screen", () => {
    render(Host, { estimatedRows: 40 });
    const [first, second] = slots("list-group");
    const rows = (g: HTMLElement) =>
      g.querySelector<HTMLElement>('[data-slot="list-group-rows"]')!;
    expect(rows(first!).hasAttribute("data-estimated")).toBe(true);
    expect(rows(first!).style.getPropertyValue("--_group-rows")).toBe("40");
    expect(first!.hasAttribute("data-month-group")).toBe(true);
    expect(rows(second!).hasAttribute("data-estimated")).toBe(false);
    expect(second!.hasAttribute("data-month-group")).toBe(false);
  });
});
