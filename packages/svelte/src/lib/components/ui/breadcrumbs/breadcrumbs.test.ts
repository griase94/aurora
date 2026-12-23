// @vitest-environment node
import { describe, expect, expectTypeOf, it } from "vitest";
import { render as renderServer } from "svelte/server";
import Breadcrumbs, { splitTrail, trailParent } from "./Breadcrumbs.svelte";
import type { BreadcrumbsProps } from "./index.js";
import { matchNav, navTrailToBreadcrumbs, type BreadcrumbItem, type NavItem } from "../../../nav/index.js";

const bare = (body: string) => body.replace(/<!--.*?-->/g, "");
const html = (props: Partial<BreadcrumbsProps> & { items: BreadcrumbItem[] }) =>
  bare(renderServer(Breadcrumbs, { props }).body);

const TRAIL: BreadcrumbItem[] = [
  { label: "Home", href: "/" },
  { label: "Customers", href: "/customers" },
  { label: "North depot", href: "/customers/north" },
  { label: "Sites", href: "/customers/north/sites" },
  { label: "Boiler room", href: "/customers/north/sites/7" },
  { label: "Service history" },
];

describe("Breadcrumbs on the server", () => {
  it("is a named nav with an ordered list; the last item is the current page and no link", () => {
    const out = html({ items: TRAIL.slice(0, 3).concat({ label: "Sites" }) });
    expect(out).toMatch(/^<nav[^>]*data-slot="breadcrumbs"[^>]*aria-label="Breadcrumb"/);
    expect(out).toContain('<ol data-slot="breadcrumbs-list"');
    expect(out.match(/aria-current=/g)).toHaveLength(1);
    expect(out).toMatch(/<span data-slot="breadcrumbs-current"[^>]*aria-current="page"[^>]*><span class="crumb-label[^"]*">Sites</);
    expect(out).not.toContain('data-slot="breadcrumbs-overflow"');
  });

  it("hides every separator from assistive technology", () => {
    const out = html({ items: TRAIL.slice(0, 4) });
    const seps = out.match(/<span data-slot="breadcrumbs-separator"[^>]*>/g) ?? [];
    expect(seps).toHaveLength(3);
    for (const s of seps) expect(s).toContain('aria-hidden="true"');
    // One list item per crumb: the separators sit inside the items.
    expect(out.match(/<li\b/g)).toHaveLength(4);
    expect(out).not.toMatch(/<li data-slot="breadcrumbs-separator"/);
  });

  it("collapses the middle over maxVisible into one menu button that counts the hidden levels", () => {
    const out = html({ items: TRAIL });
    expect(out).toContain('data-slot="breadcrumbs-overflow"');
    expect(out).toContain('aria-label="Show 2 more levels"');
    expect(out.match(/data-slot="breadcrumbs-(link|current)"/g)).toHaveLength(4);
    expect(html({ items: TRAIL, maxVisible: 3 })).toContain('aria-label="Show 3 more levels"');
    expect(html({ items: TRAIL, maxVisible: 6 })).not.toContain('data-slot="breadcrumbs-overflow"');
  });

  it("renders a back link to the nearest linked parent, for narrow containers", () => {
    const out = html({ items: TRAIL });
    expect(out).toMatch(/<a data-slot="breadcrumbs-back"[^>]*href="\/customers\/north\/sites\/7"/);
    expect(out).toMatch(/data-slot="breadcrumbs-back"[^>]*aria-label="Back to Boiler room"/);
    expect(html({ items: [{ label: "Home" }] })).not.toContain("breadcrumbs-back");
  });

  it("renders nothing for an empty trail", () => {
    expect(html({ items: [] })).toBe("");
  });

  it("gives a level without a link its own slot, never aria-current", () => {
    const out = html({ items: [{ label: "Home", href: "/" }, { label: "Archive" }, { label: "Agreements" }] });
    expect(out).toMatch(/<span data-slot="breadcrumbs-text"[^>]*><span[^>]*>Archive</);
    expect(out.match(/data-slot="breadcrumbs-text"[^>]*>/)![0]).not.toContain("aria-current");
    expect(out.match(/data-slot="breadcrumbs-current"/g)).toHaveLength(1);
  });

  it("gives a long label its full text as a title", () => {
    const long = "Quarterly maintenance agreement for the north depot";
    expect(html({ items: [{ label: "Home", href: "/" }, { label: long }] })).toContain(`title="${long}"`);
    expect(html({ items: TRAIL.slice(0, 2) })).not.toContain("title=");
  });

  it("takes the words from messages", () => {
    const out = html({ items: TRAIL, messages: { label: "Trail", showHidden: ({ count }) => `${count} hidden` } });
    expect(out).toContain('aria-label="Trail"');
    expect(out).toContain('aria-label="2 hidden"');
  });

  it("renders a trail made by navTrailToBreadcrumbs", () => {
    const items: NavItem[] = [
      { id: "jobs", label: "Jobs", href: "/jobs", children: [{ id: "open", label: "Open", href: "/jobs/open" }] },
    ];
    const crumbs = navTrailToBreadcrumbs(matchNav(items, new URL("https://app.example.test/jobs/open")));
    const out = html({ items: crumbs });
    expect(out).toMatch(/<a data-slot="breadcrumbs-link"[^>]*href="\/jobs"/);
    expect(out).toMatch(/aria-current="page"[^>]*><span[^>]*>Open</);
  });

  it("links the last item of a page below the navigation, and leads back to it when narrow", () => {
    const items: NavItem[] = [{ id: "jobs", label: "Jobs", href: "/jobs" }];
    const result = matchNav(items, new URL("https://app.example.test/jobs/1042"));
    expect(result.via).toBe("prefix");
    const crumbs = navTrailToBreadcrumbs(result);
    let out = html({ items: crumbs });
    expect(out).toMatch(/<a data-slot="breadcrumbs-link"[^>]*href="\/jobs"/);
    expect(out).toMatch(/<a data-slot="breadcrumbs-back"[^>]*href="\/jobs"/);
    expect(out).not.toContain("aria-current");
    out = html({ items: [...crumbs, { label: "Job 1042" }] });
    expect(out).toMatch(/aria-current="page"[^>]*><span[^>]*>Job 1042</);
  });
});

describe("splitTrail and trailParent", () => {
  it("keeps the first item and the last maxVisible - 1, never fewer than two", () => {
    const s = splitTrail(TRAIL, 4);
    expect(s.head.map((i) => i.label)).toEqual(["Home"]);
    expect(s.hidden.map((i) => i.label)).toEqual(["Customers", "North depot"]);
    expect(s.tail).toHaveLength(3);
    expect(splitTrail(TRAIL, 1).tail).toHaveLength(1);
    expect(splitTrail(TRAIL, 1).hidden).toHaveLength(4);
  });

  it("finds the last linked item, a linked last one included", () => {
    expect(trailParent([{ label: "A", href: "/a" }, { label: "B" }, { label: "C" }])?.label).toBe("A");
    expect(trailParent([{ label: "A", href: "/a" }, { label: "B", href: "/b" }])?.label).toBe("B");
    expect(trailParent([{ label: "A" }])).toBeUndefined();
  });

  it("types overflowOpen as the open state", () => {
    expectTypeOf<BreadcrumbsProps["overflowOpen"]>().toEqualTypeOf<boolean | undefined>();
  });
});
