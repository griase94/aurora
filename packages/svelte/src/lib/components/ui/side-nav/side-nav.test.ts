// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createRawSnippet } from "svelte";
import { render as renderServer } from "svelte/server";
import SideNav from "./SideNav.svelte";
import type { NavItem } from "../../../nav/index.js";
import { ITEMS } from "./side-nav.test.fixtures.js";

const at = (path: string) => new URL(path, "https://app.example.test");
const bare = (body: string) => body.replace(/<!--.*?-->/g, "");
const html = (props: Record<string, unknown>) =>
  bare(renderServer(SideNav, { props: { items: ITEMS, ...props } }).body);

/** The opening tag of the element whose attribute `attr` equals `value`. */
const tagWith = (out: string, attr: string, value: string) =>
  out.match(new RegExp(`<[a-z]+[^>]*${attr}="${value}"[^>]*>`))?.[0] ?? "";

describe("SideNav on the server", () => {
  it("renders the anatomy: nav, list, items, links, the footer list last", () => {
    const out = html({ url: at("/") });
    expect(out).toMatch(/^<nav[^>]*data-slot="side-nav"[^>]*data-layout="expanded"/);
    expect(out).toContain('aria-label="Main"');
    expect(out).toContain('data-slot="side-nav-list"');
    expect(out).toMatch(/<ul data-slot="side-nav-foot"[^>]*>.*<\/ul><\/nav>$/s);
  });

  it("marks exactly one link current: page when exact, true when reached below it", () => {
    let out = html({ url: at("/jobs/open") });
    expect(out.match(/aria-current=/g)).toHaveLength(1);
    expect(tagWith(out, "href", "/jobs/open")).toContain('aria-current="page"');
    out = html({ url: at("/jobs/open/42") });
    expect(out.match(/aria-current=/g)).toHaveLength(1);
    expect(tagWith(out, "href", "/jobs/open")).toContain('aria-current="true"');
  });

  it("holds open the group that holds the current item, and closes the others", () => {
    const out = html({ url: at("/jobs/done") });
    expect(tagWith(out, "aria-label", "Show Jobs pages")).toContain('aria-expanded="true"');
    expect(out).toMatch(/data-slot="side-nav-toggle"[^>]*data-row=""[^>]*aria-expanded="false"/);
    expect(tagWith(out, "href", "/jobs")).toContain("data-in-trail");
  });

  it("names a linked parent's toggle by the message and keeps a link-less parent's label", () => {
    const out = html({ url: at("/") });
    expect(out).toContain('aria-label="Show Jobs pages"');
    expect(out).toMatch(/<button[^>]*data-row=""[^>]*aria-controls="[^"]+-children-people"[^>]*>.*?>People</s);
    const de = html({ url: at("/"), messages: { toggleGroup: ({ label }: { label: string }) => `${label}: Unterseiten zeigen` } });
    expect(de).toContain('aria-label="Jobs: Unterseiten zeigen"');
  });

  it("keeps collapsible:false children open with no toggle", () => {
    const out = html({ url: at("/") });
    expect(out).not.toContain("Show Reports pages");
    expect(out).toMatch(/data-slot="side-nav-panel" data-state="open"[^>]*><ul data-slot="side-nav-children" id="[^"]+-children-reports"/);
  });

  it("names its mark, and keeps the semibold room of every label so no row moves, unless it is asked to fit", () => {
    expect(html({ url: at("/") })).toMatch(/<nav[^>]*data-label-room="steady"/);
    expect(html({ url: at("/"), labelRoom: "fit" })).toMatch(/<nav[^>]*data-label-room="fit"/);
    expect(html({ url: at("/") })).toMatch(/<nav[^>]*data-nav-mark="tint"/);
    const out = html({ url: at("/invoices"), navMark: "bar" });
    expect(out).toMatch(/<nav[^>]*data-nav-mark="bar"/);
    expect(out).toMatch(/data-slot="side-nav-label" data-label="Invoices"[^>]*><span[^>]*>Invoices</);
  });

  it("names the height of its sub-items, and takes a length of its own", () => {
    expect(html({ url: at("/") })).toMatch(/<nav[^>]*data-subitem-height="compact"/);
    expect(html({ url: at("/"), subitemHeight: "row" })).toMatch(/<nav[^>]*data-subitem-height="row"/);
    const own = html({ url: at("/"), subitemHeight: "1.875rem" }).match(/<nav[^>]*>/)?.[0] ?? "";
    expect(own).toContain('data-subitem-height="custom"');
    expect(own).toContain("--_sub-custom: 1.875rem");
    expect(html({ url: at("/"), subitemHeight: "" })).toMatch(/<nav[^>]*data-subitem-height="compact"/);
  });

  it("labels a section's list by its label", () => {
    const out = html({ url: at("/") });
    const id = out.match(/data-slot="side-nav-section-label" id="([^"]+)"/)?.[1];
    expect(id).toBeTruthy();
    expect(out).toContain(`aria-labelledby="${id}"`);
  });

  it("caps a badge at 99+ and speaks the exact count; a closed group shows the rollup", () => {
    const out = html({ url: at("/") });
    expect(out).toMatch(/data-variant="count" data-tone="critical"[^>]*aria-hidden="true"[^>]*>99\+</);
    expect(out).toContain("140 new items");
    // Jobs is closed: its children's 3 roll up onto it, in their tone.
    expect(out).toMatch(/href="\/jobs".*?data-tone="warn"[^>]*>3</s);
  });

  it("shows a sign for a new tab in the full list, and none in the rail", () => {
    expect(html({ url: at("/") })).toContain('data-slot="side-nav-external"');
    expect(html({ url: at("/"), layout: "rail" })).not.toContain('data-slot="side-nav-external"');
  });

  it("names a rail without labels by a tooltip, and leaves the link's own name alone", () => {
    const out = html({ url: at("/"), layout: "rail", railLabels: "never" });
    expect(out).toMatch(/<span[^>]*data-slot="tooltip"[^>]*hidden[^>]*>Invoices</);
    const link = tagWith(out, "href", "/invoices");
    expect(link).not.toContain("aria-labelledby");
    expect(link).not.toContain("aria-describedby");
    expect(html({ url: at("/"), layout: "rail" })).not.toContain('data-slot="tooltip"');
  });

  it("speaks a badge's meaning when the item names one, and says an external link opens a tab", () => {
    const items: NavItem[] = [
      { id: "a", label: "Bills", href: "/bills", badge: 1, badgeLabel: "1 overdue" },
      ...ITEMS.slice(-1),
    ];
    const out = html({ items, url: at("/") });
    expect(out).toContain("1 overdue");
    expect(out).not.toContain("1 new item");
    expect(out).toMatch(/target="_blank" rel="noopener noreferrer"/);
    expect(out).toContain("(opens in a new tab)");
  });

  it("draws a rail badge as a dot, and as the capped count on the icon with railBadge", () => {
    const out = html({ url: at("/"), layout: "rail", railBadge: "count" });
    expect(out).toContain('data-rail-labels="always"');
    expect(out).toMatch(/href="\/invoices"[^>]*>.*?data-variant="count" data-tone="critical"[^>]*>99\+</s);
    expect(out).toContain("140 new items");
    const dots = html({ url: at("/"), layout: "rail" });
    expect(dots).toMatch(/href="\/invoices"[^>]*>.*?data-variant="dot" data-tone="critical"/s);
    expect(dots).not.toMatch(/data-variant="count"[^>]*>99\+/);
    expect(dots).toContain("140 new items");
  });

  it("a soft hyphen in a label is drawn, and left out of every name", () => {
    const items: NavItem[] = [
      { id: "y", label: "Year\u00ADend", href: "/y" },
      { id: "g", label: "Long\u00ADgroup", children: [{ id: "g1", label: "One", href: "/g/1" }] },
    ];
    const out = html({ items, url: at("/") });
    expect(out).toMatch(/data-slot="side-nav-label" data-label="Year\u00ADend" data-soft="" data-last="" aria-hidden="true"/);
    expect(out).toMatch(/<span class="sr-only[^"]*">Yearend<\/span>/);
    expect(html({ items, url: at("/"), layout: "rail" })).toContain('aria-label="Longgroup"');
    expect(html({ url: at("/") })).not.toContain("data-soft");
  });

  it("gives a rail parent a disclosure button for its flyout, its title a link", () => {
    const out = html({ url: at("/jobs"), layout: "rail" });
    expect(out).toMatch(/<button[^>]*id="[^"]+-trigger-jobs"[^>]*aria-expanded="false"[^>]*aria-controls="[^"]+-flyout-jobs"/);
    expect(out).toMatch(/data-slot="side-nav-flyout" id="[^"]+-flyout-jobs" hidden/);
    expect(out).toMatch(/<a data-slot="side-nav-flyout-title" href="\/jobs" aria-current="page"/);
    // The flyout is closed: the button is what says that the page is in here.
    expect(tagWith(out, "id", '[^"]+-trigger-jobs')).toContain('aria-current="true"');
    expect(out.match(/aria-current=/g)).toHaveLength(2);
  });

  it("marks the rail's own entries, so a flyout's rows keep the full list's look", () => {
    const out = html({ url: at("/"), layout: "rail" });
    expect(tagWith(out, "href", "/invoices")).toContain('data-slot="side-nav-link"');
    expect(out).toMatch(/<li data-slot="side-nav-item" data-rail=""[^>]*><a[^>]*href="\/invoices"/);
    const flyout = out.slice(out.indexOf('data-slot="side-nav-flyout"'));
    expect(flyout.slice(0, flyout.indexOf("</ul>"))).not.toContain("data-rail");
    expect(html({ url: at("/") })).not.toContain("data-rail=");
  });

  it("keeps the rail badge when the item snippet draws the content", () => {
    const item = createRawSnippet((it: () => NavItem) => ({ render: () => `<b>${it().label}</b>` }));
    const out = html({ url: at("/"), layout: "rail", item });
    expect(out).toMatch(/href="\/invoices"[^>]*>.*?<b>Invoices<\/b>.*?data-variant="dot" data-tone="critical"/s);
    expect(out).toContain("140 new items");
  });

  it("draws a rail item with no href and no children as a label, not an anchor without href", () => {
    const items: NavItem[] = [{ id: "note", label: "Notice" }];
    const out = html({ items, url: at("/"), layout: "rail" });
    expect(out).toMatch(/<span data-slot="side-nav-group-label"[^>]*>.*?Notice/s);
    expect(out).not.toMatch(/<a\b(?![^>]*href)/);
  });
});
