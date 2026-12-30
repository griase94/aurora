// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import Group from "./disclosure.test.svelte";
import Single from "./disclosure-single.test.svelte";

const html = (out: { body: string }) => out.body.replace(/<!--.*?-->/g, "");

describe("Disclosure on the server", () => {
  it("is a native details with its content, open or closed", () => {
    const closed = html(render(Single, { props: {} }));
    expect(closed).toContain('data-state="closed"');
    expect(closed).not.toMatch(/<details[^>]*\sopen/);
    expect(closed).toContain('aria-label="field"');
    expect(html(render(Single, { props: { open: true } }))).toMatch(
      /<details[^>]*\sopen/,
    );
  });

  it("leaves the chevron's turn to the native attribute", () => {
    // A utility would keep it turned when the row is closed before the script.
    const open = html(render(Single, { props: { open: true } }));
    expect(open).toContain('data-slot="chevron-slide"');
    expect(open).not.toContain("rotate-180");
  });

  it("leaves lazy content out", () => {
    expect(html(render(Single, { props: { lazy: true } }))).not.toContain(
      'aria-label="field"',
    );
  });

  it("a single group shares a native name, so one stays open without script", () => {
    const names = (props: Record<string, unknown>) =>
      [
        ...html(render(Group, { props })).matchAll(
          /<details[^>]*\sname="([^"]+)"/g,
        ),
      ].map((m) => m[1]);
    const single = names({ type: "single" });
    expect(single.length).toBeGreaterThan(1);
    expect(new Set(single).size).toBe(1);
    expect(names({})).toEqual([]);
    // One name per group, or the groups of a page would close each other.
    expect(new Set(names({ type: "single", two: true })).size).toBe(2);
  });

  it("a single group sends one open row: the first, as the native name keeps it", () => {
    const open = (props: Record<string, unknown>) =>
      [
        ...html(render(Group, { props })).matchAll(
          /data-state="open"[^>]*data-testid="(\w)"/g,
        ),
      ].map((m) => m[1]);
    expect(open({ type: "single", initial: ["b", "c"] })).toEqual(["b"]);
    expect(open({ type: "single", openKeys: ["c", "a"] })).toEqual(["c"]);
    expect(open({ initial: ["b", "c"] })).toEqual(["b", "c"]);
  });
});
