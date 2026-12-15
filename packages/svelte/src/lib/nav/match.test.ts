// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  findNavItems,
  matchNav,
  navBadgeTotal,
  navCurrentAttr,
  navTrailToBreadcrumbs,
  rollupBadge,
} from "./match";
import { appTree } from "./nav.test.fixtures.ts";
import type { NavItem } from "./types";

const at = (path: string) => new URL(path, "https://app.example");
const idOf = (items: NavItem[], path: string, base = "") =>
  matchNav(items, at(path), base).current?.id ?? null;

describe("matchNav", () => {
  it("matches an exact href", () => {
    expect(idOf(appTree(), "/schedule")).toBe("schedule");
  });

  it("matches below a prefix href", () => {
    expect(idOf(appTree(), "/customers/42/edit")).toBe("customers");
  });

  it("lets exact beat prefix", () => {
    const items: NavItem[] = [
      { id: "a", label: "A", href: "/a/b/c" },
      { id: "b", label: "B", href: "/a/b", match: "exact" },
    ];
    expect(idOf(items, "/a/b")).toBe("b");
    const swapped: NavItem[] = [
      { id: "long", label: "L", href: "/a/b" },
      { id: "exact", label: "E", href: "/a/b/c", match: "exact" },
    ];
    expect(idOf(swapped, "/a/b/c")).toBe("exact");
  });

  it("lets a longer matched path beat a shorter one", () => {
    const items: NavItem[] = [
      { id: "short", label: "S", href: "/a" },
      { id: "long", label: "L", href: "/a/b" },
    ];
    expect(idOf(items, "/a/b/c")).toBe("long");
  });

  it("counts represents entries as prefix matches", () => {
    const items: NavItem[] = [
      { id: "jobs", label: "Jobs", href: "/jobs", represents: ["/work"] },
    ];
    expect(idOf(items, "/work")).toBe("jobs");
    expect(idOf(items, "/work/7")).toBe("jobs");
    expect(idOf(items, "/workshop")).toBeNull();
  });

  it("wins with a function match, treated as exact", () => {
    const items: NavItem[] = [
      { id: "a", label: "A", href: "/a", match: "exact" },
      { id: "fn", label: "F", href: "/z", match: (u) => u.pathname === "/a" },
    ];
    expect(idOf(items, "/a")).toBe("fn");
    expect(idOf(items, "/q")).toBeNull();
  });

  it("ignores query and hash", () => {
    expect(idOf(appTree(), "/schedule?week=3#top")).toBe("schedule");
  });

  it("matches the root only exactly", () => {
    const items = appTree();
    expect(idOf(items, "/")).toBe("dashboard");
    expect(idOf(items, "/unknown")).toBeNull();
    const rootPrefix: NavItem[] = [{ id: "home", label: "Home", href: "/" }];
    expect(idOf(rootPrefix, "/anything")).toBeNull();
  });

  it("treats base and base plus a slash as the root", () => {
    const items: NavItem[] = [
      { id: "home", label: "Home", href: "/app/" },
      { id: "jobs", label: "Jobs", href: "/app/jobs" },
    ];
    expect(idOf(items, "/app", "/app")).toBe("home");
    expect(idOf(items, "/app/", "/app")).toBe("home");
    expect(idOf(items, "/app/other", "/app")).toBeNull();
    expect(idOf(items, "/app/jobs/1", "/app")).toBe("jobs");
  });

  it("does not match /jobs against /jobsite", () => {
    expect(idOf(appTree(), "/jobsite")).toBeNull();
  });

  it("ignores a trailing slash on the page and on hrefs", () => {
    expect(idOf(appTree(), "/schedule/")).toBe("schedule");
    const items: NavItem[] = [
      { id: "a", label: "A", href: "/a/", match: "exact" },
    ];
    expect(idOf(items, "/a")).toBe("a");
  });

  it("lets a footer item be current", () => {
    expect(idOf(appTree(), "/settings/profile")).toBe("settings");
  });

  it("never makes a section current", () => {
    const items: NavItem[] = [
      { id: "sec", label: "Work", kind: "section", href: "/work" },
    ];
    expect(idOf(items, "/work")).toBeNull();
  });

  it("keeps sections out of the trail", () => {
    const items: NavItem[] = [
      {
        id: "sec",
        label: "Work",
        kind: "section",
        children: [{ id: "a", label: "A", href: "/a" }],
      },
    ];
    const result = matchNav(items, at("/a"));
    expect(result.trail.map((i) => i.id)).toEqual(["a"]);
  });

  it("lets a nested child win over its parent", () => {
    const result = matchNav(appTree(), at("/jobs/open"));
    expect(result.current?.id).toBe("open");
    expect(result.trail.map((i) => i.id)).toEqual(["jobs", "open"]);
  });

  it("falls back to the parent below an unlisted child path", () => {
    expect(idOf(appTree(), "/jobs/archive")).toBe("jobs");
  });

  it("ignores external items", () => {
    const items: NavItem[] = [
      { id: "docs", label: "Docs", href: "/docs", external: true },
    ];
    expect(idOf(items, "/docs")).toBeNull();
  });

  it("returns an empty result when nothing matches", () => {
    expect(matchNav(appTree(), at("/nope"))).toEqual({
      current: null,
      trail: [],
      via: null,
    });
  });

  it("picks one winner across the whole tree, not one per group", () => {
    const items: NavItem[] = [
      {
        id: "g1",
        label: "G1",
        kind: "section",
        children: [{ id: "x", label: "X", href: "/a" }],
      },
      {
        id: "g2",
        label: "G2",
        kind: "section",
        children: [{ id: "y", label: "Y", href: "/a/b" }],
      },
    ];
    expect(idOf(items, "/a/b")).toBe("y");
  });
});

