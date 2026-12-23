// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createRawSnippet } from "svelte";
import { render as renderServer } from "svelte/server";
import PageShell from "./PageShell.svelte";
import type { PageShellProps } from "./index.js";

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

  it("marks a named width, and carries a custom one inline", () => {
    for (const width of ["form", "list", "wide", "full"]) {
      const out = html({ width });
      expect(out).toContain(`data-width="${width}"`);
      expect(out).not.toContain("--au-page-width-custom");
    }
    const out = html({ width: "60rem", style: "color: red" });
    expect(out).toContain('data-width="custom"');
    expect(out).toMatch(/style="[^"]*color: red[^"]*--au-page-width-custom: 60rem/);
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
});
