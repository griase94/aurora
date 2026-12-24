// @vitest-environment node
import { describe, expect, it } from "vitest";
import { moreSummary, splitBottomNav } from "./bottom";
import { appTree, icon } from "./nav.test.fixtures.ts";
import { findNavItems } from "./match";
import type { NavItem } from "./types";

const ids = (list: { kind: string; item?: NavItem }[]) =>
  list.map((c) => (c.kind === "more" ? "more" : c.item?.id));

describe("splitBottomNav", () => {
  it("keeps the items with an href, in the order given", () => {
    const split = splitBottomNav(appTree(), {
      bottomItems: ["schedule", "dashboard", "open", "customers"],
    });
    expect(split.cells.map((i) => i.id)).toEqual([
      "schedule",
      "dashboard",
      "open",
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

  describe("centring an action", () => {
    const names = ["dashboard", "jobs", "schedule", "customers", "invoices"];
    const cases: [number, boolean, boolean][] = [];
    for (const n of [2, 3, 4, 5])
      for (const extra of [false, true]) cases.push([n, extra, true]);
    it.each(cases)(
      "%i items, extra %s: both halves hold equally many cells",
      (n, extra) => {
        // A tree where nothing else is reachable, so only `extra` forces More.
        const items: NavItem[] = names
          .slice(0, n)
          .map((id) => ({ id, label: id, href: `/${id}`, icon }));
        const split = splitBottomNav(items, {
          bottomItems: names.slice(0, n),
          action: true,
          hasExtra: extra,
        });
        expect(split.start.length).toBe(split.end.length);
        expect(split.start.length + split.end.length).toBeGreaterThan(0);
        expect(split.start.length + split.end.length).toBeLessThanOrEqual(4);
        if (split.more) expect(ids(split.end).at(-1)).toBe("more");
        // The same tree with a reachable item outside the bar.
        const withOther = splitBottomNav(
          [...items, { id: "x", label: "X", href: "/x" }],
          { bottomItems: names.slice(0, n), action: true, hasExtra: extra },
        );
        expect(withOther.more).toBe(true);
        expect(withOther.start.length).toBe(withOther.end.length);
      },
    );

    it.each([
      [2, false, 2, false],
      [2, true, 1, true],
      [3, false, 3, true],
      [3, true, 3, true],
      [4, false, 4, false],
      [4, true, 3, true],
      [5, false, 3, true],
      [5, true, 3, true],
    ])(
      "%i items, extra %s: keeps %i cells, More %s",
      (n, extra, kept, more) => {
        const items: NavItem[] = names
          .slice(0, n)
          .map((id) => ({ id, label: id, href: `/${id}`, icon }));
        const split = splitBottomNav(items, {
          bottomItems: names.slice(0, n),
          action: true,
          hasExtra: extra,
        });
        expect(split.cells).toHaveLength(kept);
        expect(split.more).toBe(more);
      },
    );

    it("reports the items moved behind More", () => {
      const tree = appTree();
      const split = splitBottomNav(tree, {
        bottomItems: ["dashboard", "jobs", "schedule", "customers"],
        action: true,
      });
      expect(split.problems).toContain(
        'bottom item "customers" moved behind More to keep the action centred',
      );
    });

    it("counts a moved item as hidden and for moreCurrent", () => {
      const tree = appTree();
      findNavItems(tree, ["customers"])[0].badge = 2;
      const split = splitBottomNav(tree, {
        bottomItems: ["dashboard", "jobs", "schedule", "customers"],
        action: true,
        current: findNavItems(tree, ["customers"])[0],
      });
      expect(split.hidden.map((i) => i.id)).toContain("customers");
      expect(split.moreCurrent).toBe(true);
      expect(split.currentCellId).toBeNull();
    });
  });

  it("forces More with hasExtra", () => {
    const items: NavItem[] = "abc"
      .split("")
      .map((id) => ({ id, label: id, href: `/${id}`, icon }));
    const base = { bottomItems: ["a", "b", "c"] };
    expect(splitBottomNav(items, base).more).toBe(false);
    expect(splitBottomNav(items, { ...base, hasExtra: true }).more).toBe(true);
  });

  it("names the cell that holds the current trail", () => {
    const tree = appTree();
    const base = { bottomItems: ["dashboard", "jobs", "schedule"] };
    const at = (id: string) =>
      splitBottomNav(tree, { ...base, current: findNavItems(tree, [id])[0] });
    expect(at("jobs").currentCellId).toBe("jobs");
    expect(at("open").currentCellId).toBe("jobs");
    expect(at("open").moreCurrent).toBe(false);
    expect(at("revenue").currentCellId).toBeNull();
    expect(splitBottomNav(tree, base).currentCellId).toBeNull();
  });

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
      'bottom item "bare" has no icon and shows its initial',
      'bottom item "settings" is a footer item',
    ]);
    expect(split.cells.map((item) => item.id)).toContain("bare");
    tree.push({ id: "group", label: "Group", icon });
    expect(
      splitBottomNav(tree, { bottomItems: ["group", "dashboard", "settings"] })
        .problems,
    ).toEqual([
      'bottom item "group" needs an href',
      'bottom item "settings" is a footer item',
    ]);
  });

  it("two places are enough for a bar, one is not", () => {
    const items: NavItem[] = "ab"
      .split("")
      .map((id) => ({ id, label: id, href: `/${id}`, icon }));
    const split = splitBottomNav(items, { bottomItems: ["a", "b"] });
    expect(split.problems).toEqual([]);
    expect(split.cells.map((item) => item.id)).toEqual(["a", "b"]);
    expect(split.more).toBe(false);
    expect(
      splitBottomNav(items.slice(0, 1), { bottomItems: ["a"] }).problems,
    ).toEqual(["a bottom bar wants 2 to 5 items, got 1"]);
  });

  it("warns about more than five cells", () => {
    const items: NavItem[] = "abcdef"
      .split("")
      .map((id) => ({ id, label: id, href: `/${id}`, icon }));
    const split = splitBottomNav(items, {
      bottomItems: items.map((i) => i.id),
    });
    expect(split.problems).toEqual(["a bottom bar wants 2 to 5 items, got 6"]);
  });

  it("reports no problems for a good list", () => {
    expect(
      splitBottomNav(appTree(), {
        bottomItems: ["dashboard", "jobs", "schedule"],
      }).problems,
    ).toEqual([]);
  });

  it("summarises More: current label and hidden badges", () => {
    const tree = appTree();
    findNavItems(tree, ["invoices"])[0].badge = 4;
    findNavItems(tree, ["invoices"])[0].badgeTone = "warn";
    findNavItems(tree, ["open"])[0].badgeTone = "info";
    const current = findNavItems(tree, ["revenue"])[0];
    const split = splitBottomNav(tree, {
      bottomItems: ["dashboard", "schedule", "customers"],
      current,
    });
    expect(moreSummary(split, current)).toEqual({
      currentLabel: "Revenue",
      badgeCount: 9,
      tone: "warn",
    });
    const quiet = splitBottomNav(appTree(), {
      bottomItems: ["dashboard", "jobs", "open"],
    });
    expect(moreSummary(quiet, null)).toEqual({
      currentLabel: null,
      badgeCount: 0,
      tone: null,
    });
  });

  it("keeps More for an action with 3 cells and says it holds nothing extra", () => {
    const items: NavItem[] = "abc"
      .split("")
      .map((id) => ({ id, label: id, href: `/${id}`, icon }));
    const split = splitBottomNav(items, {
      bottomItems: ["a", "b", "c"],
      action: true,
    });
    expect(split.more).toBe(true);
    expect(split.start).toHaveLength(2);
    expect(split.end).toHaveLength(2);
    expect(
      split.problems.some((p) =>
        p.includes("More cell was added to keep the action centred"),
      ),
    ).toBe(true);
  });

  it("returns an empty row for an action with no valid cell", () => {
    const split = splitBottomNav(appTree(), {
      bottomItems: ["ghost"],
      action: true,
    });
    expect(split.start).toEqual([]);
    expect(split.end).toEqual([]);
    expect(split.problems).toContain('bottom item "ghost" is not in the tree');
  });
});
