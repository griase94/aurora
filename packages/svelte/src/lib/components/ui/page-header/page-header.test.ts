// @vitest-environment node
import { describe, expect, expectTypeOf, it } from "vitest";
import { createRawSnippet } from "svelte";
import { render as renderServer } from "svelte/server";
import PageHeader from "./PageHeader.svelte";
import AppShell from "../app-shell/AppShell.svelte";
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
    expect(out).toMatch(/<a [^>]*data-slot="page-header-back"[^>]*href="\/jobs"/);
    expect(out).toContain(">Jobs</span>");
    out = html({ title: "Job 1042", back: { href: "/jobs", label: "" } });
    expect(out).toContain(">Back</span>");
    out = html({ title: "Job 1042", back: { href: "/jobs", label: "" }, messages: { back: "Return" } });
    expect(out).toContain(">Return</span>");
  });

  it("names the back link by where it leads, and keeps the label as its text", () => {
    const out = html({ title: "Job 1042", back: { href: "/jobs", label: "Jobs" } });
    expect(out).toMatch(/<a [^>]*aria-label="Back to Jobs"[^>]*data-slot="page-header-back"/);
    expect(out).not.toContain("title=");
    expect(html({ title: "Job 1042", back: { href: "/jobs", label: "" } })).not.toContain("aria-label");
    const label = "Quarterly maintenance agreements";
    expect(html({ back: { href: "/a", label } })).toContain(`title="${label}"`);
  });

  it("gives the back link the attributes of backProps, and keeps its own address and slot", () => {
    const back = { href: "/jobs", label: "Jobs" };
    const out = html({ title: "Job 1042", back, backProps: { "data-testid": "job-back", class: "mine", rel: "up" } as never });
    const link = /<a [^>]*>/.exec(out)![0];
    for (const part of ['data-testid="job-back"', 'rel="up"', 'href="/jobs"', 'data-slot="page-header-back"', 'aria-label="Back to Jobs"'])
      expect(link).toContain(part);
    expect(link).toMatch(/class="back mine/);
    expect(html({ title: "Job 1042", backProps: { rel: "up" } })).not.toContain("<a ");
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

  it("names where the leading part stands, only when there is one", () => {
    const leading = snip("<i>L</i>");
    expect(html({ title: "Job 1042", leading })).toContain('data-leading-align="center"');
    expect(html({ title: "Job 1042", leading, leadingAlign: "first-line" })).toContain('data-leading-align="first-line"');
    expect(html({ title: "Job 1042", leadingAlign: "first-line" })).not.toContain("data-leading-align");
  });

  it("puts the figure on the title line, after the group of title and trailing part", () => {
    const out = html({ title: "Invoice 2031", trailing: snip("<b>T</b>"), figure: snip("<i>12</i>") });
    expect(out).toMatch(/<b>T<\/b><\/div>\s*<\/div>\s*<div data-slot="page-header-figure"[^>]*><i>12<\/i>/);
    expect(html({ title: "Invoice 2031" })).not.toContain("page-header-figure");
    const alone = html({ figure: snip("<i>12</i>") });
    expect(alone).toContain("page-header-title-row");
    expect(alone).not.toContain("title-group");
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

  it("draws the title without a shell around it, wherever it is placed", () => {
    const props = { title: "Overview", description: "What waits today." };
    expect(html({ ...props, titlePlacement: "bar" })).toBe(html(props));
    expect(html({ ...props, titlePlacement: "page" })).toBe(html(props));
  });

  describe("titlePlacement in a shell", () => {
    const inShell = (props: PageHeaderProps, shell: Record<string, unknown> = {}) => {
      const children = ((out: never) => (PageHeader as unknown as (out: never, props: PageHeaderProps) => void)(out, props)) as never;
      const items = [{ id: "home", label: "Home", href: "/" }, { id: "jobs", label: "Jobs", href: "/jobs" }];
      return bare(renderServer(AppShell, { props: { items, url: new URL("https://app.example.test/"), children, ...shell } }).body);
    };
    /** The data-slot, or the class, of the box that is out of sight. */
    const away = (out: string) => {
      const tag = /<[a-z0-9]+[^>]*class="[^"]*\baway\b[^"]*"[^>]*>/.exec(out)?.[0];
      return tag && (/data-slot="([^"]*)"/.exec(tag)?.[1] ?? /class="([a-z-]+)/.exec(tag)![1]);
    };
    const bar = { title: "Overview", titlePlacement: "bar" } as const;

    it("leaves the whole of an otherwise empty header out of sight, on the server already", () => {
      const out = inShell(bar);
      expect(away(out)).toBe("page-header");
      expect(out.match(/<h1/g)).toHaveLength(1);
      expect(away(inShell({ title: "Overview" }))).toBeUndefined();
    });

    it("leaves out only the largest box that holds nothing but the heading", () => {
      const part = snip("<i>part</i>");
      expect(away(inShell({ ...bar, back: { href: "/", label: "Home" } }))).toBe("page-header-title-row");
      expect(away(inShell({ ...bar, tabs: part }))).toBe("page-header-title-row");
      expect(away(inShell({ ...bar, actions: part }))).toBe("page-header-text");
      expect(away(inShell({ ...bar, description: "What waits." }))).toBe("title-line");
      expect(away(inShell({ ...bar, meta: part }))).toBe("title-line");
      expect(away(inShell({ ...bar, leading: part }))).toBe("title-group");
      expect(away(inShell({ ...bar, figure: part }))).toBe("title-group");
      expect(away(inShell({ ...bar, trailing: part }))).toBe("page-header-title");
    });

    it("lifts no actions to the line of a title that is not drawn", () => {
      const actions = snip("<button>New job</button>");
      expect(inShell({ title: "Overview", actions })).toContain("on-line");
      expect(inShell({ ...bar, actions })).not.toContain("on-line");
      expect(inShell({ ...bar, actions, back: { href: "/", label: "Home" } })).not.toContain("on-line");
      expect(inShell({ ...bar, actions, description: "What waits." })).not.toContain("on-line");
    });

    it("draws the title of a pane, and where the bar takes none", () => {
      expect(away(inShell({ ...bar, headingLevel: 2 }))).toBeUndefined();
      expect(away(inShell(bar, { titleInBar: "never" }))).toBeUndefined();
      expect(away(inShell(bar, { navigation: "top" }))).toBeUndefined();
    });
  });

  it("lets the actions stand on the title's line, except beside a leading part or without a title", () => {
    const actions = snip("<button>New job</button>");
    const row = (props: PageHeaderProps) => /<div [^>]*page-header-title-row[^>]*>/.exec(html(props))![0];
    expect(row({ title: "Open jobs", actions })).toContain("on-line");
    expect(row({ title: "Open jobs" })).not.toContain("on-line");
    expect(row({ title: "Open jobs", actions, leading: snip("<i></i>") })).not.toContain("on-line");
    expect(row({ description: "What is due.", actions })).not.toContain("on-line");
  });

  it("names the props after the kit: headingLevel and actionsLayout, never level or actionsPlacement", () => {
    expectTypeOf<PageHeaderProps>().not.toHaveProperty("level");
    expectTypeOf<PageHeaderProps>().not.toHaveProperty("actionsPlacement");
    expectTypeOf<NonNullable<PageHeaderProps["actionsLayout"]>>().toEqualTypeOf<"row" | "icon">();
  });
});
