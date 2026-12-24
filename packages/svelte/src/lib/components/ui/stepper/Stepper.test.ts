// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render as renderServer } from "svelte/server";
import { de } from "../../../locales/de/index.js";
import Stepper from "./Stepper.svelte";
import Host from "./Stepper.test.svelte";

const bare = (body: string) => body.replace(/<!--.*?-->/g, "");
const STEPS = [
  { value: "check", label: "Check" },
  { value: "confirm", label: "Confirm", description: "By two people" },
  { value: "close", label: "Close" },
];
const html = (props: Record<string, unknown> = {}) =>
  bare(renderServer(Stepper as never, { props: { "aria-label": "Closing March", items: STEPS, value: "confirm", ...props } as never }).body);
const hosted = (props: Record<string, unknown>) => bare(renderServer(Host, { props: { rows: STEPS, value: "confirm", ...props } }).body);
const root = (out: string) => /^<ol[^>]*>/.exec(out)?.[0] ?? "";
const items = (out: string) => out.match(/<li\b[\s\S]*?<\/li>/g) ?? [];
const state = (li: string) => /data-state="(\w+)"/.exec(li)?.[1];

describe("Stepper on the server", () => {
  it("is a named ordered list with a state word per step", () => {
    const out = html();
    expect(root(out)).toContain('role="list"');
    expect(root(out)).toContain('aria-label="Closing March"');
    expect(root(out)).toContain('data-slot="stepper"');
    expect(root(out)).toContain('data-fit="3-9"');
    expect(items(out).map(state)).toEqual(["done", "current", "upcoming"]);
    expect(out).not.toMatch(/<button|<a /);
  });

  it("says every state in words; marks and lines are hidden", () => {
    const [done, current, upcoming] = items(html());
    expect(done).toContain(", done</span>");
    // aria-current says it; the word would say it twice.
    expect(current).not.toContain("sr-only");
    expect(items(html({ getStateLabel: () => "with the office" }))[1]).toContain(", with the office</span>");
    expect(upcoming).toContain(", still to come</span>");
    for (const part of html().match(/<span[^>]*data-slot="stepper-(?:mark|line)"[^>]*>/g) ?? [])
      expect(part).toContain('aria-hidden="true"');
  });

  it("marks one current step, and draws no line after the last", () => {
    const out = html();
    expect(out.match(/aria-current="step"/g)).toHaveLength(1);
    expect(items(out)[1]).toMatch(/^<li[^>]*aria-current="step"/);
    expect(out.match(/data-slot="stepper-line"/g)).toHaveLength(2);
    expect(html({ complete: true })).not.toContain("aria-current");
  });

  it("prints the word of a state that asks for something, or the caller's", () => {
    const blocked = { getState: (s: { value: string }) => (s.value === "confirm" ? "blocked" : undefined) };
    const own = items(html(blocked))[1]!;
    expect(own).toMatch(/data-slot="stepper-status"[^>]*>Blocked</);
    expect(own).toContain('aria-current="step"');
    expect(own).not.toContain("sr-only");
    const said = items(html({ ...blocked, getStateLabel: (s: { value: string }) => (s.value === "confirm" ? "2 receipts missing" : undefined) }));
    expect(said[1]).toMatch(/data-slot="stepper-status"[^>]*>2 receipts missing</);
    expect(said[0]).toContain(", done</span>");
  });

  it("speaks the locale of the context", () => {
    const out = hosted({ locale: "de-DE", pack: de, layout: "bar" });
    expect(out).toContain(", erledigt</span>");
    expect(out).toContain("Schritt 2 von 3");
  });

  it("opens what is behind and leaves what is ahead as text", () => {
    const [done, current, upcoming] = items(html({ interactive: true }));
    expect(done).toContain('<button type="button"');
    expect(current).toMatch(/<button[^>]*aria-current="step"/);
    expect(current).not.toMatch(/^<li[^>]*aria-current/);
    expect(upcoming).not.toContain("<button");
    expect(items(html({ interactive: true, reach: "all" }))[2]).toContain("<button");
  });

  it("links with getHref, and only when interactive", () => {
    const rows = STEPS.map((s) => ({ ...s, href: `/close/${s.value}` }));
    expect(items(hosted({ rows, interactive: true }))[0]).toContain('href="/close/check"');
    expect(hosted({ rows })).not.toContain("href=");
  });

  it("shows why a step is locked, and offers no button for it", () => {
    const rows = [{ value: "check", label: "Check", disabled: "Locked by the auditor" }, ...STEPS.slice(1)];
    const locked = items(hosted({ rows, interactive: true }))[0]!;
    expect(locked).toContain('data-disabled=""');
    expect(locked).toMatch(/data-slot="stepper-reason"[^>]*>Locked by the auditor</);
    expect(locked).not.toContain("<button");
    expect(hosted({ rows })).not.toContain("Locked by the auditor");
  });

  it("speaks for one step under a narrow bar, once and only for the eye", () => {
    const line = (out: string) => /<span[^>]*data-slot="stepper-summary"[^>]*>/g.exec(out)?.[0];
    const out = html({ layout: "bar" });
    expect(out.match(/data-slot="stepper-summary"/g)).toHaveLength(1);
    expect(line(out)).toContain('aria-hidden="true"');
    expect(items(out)[1]).toContain("Step 2 of 3");
    expect(items(html({ layout: "bar", value: null }))[0]).toContain("3 steps");
    expect(items(html({ layout: "bar", complete: true }))[2]).toContain("All steps done");
    expect(out).not.toContain('data-slot="stepper-line"');
  });

  it("names every step for a pointer, shows one, and lists what asks for something", () => {
    const shown = (out: string) => /data-shown=""[^>]*>[\s\S]*?stepper-label[^>]*>([^<]*)/.exec(out)?.[1];
    const out = html({
      layout: "bar",
      getState: (s: { value: string }) => ({ check: "skipped", close: "failed" })[s.value],
    });
    expect(out.match(/data-slot="stepper-headline"/g)).toHaveLength(3);
    expect(out.match(/data-shown=/g)).toHaveLength(1);
    expect(shown(out)).toBe("Confirm");
    const asks = out.match(/<span[^>]*data-slot="stepper-ask"[\s\S]*?stepper-status[^>]*>[^<]*/g) ?? [];
    expect(asks).toHaveLength(2);
    expect(asks[0]).toMatch(/Check[\s\S]*Skipped$/);
    expect(asks[1]).toMatch(/Close[\s\S]*Failed$/);
  });

  it("gives a rail's step its body, and a bar's none", () => {
    expect(hosted({ body: true })).toContain("body of Confirm");
    expect(hosted({ body: true, layout: "bar" })).not.toContain("body of Confirm");
  });

  it("keeps the marks in place while it loads, and says so once", () => {
    const out = html({ loading: true });
    expect(root(out)).toContain('aria-busy="true"');
    expect(items(out)).toHaveLength(3);
    expect(out).not.toContain("data-state");
    expect(out.match(/Loading…/g)).toHaveLength(1);
    expect(items(html({ loading: true, items: [] }))).toHaveLength(3);
  });

  it("merges a step's own attributes", () => {
    const out = html({ itemProps: (s: { value: string }) => ({ "data-testid": `step-${s.value}`, class: "mt-1" }) });
    expect(items(out)[0]).toMatch(/^<li[^>]*data-testid="step-check"/);
    expect(items(out)[0]).toMatch(/class="stepper-item mt-1/);
  });
});