describe("findNavItems", () => {
  it("returns items in the order of the ids and skips unknown ones", () => {
    const found = findNavItems(appTree(), [
      "open",
      "nope",
      "dashboard",
      "jobs",
    ]);
    expect(found.map((i) => i.id)).toEqual(["open", "dashboard", "jobs"]);
  });
});

describe("navTrailToBreadcrumbs", () => {
  it("drops the href of the last crumb", () => {
    const crumbs = navTrailToBreadcrumbs(matchNav(appTree(), at("/jobs/open")));
    expect(crumbs).toEqual([
      { label: "Jobs", href: "/jobs" },
      { label: "Open" },
    ]);
  });

  it("keeps the href of the last crumb for a page below the item", () => {
    const crumbs = navTrailToBreadcrumbs(
      matchNav(appTree(), at("/jobs/open/42")),
    );
    expect(crumbs).toEqual([
      { label: "Jobs", href: "/jobs" },
      { label: "Open", href: "/jobs/open" },
    ]);
    const rep: NavItem[] = [
      { id: "a", label: "A", href: "/a", represents: ["/x"] },
    ];
    expect(navTrailToBreadcrumbs(matchNav(rep, at("/x")))).toEqual([
      { label: "A", href: "/a" },
    ]);
  });

  it("drops the href of the last crumb for a function match", () => {
    const fn: NavItem[] = [
      { id: "a", label: "A", href: "/a", match: (u) => u.pathname === "/z" },
    ];
    expect(navTrailToBreadcrumbs(matchNav(fn, at("/z")))).toEqual([
      { label: "A" },
    ]);
  });

  it("keeps a parent without href without one", () => {
    const items: NavItem[] = [
      {
        id: "g",
        label: "Group",
        children: [{ id: "a", label: "A", href: "/a" }],
      },
    ];
    expect(navTrailToBreadcrumbs(matchNav(items, at("/a")))).toEqual([
      { label: "Group" },
      { label: "A" },
    ]);
  });

  it("is empty without a match", () => {
    expect(
      navTrailToBreadcrumbs({ current: null, trail: [], via: null }),
    ).toEqual([]);
  });
});

describe("matchNav via", () => {
  it("names how the current item matched", () => {
    const items: NavItem[] = [
      { id: "a", label: "A", href: "/a", represents: ["/x"] },
      { id: "f", label: "F", href: "/f", match: (u) => u.pathname === "/z" },
    ];
    const via = (p: string) => matchNav(items, at(p)).via;
    expect(via("/a")).toBe("exact");
    expect(via("/a/1")).toBe("prefix");
    expect(via("/x/1")).toBe("represents");
    expect(via("/z")).toBe("function");
    expect(via("/nowhere")).toBeNull();
  });
});

describe("navCurrentAttr", () => {
  it("gives page, true or nothing", () => {
    const tree = appTree();
    const exact = matchNav(tree, at("/jobs/open"));
    const open = findNavItems(tree, ["open"])[0];
    const jobs = findNavItems(tree, ["jobs"])[0];
    expect(navCurrentAttr(exact, open)).toBe("page");
    expect(navCurrentAttr(exact, jobs)).toBeUndefined();
    const below = matchNav(tree, at("/jobs/open/7"));
    expect(navCurrentAttr(below, open)).toBe("true");
    expect(navCurrentAttr(below, jobs)).toBeUndefined();
    expect(navCurrentAttr(matchNav(tree, at("/none")), open)).toBeUndefined();
  });
});

