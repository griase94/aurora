// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createRawSnippet } from "svelte";
import { render as renderServer } from "svelte/server";
import AppShell from "./AppShell.svelte";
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

  it("renders top links instead of the panel in top mode", () => {
    const out = html({ navigation: "top", url: at("/schedule") });
    expect(out).toContain('data-slot="app-shell-top-nav"');
    expect(out).not.toContain('data-slot="app-shell-nav-panel"');
    expect(out).toMatch(/<a href="\/schedule" aria-current="page">/);
  });

  it("marks main busy while pending, without the line before the delay", () => {
    const out = html({ pending: true });
    expect(out).toMatch(/<main [^>]*aria-busy="true"/);
    expect(out).not.toContain('role="progressbar"');
  });

  it("keeps its container-query thresholds equal to the nav model's", () => {
    const css = readFileSync(new URL("./app-shell.css", import.meta.url), "utf8");
    const queries = [...css.matchAll(/@container app-shell \(min-width: ([\d.]+rem)\)/g)].map((m) => m[1]);
    expect(new Set(queries)).toEqual(new Set([NAV_WIDTHS.rail, NAV_WIDTHS.sidebar]));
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
});
