// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createRawSnippet } from "svelte";
import { render as renderServer } from "svelte/server";
import PageShell from "./PageShell.svelte";
import { PAGE_WIDTH_PX, type PageShellProps } from "./index.js";

const bare = (body: string) => body.replace(/<!--.*?-->/g, "");
const snip = (markup: string) => createRawSnippet(() => ({ render: () => markup }));
const html = (props: Partial<PageShellProps>) =>
  bare(renderServer(PageShell, { props: { children: snip("<p>Body</p>"), ...props } }).body);

describe("PageShell on the server", () => {
  it("renders the column with the content, list width by default", () => {
    const out = html({});
    expect(out).toMatch(/^<div[^>]*data-slot="page-shell"[^>]*data-page-shell=""[^>]*data-width="list"/);
    expect(out).toMatch(/data-slot="page-shell-column"[^>]*>\s*<div data-slot="page-shell-content"[^>]*><p>Body<\/p>/);
    expect(out).not.toContain("page-shell-nav");
  });

  it("marks the width and the rail", () => {
    expect(html({ width: "form", rail: true })).toMatch(/data-width="form"[^>]*data-rail=""/);
  });

  it("puts a local nav behind a disclosure that controls it", () => {
    const out = html({ nav: snip("<nav>Sections</nav>"), navLabel: "Settings: Billing" });
    const toggle = out.match(/<button[^>]*data-slot="page-shell-nav-toggle"[^>]*>/)?.[0] ?? "";
    expect(toggle).toContain('aria-expanded="false"');
    const id = toggle.match(/aria-controls="([^"]+)"/)?.[1];
    expect(out).toContain(`id="${id}" data-slot="page-shell-nav"`);
    expect(out).toContain("Settings: Billing");
    expect(html({ nav: snip("<nav>x</nav>"), navOpen: true })).toMatch(/data-nav-open=""/);
    expect(html({ nav: snip("<nav>x</nav>") })).toContain(">Sections</span>");
  });

  it("renders the aside after the content", () => {
    expect(html({ aside: snip("<p>Help</p>") })).toMatch(/page-shell-content.*data-slot="page-shell-aside"[^>]*><p>Help<\/p>/s);
  });

  it("knows the four caps", () => {
    expect(PAGE_WIDTH_PX).toEqual({ form: 640, list: 1200, wide: 1680, full: 2400 });
  });
});