describe("rollupBadge", () => {
  it("sums, takes the most severe tone and the item's label", () => {
    const item: NavItem = {
      id: "p",
      label: "P",
      badge: 1,
      badgeTone: "info",
      badgeLabel: "1 new",
      children: [
        { id: "c", label: "C", badge: 2, badgeTone: "critical" },
        { id: "d", label: "D", badge: 3 },
      ],
    };
    expect(rollupBadge(item)).toEqual({
      count: 6,
      tone: "critical",
      label: "1 new",
    });
  });

  it("orders every tone and is null at zero", () => {
    const order = [
      "critical",
      "warn",
      "open",
      "info",
      "success",
      "brand",
      "neutral",
    ] as const;
    for (let i = 0; i < order.length; i++) {
      const item: NavItem = {
        id: "p",
        label: "P",
        children: order.slice(i).map((tone, k) => ({
          id: `c${k}`,
          label: "C",
          badge: 1,
          badgeTone: tone,
        })),
      };
      expect(rollupBadge(item)?.tone).toBe(order[i]);
    }
    expect(rollupBadge({ id: "p", label: "P" })).toBeNull();
  });
});

describe("navBadgeTotal", () => {
  it("adds the own badge and all descendants", () => {
    const jobs = findNavItems(appTree(), ["jobs"])[0];
    expect(navBadgeTotal(jobs)).toBe(5);
  });

  it("is zero without badges", () => {
    expect(navBadgeTotal(findNavItems(appTree(), ["reports"])[0])).toBe(0);
  });
});

describe("matchNav speed", () => {
  it("matches a 200-item, 3-level tree in under 4 ms (median of 50)", () => {
    const items: NavItem[] = [];
    for (let a = 0; a < 5; a++) {
      const children: NavItem[] = [];
      for (let b = 0; b < 8; b++) {
        const leaves: NavItem[] = [];
        for (let c = 0; c < 4; c++) {
          leaves.push({
            id: `l${a}-${b}-${c}`,
            label: "Leaf",
            href: `/s${a}/g${b}/p${c}`,
          });
        }
        children.push({
          id: `g${a}-${b}`,
          label: "Group",
          href: `/s${a}/g${b}`,
          children: leaves,
        });
      }
      items.push({ id: `s${a}`, label: "Section", href: `/s${a}`, children });
    }
    expect(5 + 40 + 160).toBe(205);
    const url = at("/s4/g7/p3/detail");
    const times: number[] = [];
    for (let run = 0; run < 50; run++) {
      const start = performance.now();
      matchNav(items, url);
      times.push(performance.now() - start);
    }
    times.sort((x, y) => x - y);
    expect(times[25]).toBeLessThan(4);
  });
});

describe("matchNav tie and encoding rules", () => {
  it("scores a represents entry equal to the page as a prefix match", () => {
    const items: NavItem[] = [
      { id: "jobs", label: "Jobs", href: "/jobs", represents: ["/jobs/new"] },
      { id: "new", label: "New", href: "/jobs/new" },
    ];
    const hit = matchNav(items, at("/jobs/new"));
    expect(hit.current?.id).toBe("new");
    expect(hit.via).toBe("exact");
  });

  it("lets the first item win a tie across unrelated branches", () => {
    const items: NavItem[] = [
      { id: "a", label: "A", href: "/x" },
      { id: "g", label: "G", children: [{ id: "b", label: "B", href: "/x" }] },
    ];
    expect(matchNav(items, at("/x")).current?.id).toBe("a");
  });

  it("lets a child beat its own parent on the same href", () => {
    const items: NavItem[] = [
      {
        id: "p",
        label: "P",
        href: "/x",
        children: [{ id: "c", label: "C", href: "/x" }],
      },
    ];
    expect(matchNav(items, at("/x")).current?.id).toBe("c");
  });

  it("compares percent-decoded paths in both directions", () => {
    const raw: NavItem[] = [{ id: "u", label: "U", href: "/über" }];
    expect(matchNav(raw, at("/%C3%BCber/1")).current?.id).toBe("u");
    const encoded: NavItem[] = [{ id: "u", label: "U", href: "/%C3%BCber" }];
    expect(matchNav(encoded, at("/über/1")).current?.id).toBe("u");
  });

  it("keeps an encoded slash encoded, so it never starts a segment", () => {
    const items: NavItem[] = [{ id: "a", label: "A", href: "/a" }];
    expect(matchNav(items, at("/a%2Fb")).current).toBeNull();
    expect(matchNav(items, at("/a%2fb")).current).toBeNull();
    expect(matchNav(items, at("/a/b")).current?.id).toBe("a");
    const same: NavItem[] = [{ id: "s", label: "S", href: "/a%2Fb" }];
    expect(matchNav(same, at("/a%2fb")).current?.id).toBe("s");
  });

  it("keeps a malformed escape as it is", () => {
    const items: NavItem[] = [{ id: "m", label: "M", href: "/100%" }];
    expect(matchNav(items, at("/100%/x")).current?.id).toBe("m");
  });
});
