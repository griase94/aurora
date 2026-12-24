/** The rules of a strip without its markup: focus order, the first active tab, ids, the link warning. */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  entryTab,
  firstActive,
  nextStop,
  ownTabLinks,
  tabId,
  tabPanelId,
  tabsFromItems,
  tabsFromLegacy,
  warnTabLinks,
} from "./tab-items.js";

type Row = { id: string; off?: boolean | string };
const drawn = (rows: Row[]) =>
  tabsFromItems(rows, {
    getKey: (r) => r.id,
    getLabel: (r) => r.id,
    getDisabled: (r) => r.off ?? false,
  });

describe("tabsFromItems", () => {
  it("tells a tab that is off from one that is off for a reason", () => {
    const [on, locked, why, empty] = drawn([
      { id: "a" },
      { id: "b", off: true },
      { id: "c", off: "Only the board" },
      { id: "d", off: "" },
    ]);
    expect([on!.locked, on!.reason]).toEqual([false, undefined]);
    expect([locked!.locked, locked!.reason]).toEqual([true, undefined]);
    expect([why!.locked, why!.reason]).toEqual([false, "Only the board"]);
    expect([empty!.locked, empty!.reason]).toEqual([false, undefined]);
  });
});

describe("the active and the entry tab", () => {
  it("is the first tab that is not off, for either reason", () => {
    expect(
      firstActive(
        drawn([{ id: "a", off: true }, { id: "b", off: "No" }, { id: "c" }]),
      ),
    ).toBe("c");
    expect(firstActive(drawn([{ id: "a", off: "No" }]))).toBe("a");
    expect(firstActive(drawn([]))).toBeUndefined();
  });

  it("leaves the Tab stop to the first tab that takes focus when the active one cannot", () => {
    const tabs = drawn([{ id: "a", off: true }, { id: "b" }, { id: "c" }]);
    expect(entryTab(tabs, "c")).toBe("c");
    expect(entryTab(tabs, "a")).toBe("b");
    expect(entryTab(tabs, "gone")).toBe("b");
  });
});

describe("nextStop", () => {
  const tabs = drawn([
    { id: "a", off: true },
    { id: "b" },
    { id: "c", off: "No" },
    { id: "d", off: true },
  ]);
  it("skips a locked tab, keeps one with a reason, and wraps", () => {
    expect(nextStop(tabs, 1, 1)).toBe(2);
    expect(nextStop(tabs, 2, 1)).toBe(1);
    expect(nextStop(tabs, 1, -1)).toBe(2);
  });
  it("starts from outside the strip for Home and End", () => {
    expect(nextStop(tabs, -1, 1)).toBe(1);
    expect(nextStop(tabs, tabs.length, -1)).toBe(2);
  });
  it("is -1 when no tab takes focus", () => {
    expect(nextStop([{ locked: true }], 0, 1)).toBe(-1);
    expect(nextStop([], -1, 1)).toBe(-1);
  });
});

describe("ids", () => {
  it("are the old ones without a strip", () => {
    expect([tabId("a b"), tabPanelId("a b")]).toEqual([
      "tab-a b",
      "tab-panel-a b",
    ]);
  });
  it("carry the strip's id, and never white space from a key", () => {
    expect([tabId("a", "s"), tabPanelId("a", "s")]).toEqual([
      "s-tab-a",
      "s-panel-a",
    ]);
    expect(tabId("a b", "s")).toBe("s-tab-a%20b");
  });
});

describe("a tab with href", () => {
  afterEach(() => vi.restoreAllMocks());
  it("warns once, and never about the library's own link tabs", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const links = [{ id: "a", label: "A", href: "/a" }];
    warnTabLinks(undefined);
    warnTabLinks([{ id: "a", label: "A" }]);
    warnTabLinks(ownTabLinks([...links]));
    expect(warn).not.toHaveBeenCalled();
    warnTabLinks(links);
    warnTabLinks([...links]);
    expect(warn).toHaveBeenCalledOnce();
  });
  it("keeps its link", () => {
    expect(
      tabsFromLegacy([{ id: "a", label: "A", href: "/a" }])[0]!.href,
    ).toBe("/a");
  });
});
