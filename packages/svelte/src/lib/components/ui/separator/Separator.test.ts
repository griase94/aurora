// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createRawSnippet } from "svelte";
import { render as renderServer } from "svelte/server";
import Separator from "./Separator.svelte";

const html = (props: Record<string, unknown>) =>
  renderServer(Separator, { props }).body;

const label = createRawSnippet(() => ({ render: () => "<span>or</span>" }));

describe("Separator on the server", () => {
  it("is decorative by default: role none, hidden, the root slot", () => {
    const out = html({});
    expect(out).toContain('data-slot="separator"');
    expect(out).toContain('role="none"');
    expect(out).toContain('aria-hidden="true"');
    expect(out).toContain('data-orientation="horizontal"');
  });

  it("exposes role separator when it is not decorative", () => {
    const out = html({ decorative: false });
    expect(out).toContain('role="separator"');
    expect(out).not.toContain("aria-hidden");
  });

  it("states a vertical orientation only when it is exposed", () => {
    expect(html({ orientation: "vertical", decorative: false })).toContain(
      'aria-orientation="vertical"',
    );
    const decorative = html({ orientation: "vertical" });
    expect(decorative).toContain('data-orientation="vertical"');
    expect(decorative).not.toContain("aria-orientation");
  });

  it("insets from the knob, at the start or on both edges", () => {
    expect(html({ inset: "start" })).toContain(
      "ms-[var(--au-separator-inset,2.75rem)]",
    );
    expect(html({ inset: "both" })).toContain(
      "mx-[var(--au-separator-inset,1rem)]",
    );
    expect(html({})).not.toContain("--au-separator-inset");
  });

  it("draws a labelled line as two hidden lines around readable text", () => {
    const out = html({ children: label });
    expect(out.match(/data-slot="separator-line"/g)).toHaveLength(2);
    expect(out.match(/separator-line"[^>]*aria-hidden="true"/g)).toHaveLength(
      2,
    );
    expect(out).toContain('data-slot="separator-label"');
    expect(out).toContain("<span>or</span>");
    expect(out).not.toContain('role="none"');
  });

  it("prints a label as written: no capitals, no tracking", () => {
    const out = html({ children: label });
    expect(out).toMatch(
      /separator-label"[^>]*class="[^"]*text-meta font-medium/,
    );
    expect(out).not.toMatch(/uppercase|tracking-/);
  });

  it("names a labelled, exposed separator by its label", () => {
    const out = html({ children: label, decorative: false });
    expect(out).toContain('role="separator"');
    expect(out).toMatch(/aria-labelledby="([^"]+)"/);
    const id = /aria-labelledby="([^"]+)"/.exec(out)![1];
    expect(out).toContain(`id="${id}"`);
  });

  it("ignores a label on a vertical line", () => {
    expect(html({ children: label, orientation: "vertical" })).not.toContain(
      "separator-label",
    );
  });

  it("merges class and spreads rest on the root", () => {
    const out = html({ class: "extra", "data-testid": "s" });
    expect(out).toContain("extra");
    expect(out).toContain('data-testid="s"');
  });
});
