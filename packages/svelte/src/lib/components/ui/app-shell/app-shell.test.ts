// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createRawSnippet } from "svelte";
import { render as renderServer } from "svelte/server";
import AppShell from "./AppShell.svelte";
import { appShellMessagesEn } from "./messages.js";
import { NAV_WIDTHS } from "../../../nav/index.js";
import { ITEMS } from "../bottom-nav/bottom-nav.test.fixtures.js";

const at = (path: string) => new URL(path, "https://app.example.test");
const bare = (body: string) => body.replace(/<!--.*?-->/g, "");
const page = createRawSnippet(() => ({ render: () => `<p>Page</p>` }));
const slot = (name: string) =>
  createRawSnippet((s: () => { layout: string; actionsMax: number }) => ({
    render: () => `<span data-probe="${name}" data-layout="${s().layout}" data-max="${s().actionsMax}">${name}</span>`,
  }));
const html = (props: Record<string, unknown> = {}) =>
  bare(renderServer(AppShell, { props: { items: ITEMS, url: at("/"), children: page, ...props } }).body);
const attr = (out: string, name: string) => out.match(new RegExp(`data-slot="app-shell"[^>]*?${name}="([^"]*)"`))?.[1];

describe("AppShell on the server", () => {
  it("names the mode from the props: desktop form until it can measure", () => {
    expect(attr(html(), "data-navigation")).toBe("sidebar");
    expect(attr(html({ sidebarCollapsed: true }), "data-navigation")).toBe("rail");
    expect(attr(html({ navigation: "drawer" }), "data-navigation")).toBe("drawer");
    expect(attr(html({ navigation: "top" }), "data-navigation")).toBe("top");
    expect(attr(html({ navigation: "sidebar" }), "data-navigation")).toBe("sidebar");
    expect(attr(html({ navigation: "drawer", bottomItems: ["home", "jobs", "schedule"] }), "data-navigation")).toBe("drawer");
    expect(attr(html({ scroll: "main" }), "data-scroll")).toBe("main");
  });

  it("puts the skip link to main first, and names the landmarks", () => {
    const out = html({ bottomItems: ["home", "jobs", "schedule"] });
    const first = out.match(/<a [^>]*>/)?.[0] ?? "";
    expect(first).toContain('data-slot="app-shell-skip-link"');
    const main = out.match(/<main [^>]*>/)?.[0] ?? "";
    expect(first).toContain(`href="#${main.match(/id="([^"]+)"/)?.[1]}"`);
    expect(main).toContain('tabindex="-1"');
    expect(out).toContain("<header");
    const navs = [...out.matchAll(/<nav [^>]*aria-label="([^"]+)"/g)].map((m) => m[1]);
    expect(navs).toEqual(["Main", "Shortcuts"]);
  });

  it("hands every slot its state, actionsMax 2 before measuring", () => {
    const out = html({ actions: slot("actions"), navFoot: slot("foot"), workspace: slot("ws") });
    expect(out).toMatch(/data-probe="actions" data-layout="topbar" data-max="2"/);
    expect(out).toMatch(/data-probe="foot" data-layout="sidebar"/);
    expect(out).toMatch(/data-probe="ws" data-layout="sidebar"/);
    expect(html({ sidebarCollapsed: true, navFoot: slot("foot") })).toMatch(/data-probe="foot" data-layout="rail"/);
  });

  it("puts the scope after the brand and before the search, and names main as the app says", () => {
    const out = html({ scope: slot("scope"), command: slot("search"), mainId: "main-content" });
    expect(out).toMatch(/data-probe="scope" data-layout="topbar" data-max="2"/);
    expect(out.indexOf('data-slot="app-shell-lead"')).toBeLessThan(out.indexOf('data-slot="app-shell-scope"'));
    expect(out.indexOf('data-slot="app-shell-scope"')).toBeLessThan(out.indexOf('data-slot="app-shell-command"'));
    expect(out).toMatch(/<main[^>]*id="main-content"/);
    expect(out).toContain('href="#main-content"');
    expect(html({})).not.toContain("app-shell-scope");
  });

  it("hands the navigation its open groups and the rail its badge", () => {
    expect(html({ openGroups: ["jobs"] })).toMatch(/data-slot="side-nav-panel" data-state="open"/);
    expect(html({ openGroups: [] })).not.toMatch(/data-slot="side-nav-panel" data-state="open"/);
    const rail = html({ sidebarCollapsed: true, railBadge: "count" });
    expect(rail).toMatch(/data-slot="side-nav-badge" data-variant="count" data-tone="critical"[^>]*>99\+</);
    expect(html({ sidebarCollapsed: true })).toMatch(/data-slot="side-nav-badge" data-variant="dot" data-tone="critical"/);
  });

  it("renders top links instead of the panel in top mode", () => {
    const out = html({ navigation: "top", url: at("/schedule") });
    expect(out).toContain('data-slot="app-shell-top-nav"');
    expect(out).not.toContain('data-slot="app-shell-nav-panel"');
    expect(out).toMatch(/<a href="\/schedule"[^>]*aria-current="page"/);
  });

  it("gives a top link its badge, its new tab and the honest current state", () => {
    const items = [
      ...ITEMS,
      { id: "help", label: "Help", href: "https://help.example.test", external: true, placement: "footer" as const },
    ];
    const out = html({ items, navigation: "top", url: at("/schedule/42") });
    // The page lies below the link: it is the current place, not the page itself.
    expect(out).toMatch(/<a href="\/schedule"[^>]*aria-current="true"/);
    expect(out).toMatch(/href="\/invoices"[^>]*>.*?data-tone="critical"[^>]*>99\+<.*?140 new items/s);
    expect(out).toMatch(/href="https:\/\/help\.example\.test"[^>]*target="_blank" rel="noopener noreferrer"/);
    expect(out).toContain("(opens in a new tab)");
  });

  it("hands the height of the sub-items to its navigation", () => {
    expect(html()).toMatch(/<nav[^>]*data-slot="side-nav"[^>]*data-subitem-height="compact"/);
    expect(html({ subitemHeight: "row" })).toMatch(/<nav[^>]*data-slot="side-nav"[^>]*data-subitem-height="row"/);
  });

  it("hands its mark to every form of the navigation", () => {
    const out = html({ bottomItems: ["home", "jobs", "schedule"], navMark: "ink" });
    expect(attr(out, "data-nav-mark")).toBe("ink");
    expect(out).toMatch(/<nav[^>]*data-slot="side-nav"[^>]*data-nav-mark="ink"/);
    expect(out).toMatch(/<nav[^>]*data-slot="bottom-nav"[^>]*data-nav-mark="ink"/);
    expect(attr(html(), "data-nav-mark")).toBe("tint");
    // A top link keeps the room of its semibold form.
    expect(html({ navigation: "top" })).toMatch(/data-slot="app-shell-top-label" data-label="Schedule"/);
  });

  it("hands the centre action's look to the bottom bar", () => {
    const bar = { bottomItems: ["home", "jobs", "schedule"], action: slot("new") };
    expect(html(bar)).toMatch(/<nav[^>]*data-slot="bottom-nav"[^>]*data-action-look="tint"/);
    expect(html({ ...bar, actionLook: "seated" })).toMatch(/<nav[^>]*data-slot="bottom-nav"[^>]*data-action-look="seated"/);
  });

  it("stamps how the bars meet the page, a sheet by default", () => {
    expect(attr(html(), "data-frame")).toBe("sheet");
    expect(attr(html({ frame: "blend" }), "data-frame")).toBe("blend");
    expect(attr(html({ frame: "tone" }), "data-frame")).toBe("tone");
    expect(attr(html({ scroll: "main" }), "data-frame")).toBe("sheet");
  });

  it("starts a wide page at the navigation with the bar's tools in the corner; top navigation centres both", () => {
    const start = html();
    expect([attr(start, "data-page-anchor"), attr(start, "data-topbar-align")]).toEqual(["rail", "split"]);
    const top = html({ navigation: "top" });
    expect([attr(top, "data-page-anchor"), attr(top, "data-topbar-align")]).toEqual(["centred", "column"]);
    const asked = html({ navigation: "top", pageAnchor: "anchored", topbarAlign: "window" });
    expect([attr(asked, "data-page-anchor"), attr(asked, "data-topbar-align")]).toEqual(["anchored", "window"]);
    const former = html({ pageAnchor: "centred", topbarAlign: "column" });
    expect([attr(former, "data-page-anchor"), attr(former, "data-topbar-align")]).toEqual(["centred", "column"]);
  });

  it("names the home link by the brand, so its visible word is in the name", () => {
    expect(appShellMessagesEn.home({ name: "Northside Repairs" })).toBe("Northside Repairs, home");
    expect(html()).toMatch(/data-slot="app-shell-home"[^>]*aria-label="Home"/);
  });

  it("stamps where the sidebar starts: a preset, or a length the measured mode reads", () => {
    expect(attr(html(), "data-sidebar-from")).toBe("xl");
    expect(attr(html({ sidebarFrom: "lg" }), "data-sidebar-from")).toBe("lg");
    expect(attr(html({ sidebarFrom: "70rem" }), "data-sidebar-from")).toBe("custom");
    expect(attr(html({ sidebarFrom: "wide" }), "data-sidebar-from")).toBe("xl");
  });

  it("stamps where the phone form ends: a preset, or a length that counts once measured", () => {
    expect(attr(html(), "data-rail-from")).toBe("sm");
    expect(attr(html({ railFrom: "md" }), "data-rail-from")).toBe("md");
    expect(attr(html({ railFrom: "44rem" }), "data-rail-from")).toBe("sm");
    expect(attr(html({ railFrom: "90rem" }), "data-rail-from")).toBe("md");
    expect(attr(html({ railFrom: "90rem" }), "data-navigation")).toBe("sidebar");
    expect(attr(html({ railFrom: "30rem" }), "data-rail-from")).toBe("sm");
  });

  it("stamps where the search becomes a field, for the first paint", () => {
    expect(attr(html(), "data-command-from")).toBe("tablet");
    expect(attr(html({ commandFieldFrom: "wide" }), "data-command-from")).toBe("wide");
    expect(attr(html({ commandFieldFrom: "45rem" }), "data-command-from")).toBe("custom");
    expect(attr(html({ navigation: "sidebar" }), "data-command-from")).toBe("wide");
  });

  it("draws a length for sidebarFrom like xl until it has measured itself, also one above the server's width", () => {
    expect(attr(html({ sidebarFrom: "50rem" }), "data-navigation")).toBe("sidebar");
    expect(attr(html({ sidebarFrom: "100rem" }), "data-navigation")).toBe("sidebar");
  });

  it("says nothing about a pending navigation before the delay", () => {
    const out = html({ pending: true });
    expect(out).not.toContain("aria-busy");
    expect(out).not.toContain('role="progressbar"');
  });

  it("gives the window's ground the same step at 40rem and, with railFrom md, at 48rem", () => {
    const css = readFileSync(new URL("./app-shell.css", import.meta.url), "utf8");
    const block = (width: string) => new RegExp(`\\n  @media \\(width >= ${width}\\) \\{\\n(.*?)\\n  \\}\\n`, "s").exec(css)![1]!;
    const sm = block("40rem");
    expect(sm.match(/--_page-ground:/g)).toHaveLength(2);
    expect(block("48rem")).toBe(sm.replaceAll(':where(:not([data-rail-from="md"]))', ':where([data-rail-from="md"])'));
  });

  it("keeps its container-query thresholds equal to the nav model's", () => {
    const sheet = readFileSync(new URL("./app-shell.css", import.meta.url), "utf8");
    // The gutter alone goes by 40rem itself: it follows the shell's width, not the navigation's form.
    const gutter = /@container app-shell \(min-width: 40rem\) \{\s*\[data-slot="app-shell-frame"\] \{\s*--_gutter: 1\.5rem;\s*\}\s*\}/g;
    expect(sheet.match(gutter)).toHaveLength(1);
    const css = sheet.replace(gutter, "");
    const from = (name: string) => new Set([...css.matchAll(new RegExp(`@container ${name} \\(min-width: ([\\d.]+rem)\\)`, "g"))].map((m) => m[1]));
    expect(from("app-shell")).toEqual(new Set([NAV_WIDTHS.topLinks, NAV_WIDTHS.sidebarLg, NAV_WIDTHS.sidebar]));
    // A phone's width goes by the names of railFrom, on both sides of it, and by no other.
    const steps = [
      ["app-shell-sm", NAV_WIDTHS.rail],
      ["app-shell-md", NAV_WIDTHS.railMd],
    ] as const;
    for (const [name, width] of steps) {
      expect(from(name)).toEqual(new Set([width]));
      const queries = [...css.matchAll(new RegExp(`@container ${name} (\\(.*\\)) \\{`, "g"))].map((m) => m[1]!);
      expect(queries).toContain(`(width < ${width})`);
      expect(queries.filter((q) => !q.includes(width))).toEqual([]);
    }
    expect(css).not.toMatch(new RegExp(`@container app-shell \\([^)]*\\b(${NAV_WIDTHS.rail}|${NAV_WIDTHS.railMd})`));
    expect(css).not.toMatch(/@media[^{]*(min|max)-width/);
  });

  it("starts a collapsed sidebar's start inset at the rail's width with labels", () => {
    const css = readFileSync(new URL("./app-shell.css", import.meta.url), "utf8");
    const labelled = css.match(/\[data-rail-labels="always"\] \{\s*--_rail-w: var\(--au-app-shell-rail-width, ([\d.]+rem)\)/)?.[1];
    const inset = css.match(
      /\[data-sidebar="collapsed"\]\[data-rail-labels="always"\]\) \{\s*--au-app-shell-inset-start: var\(--au-app-shell-rail-width, ([\d.]+rem)\)/,
    )?.[1];
    expect(labelled).toBe("6rem");
    expect(inset).toBe(labelled);
  });

  it("prints the page alone, whole", () => {
    const css = readFileSync(new URL("./app-shell.css", import.meta.url), "utf8");
    const print = css.slice(css.indexOf("@media print"));
    for (const slot of ["topbar", "nav-panel", "bottom-bar"]) expect(print).toContain(`[data-slot="app-shell-${slot}"]`);
    expect(print).toContain("display: none !important");
  });
});
