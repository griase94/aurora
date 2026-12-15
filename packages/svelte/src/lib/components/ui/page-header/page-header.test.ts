// @vitest-environment node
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

  it("names the props after the kit: headingLevel and actionsLayout, never level or actionsPlacement", () => {
    expectTypeOf<PageHeaderProps>().not.toHaveProperty("level");
    expectTypeOf<PageHeaderProps>().not.toHaveProperty("actionsPlacement");
    expectTypeOf<NonNullable<PageHeaderProps["actionsLayout"]>>().toEqualTypeOf<"row" | "icon">();
  });
});
