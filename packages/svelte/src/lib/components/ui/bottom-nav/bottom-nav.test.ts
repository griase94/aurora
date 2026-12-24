// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createRawSnippet } from "svelte";
import { render as renderServer } from "svelte/server";
import BottomNav from "./BottomNav.svelte";
import { NAV_WIDTHS } from "../../../nav/index.js";
import { ITEMS } from "./bottom-nav.test.fixtures.js";

const at = (path: string) => new URL(path, "https://app.example.test");
const bare = (body: string) => body.replace(/<!--.*?-->/g, "");
const action = createRawSnippet(() => ({ render: () => `<button type="button" aria-label="New">+</button>` }));
const html = (props: Record<string, unknown>) =>
  bare(renderServer(BottomNav, { props: { items: ITEMS, bottomItems: ["home", "jobs", "schedule", "invoices"], ...props } }).body);

/** The opening tag of the element whose attribute `attr` equals `value`. */
const tagWith = (out: string, attr: string, value: string) =>
  out.match(new RegExp(`<[a-z]+[^>]*${attr}="${value}"[^>]*>`))?.[0] ?? "";

describe("BottomNav on the server", () => {
  it("renders a nav of links named Main, and More as a dialog button", () => {
    const out = html({ url: at("/") });
    expect(out).toMatch(/^<nav[^>]*data-slot="bottom-nav"/);
    expect(out).toContain('aria-label="Main"');
    expect(out).not.toContain('role="tab');
    const more = tagWith(out, "data-cell", "more");
    expect(more).toMatch(/^<button/);
    expect(more).toContain('aria-haspopup="dialog"');
    expect(more).toContain('aria-expanded="false"');
    expect(html({ url: at("/"), moreOpen: true })).toMatch(/data-cell="more"[^>]*aria-expanded="true"/);
  });

  it("marks the current cell: page when exact, true when the page lies below the cell", () => {
    let out = html({ url: at("/schedule") });
    expect(out.match(/aria-current=/g)).toHaveLength(1);
    expect(tagWith(out, "href", "/schedule")).toContain('aria-current="page"');
    out = html({ url: at("/jobs/open") });
    expect(out.match(/aria-current=/g)).toHaveLength(1);
    expect(tagWith(out, "href", "/jobs")).toContain('aria-current="true"');
    expect(tagWith(out, "href", "/jobs")).toContain("data-current");
  });

  it("makes More current and names it by the page behind it and the waiting badges", () => {
    const out = html({ url: at("/reports") });
    expect(out).not.toContain("aria-current=");
    const more = tagWith(out, "data-cell", "more");
    expect(more).toContain("data-current");
    expect(more).toContain('aria-label="More, current: Reports, 2 new"');
    expect(out).toMatch(/data-cell="more".*?data-variant="dot" data-tone="info"/s);
    expect(tagWith(html({ url: at("/") }), "data-cell", "more")).toContain('aria-label="More, 2 new"');
  });

  it("shows the first letter of an item without an icon instead of dropping it", () => {
    const items = ITEMS.map((item) => (item.id === "jobs" ? { ...item, icon: undefined } : item));
    const out = html({ url: at("/"), items });
    expect(out).toMatch(/href="\/jobs".*?data-slot="bottom-nav-initial"[^>]*>J</s);
    expect(out.match(/bottom-nav-initial/g)).toHaveLength(1);
  });

  it("caps a badge at 99+ and speaks the exact count in the cell's name", () => {
    const out = html({ url: at("/") });
    expect(out).toMatch(/data-variant="count" data-tone="critical"[^>]*>99\+</);
    expect(out).toContain("140 new items");
    // Jobs rolls up its child's badge.
    expect(out).toMatch(/href="\/jobs".*?data-tone="warn"[^>]*>3</s);
  });

  it("puts the action in the middle of two equal halves", () => {
    const out = html({ url: at("/"), bottomItems: ["home", "jobs", "schedule", "invoices", "reports"], action });
    const cells = [...out.matchAll(/data-cell="([^"]+)"|data-slot="bottom-nav-action"/g)].map((m) => m[1] ?? "action");
    expect(cells).toEqual(["home", "jobs", "action", "schedule", "more"]);
    expect(out).toContain("grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr)");
    expect(out).toContain("data-has-action");
  });

  it("marks the current cell with a soft surface unless navMark says otherwise, and draws a line for bar alone", () => {
    expect(html({ url: at("/") })).toMatch(/<nav[^>]*data-nav-mark="tint"/);
    for (const navMark of ["ink", "bar"]) expect(html({ url: at("/"), navMark })).toMatch(new RegExp(`<nav[^>]*data-nav-mark="${navMark}"`));
    const source = readFileSync(new URL("./BottomNav.svelte", import.meta.url), "utf8");
    // The line of a server-rendered bar hangs on the mark; a tint never gets one.
    for (const [rule] of source.matchAll(/^.*:not\(\[data-indicator\]\).*$/gm)) expect(rule).toContain('[data-nav-mark="bar"]');
  });

  it("stamps the action's look, tint by default, and none without an action", () => {
    expect(html({ url: at("/"), action })).toMatch(/<nav[^>]*data-action-look="tint"/);
    for (const actionLook of ["raised", "seated"])
      expect(html({ url: at("/"), action, actionLook })).toMatch(new RegExp(`<nav[^>]*data-action-look="${actionLook}"`));
    expect(html({ url: at("/"), actionLook: "tint" })).not.toContain("data-action-look");
  });

  it("gives the action a form with its word, and draws raised as seated there", () => {
    expect(html({ url: at("/"), action })).toMatch(/<nav[^>]*data-action-content="icon"/);
    const items = ITEMS.filter((it) => it.id === "home" || it.id === "schedule");
    const two = { url: at("/"), items, bottomItems: ["home", "schedule"], action, actionContent: "label" };
    for (const actionLook of [undefined, "raised", "seated"]) {
      const out = html({ ...two, actionLook });
      expect(out).toMatch(/<nav[^>]*data-action-look="seated"/);
      expect(out).toMatch(/<nav[^>]*data-action-content="label"/);
    }
    expect(html({ ...two, actionLook: "tint" })).toMatch(/<nav[^>]*data-action-look="tint"/);
    // Beside more cells there is no room for the word: the icon alone, as without the prop.
    const full = html({ url: at("/"), action, actionContent: "label" });
    expect(full).toMatch(/<nav[^>]*data-action-look="tint" data-action-content="icon" data-action-word="hidden"/);
    expect(html({ url: at("/"), actionContent: "label" })).not.toContain("data-action-content");
  });

  it("two places beside an action stand on its two sides, without a More", () => {
    const items = ITEMS.filter((it) => it.id === "home" || it.id === "schedule");
    const out = html({ url: at("/"), items, bottomItems: ["home", "schedule"], action });
    const cells = [...out.matchAll(/data-cell="([^"]+)"|data-slot="bottom-nav-action"/g)].map((m) => m[1] ?? "action");
    expect(cells).toEqual(["home", "action", "schedule"]);
  });

  it("cells share the bar equally unless they are asked to fit their words", () => {
    expect(html({ url: at("/") })).toMatch(/<nav[^>]*data-cells="equal"/);
    expect(html({ url: at("/"), cells: "fit" })).toMatch(/<nav[^>]*data-cells="fit"/);
  });

  it("shows a short label and keeps the full one as the cell's name", () => {
    const items = ITEMS.map((it) => (it.id === "schedule" ? { ...it, label: "Work schedule", shortLabel: "Schedule" } : it));
    const out = html({ url: at("/"), items });
    expect(out).toMatch(/data-slot="bottom-nav-label"[^>]*aria-hidden="true"[^>]*>Schedule<\/span>\s*<span class="sr-only[^"]*">Work schedule<\/span>/);
    // Without one the label is said once, by itself.
    expect(out).toMatch(/data-slot="bottom-nav-label"(?![^>]*aria-hidden)[^>]*>Home<\/span>/);
  });

  it("shares the width equally without an action", () => {
    const out = html({ url: at("/"), bottomItems: ["home", "jobs", "schedule", "invoices", "reports"], items: ITEMS.slice(0, 5) });
    expect(out).not.toContain('data-cell="more"');
    expect(out).toContain("grid-template-columns: minmax(0, 1fr)");
  });

  it("hides every label together below the bar-labels width, by one container rule on the bar", () => {
    const out = html({ url: at("/") });
    expect(out).toMatch(/<nav[^>]*class="bottom-nav/);
    expect(out.match(/data-slot="bottom-nav-label"/g)).toHaveLength(5);
    const source = readFileSync(new URL("./BottomNav.svelte", import.meta.url), "utf8");
    expect(NAV_WIDTHS.barLabels).toBe("19rem");
    expect(source).toContain("container: bottom-nav / inline-size;");
    expect(source).toMatch(
      new RegExp(`@container bottom-nav \\(inline-size < ${NAV_WIDTHS.barLabels}\\) \\{\\s*\\[data-slot="bottom-nav-label"\\] \\{`),
    );
  });

  it("starts the More button's accessible name with its visible label, overrides included", () => {
    const more = tagWith(html({ url: at("/"), messages: { more: "Menu" } }), "data-cell", "more");
    expect(more).toMatch(/aria-label="Menu(,|")/);
    expect(more).not.toContain('aria-label="More');
    expect(tagWith(html({ url: at("/"), moreControls: "panel-1" }), "data-cell", "more")).toContain('aria-controls="panel-1"');
  });
});
