// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, expectTypeOf, it } from "vitest";
import { createRawSnippet } from "svelte";
import { render as renderServer } from "svelte/server";
import PageHeader from "./PageHeader.svelte";
import type { PageHeaderProps } from "./index.js";

const bare = (body: string) => body.replace(/<!--.*?-->/g, "");
const html = (props: PageHeaderProps) => bare(renderServer(PageHeader, { props }).body);
const snip = (markup: string) => createRawSnippet(() => ({ render: () => markup }));

describe("PageHeader on the server", () => {
  it("renders a header with the title as an h1 by default", () => {
    const out = html({ title: "Open jobs" });
    expect(out).toMatch(/^<header[^>]*data-slot="page-header"/);
    expect(out).toMatch(/<h1[^>]*data-slot="page-header-title"[^>]*>Open jobs<\/h1>/);
  });

  it("renders the title at headingLevel", () => {
    expect(html({ title: "Billing", headingLevel: 2 })).toMatch(/<h2[^>]*>Billing<\/h2>/);
  });

  it("renders the back link with the parent's name, or Back when the label is empty", () => {
    let out = html({ title: "Job 1042", back: { href: "/jobs", label: "Jobs" } });
    expect(out).toMatch(/<a data-slot="page-header-back"[^>]*href="\/jobs"/);
    expect(out).toContain(">Jobs</span>");
    out = html({ title: "Job 1042", back: { href: "/jobs", label: "" } });
    expect(out).toContain(">Back</span>");
    out = html({ title: "Job 1042", back: { href: "/jobs", label: "" }, messages: { back: "Return" } });
    expect(out).toContain(">Return</span>");
  });

  it("names the back link by where it leads, and keeps the label as its text", () => {
    const out = html({ title: "Job 1042", back: { href: "/jobs", label: "Jobs" } });
    expect(out).toMatch(/<a data-slot="page-header-back"[^>]*aria-label="Back to Jobs"/);
    expect(out).not.toContain("title=");
    expect(html({ title: "Job 1042", back: { href: "/jobs", label: "" } })).not.toContain("aria-label");
    const label = "Quarterly maintenance agreements";
    expect(html({ back: { href: "/a", label } })).toContain(`title="${label}"`);
  });

  it("stacks title, description and meta in this order", () => {
    const out = html({ title: "Job 1042", description: "What to bring.", meta: snip("<span>Due Friday</span>") });
    expect(out).toMatch(/page-header-title".*<p data-slot="page-header-description"[^>]*>What to bring\.<\/p>.*page-header-meta"/s);
    expect(html({ title: "Job 1042" })).not.toContain("page-header-description");
  });

  it("keeps what is said about the page together, before the actions", () => {
    const out = html({
      title: "Open jobs",
      description: "What waits for a visit.",
      meta: snip("<span>12 open</span>"),
      actions: snip("<button>New job</button>"),
    });
    expect(out).toMatch(/page-header-text".*page-header-title".*page-header-description".*page-header-meta".*page-header-actions"/s);
    expect(html({ actions: snip("<button>New job</button>") })).not.toContain("page-header-text");
    expect(html({ description: "What waits for a visit." })).toContain("page-header-description");
  });

  it("keeps the leading part beside the group of title and trailing part", () => {
    const out = html({ title: "Job 1042", leading: snip("<i>L</i>"), trailing: snip("<b>T</b>") });
    expect(out).toMatch(/<i>L<\/i><\/div>\s*<div class="title-group[^"]*">\s*<h1[^>]*>Job 1042<\/h1>\s*<div data-slot="page-header-trailing"/);
  });

  it("prefers a breadcrumb trail over the back link", () => {
    const out = html({
      title: "Job 1042",
      back: { href: "/jobs", label: "Jobs" },
      breadcrumbs: [{ label: "Jobs", href: "/jobs" }, { label: "Job 1042" }],
    });
    expect(out).toContain('data-slot="breadcrumbs"');
    expect(out).not.toContain('data-slot="page-header-back"');
  });

  it("renders meta, actions and tabs in their parts, and marks the actions layout", () => {
    const out = html({
      title: "Open jobs",
      actionsLayout: "icon",
      meta: snip("<span>12 open</span>"),
      actions: snip("<button>New job</button>"),
      tabs: snip("<nav>tabs</nav>"),
    });
    expect(out).toContain('data-actions-layout="icon"');
    expect(out).toMatch(/data-slot="page-header-actions"[^>]*><button>New job<\/button>/);
    expect(out).toMatch(/data-slot="page-header-meta"[^>]*><span>12 open<\/span>/);
    expect(out).toMatch(/data-slot="page-header-tabs"[^>]*><nav>tabs<\/nav>/);
  });

  it("leaves 24 px under itself, 32 px on a page from 48rem, and takes a gap of the app's own", () => {
    const source = readFileSync(new URL("./PageHeader.svelte", import.meta.url), "utf8");
    expect(source).toMatch(/\.page-header \{[^}]*margin-block-end: var\(--au-page-header-gap, 1\.5rem\)/);
    expect(source).toMatch(
      /@container page-frame \(min-width: 48rem\) \{\s*\.page-header \{\s*margin-block-end: var\(--au-page-header-gap, 2rem\)/,
    );
  });

  it("names the props after the kit: headingLevel and actionsLayout, never level or actionsPlacement", () => {
    expectTypeOf<PageHeaderProps>().not.toHaveProperty("level");
    expectTypeOf<PageHeaderProps>().not.toHaveProperty("actionsPlacement");
    expectTypeOf<NonNullable<PageHeaderProps["actionsLayout"]>>().toEqualTypeOf<"row" | "icon">();
  });
});
