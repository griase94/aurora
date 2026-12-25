// @vitest-environment node
/** The server's HTML is complete: the label, its final width and working links before any script runs. */
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import Host from "./PeriodPicker.test.svelte";

const html = (props: Record<string, unknown>) => render(Host, { props }).body.replace(/<!--.*?-->/g, "");

describe("PeriodPicker on the server", () => {
  it("has the label and every label that sets the width", () => {
    const out = html({ value: "2026-05", locale: "de-DE" });
    expect(out).toContain('aria-label="Mai 2026"');
    expect(out).toMatch(/class="sizer[^"]*"[^>]*>September 2026</);
    expect(out).toContain('aria-label="Vorheriger Monat"');
  });

  it("shows the current period without a value", () => {
    expect(html({ unit: "quarter" })).toContain('aria-label="Q1 2026"');
  });

  it("has the addresses of the steps", () => {
    const out = html({ value: "2026-01", getHref: (p: string | null) => `/m/${p}` });
    expect(out).toContain('href="/m/2025-12"');
    expect(out).toContain('href="/m/2026-02"');
  });
});
