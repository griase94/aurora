// @vitest-environment node
import { describe, expect, it } from "vitest";
import { splitBottomNav } from "./bottom";
import { appTree, icon } from "./nav.test.fixtures.ts";
import { findNavItems } from "./match";
import type { NavItem } from "./types";

const ids = (list: { kind: string; item?: NavItem }[]) =>
  list.map((c) => (c.kind === "more" ? "more" : c.item?.id));

describe("splitBottomNav", () => {
  it("keeps only items with href and icon, in the order given", () => {
    const split = splitBottomNav(appTree(), {
      bottomItems: ["schedule", "dashboard", "open", "customers"],
    });
    expect(split.cells.map((i) => i.id)).toEqual([
      "schedule",
      "dashboard",
      "customers",
    ]);
  });

  it.each([
    [2, false, 3, 0],
    [3, false, 4, 0],
    [4, false, 5, 0],
    [5, false, 6, 0],
  ])(
    "puts a %i-cell row with More into start without an action",
    (n, _a, start, end) => {
      const picks = [
        "dashboard",
        "jobs",
        "schedule",
        "customers",
        "invoices",
      ].slice(0, n);
      const split = splitBottomNav(appTree(), { bottomItems: picks });
      expect(split.start).toHaveLength(start);
      expect(split.end).toHaveLength(end);
    },
  );

  it.each([
    [2, 3, 1, 2],
    [3, 4, 2, 2],
    [4, 5, 2, 3],
    [5, 6, 3, 3],
  ])(
    "splits %i cells + More around an action into %i -> %i / %i",
    (n, total, start, end) => {
      const picks = [
        "dashboard",
        "jobs",
        "schedule",
        "customers",
        "invoices",
      ].slice(0, n);
      const split = splitBottomNav(appTree(), {
        bottomItems: picks,
        action: true,
      });
      expect(split.start.length + split.end.length).toBe(total);
      expect(split.start).toHaveLength(start);
      expect(split.end).toHaveLength(end);
      expect(ids(split.end).at(-1)).toBe("more");
    },
  );

  it("splits without More when everything is a cell", () => {
    const items: NavItem[] = [
      { id: "a", label: "A", href: "/a", icon },
      { id: "b", label: "B", href: "/b", icon },
      { id: "c", label: "C", href: "/c", icon },
      { id: "d", label: "D", href: "/d", icon },
    ];
    const split = splitBottomNav(items, {
      bottomItems: ["a", "b", "c", "d"],
      action: true,
    });
    expect(split.more).toBe(false);
    expect(split.start).toHaveLength(2);
    expect(split.end).toHaveLength(2);
    expect(ids(split.end)).not.toContain("more");
  });

  it("does not need More for the children of a cell", () => {
    const items: NavItem[] = [
      {
        id: "a",
        label: "A",
        href: "/a",
        icon,
        children: [{ id: "a1", label: "A1", href: "/a/1" }],
      },
      { id: "b", label: "B", href: "/b", icon },
      { id: "c", label: "C", href: "/c", icon },
    ];
    expect(splitBottomNav(items, { bottomItems: ["a", "b", "c"] }).more).toBe(
      false,
    );
  });

  it("needs More for a footer item", () => {
    const items: NavItem[] = [
      { id: "a", label: "A", href: "/a", icon },
      { id: "b", label: "B", href: "/b", icon },
      { id: "c", label: "C", href: "/c", icon },
      { id: "s", label: "S", href: "/s", placement: "footer" },
    ];
    expect(splitBottomNav(items, { bottomItems: ["a", "b", "c"] }).more).toBe(
      true,
    );
  });

  it("needs More for a link below a section that is no cell", () => {
    const items: NavItem[] = [
      { id: "a", label: "A", href: "/a", icon },
      {
        id: "sec",
        label: "Sec",
        kind: "section",
        children: [{ id: "x", label: "X", href: "/x" }],
      },
    ];
    expect(splitBottomNav(items, { bottomItems: ["a"] }).more).toBe(true);
  });

  it("marks More current for a child of a non-cell item", () => {
    const tree = appTree();
    const current = findNavItems(tree, ["revenue"])[0];
    const split = splitBottomNav(tree, {
      bottomItems: ["dashboard", "jobs", "schedule"],
      current,
    });
    expect(split.moreCurrent).toBe(true);
  });

  it("marks More current for a footer item", () => {
    const tree = appTree();
    const split = splitBottomNav(tree, {
      bottomItems: ["dashboard", "jobs", "schedule"],
      current: findNavItems(tree, ["settings"])[0],
    });
    expect(split.moreCurrent).toBe(true);
  });

  it("does not mark More current for a cell or a child of a cell", () => {
    const tree = appTree();
    const base = { bottomItems: ["dashboard", "jobs", "schedule"] };
    expect(
      splitBottomNav(tree, {
        ...base,
        current: findNavItems(tree, ["jobs"])[0],
      }).moreCurrent,
    ).toBe(false);
    expect(
      splitBottomNav(tree, {
        ...base,
        current: findNavItems(tree, ["open"])[0],
      }).moreCurrent,
    ).toBe(false);
    expect(splitBottomNav(tree, base).moreCurrent).toBe(false);
  });

  it("lists badges that no cell stands for", () => {
    const tree = appTree();
    findNavItems(tree, ["invoices"])[0].badge = 4;
    const split = splitBottomNav(tree, {
      bottomItems: ["dashboard", "jobs", "invoices"],
    });
    expect(split.hidden).toEqual([]);
    const other = splitBottomNav(tree, {
      bottomItems: ["dashboard", "jobs", "schedule"],
    });
    expect(other.hidden.map((i) => i.id)).toEqual(["invoices"]);
    const none = splitBottomNav(tree, {
      bottomItems: ["dashboard", "schedule", "customers"],
    });
    expect(none.hidden.map((i) => i.id)).toEqual(["jobs", "open", "invoices"]);
  });

  it("reports problems", () => {
    const tree = appTree();
    tree.push({ id: "bare", label: "Bare", href: "/bare" });
    const split = splitBottomNav(tree, {
      bottomItems: ["ghost", "bare", "settings", "dashboard"],
    });
    expect(split.problems).toEqual([
      'bottom item "ghost" is not in the tree',
      'bottom item "bare" needs an href and an icon',
      'bottom item "settings" is a footer item',
      "a bottom bar wants 3 to 5 items, got 2",
    ]);
  });

  it("warns about more than five cells", () => {
    const items: NavItem[] = "abcdef"
      .split("")
      .map((id) => ({ id, label: id, href: `/${id}`, icon }));
    const split = splitBottomNav(items, {
      bottomItems: items.map((i) => i.id),
    });
    expect(split.problems).toEqual(["a bottom bar wants 3 to 5 items, got 6"]);
  });

  it("reports no problems for a good list", () => {
    expect(
      splitBottomNav(appTree(), {
        bottomItems: ["dashboard", "jobs", "schedule"],
      }).problems,
    ).toEqual([]);
  });
});
