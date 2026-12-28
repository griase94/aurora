// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import { de } from "../../../locales/de/index.js";
import Host from "./Sparkline.test.svelte";

const MONTHS = [
  { name: "Jan", total: 1200 },
  { name: "Feb", total: 900 },
  { name: "Mar", total: 1500 },
  { name: "Apr", total: 1400 },
];
const html = (props: Record<string, unknown> = {}) =>
  render(Host, { props: { months: MONTHS, ...props } }).body.replace(
    /<!--.*?-->/g,
    "",
  );
const picture = (out: string) =>
  /<svg[^>]*aria-label="([^"]*)"/.exec(out)?.[1]?.replace(/\s/g, " ");

describe("Sparkline on the server", () => {
  it("is a picture with a sentence", () => {
    const out = html({ readout: false });
    expect(out).toMatch(/<svg[^>]*role="img"/);
    expect(picture(out)).toBe(
      "Balance. From 1,200 (Jan) to 1,400 (Apr). Lowest 900 (Feb), highest 1,500 (Mar).",
    );
  });

  it("speaks the locale and the pack of the context, and names what is missing", () => {
    const months = MONTHS.map((m, i) => (i === 2 ? { ...m, total: null } : m));
    expect(
      picture(html({ months, locale: "de-DE", pack: de, readout: false })),
    ).toBe(
      "Balance. Von 1.200 (Jan) bis 1.400 (Apr). Tiefster Wert 900 (Feb), höchster Wert 1.400 (Apr). 1 Wert fehlt.",
    );
  });

  it("gives the name to the slider where there is one, and only there", () => {
    const out = html();
    expect(out).toMatch(/role="slider"[^>]*aria-label="Balance"/);
    expect(picture(out)).toMatch(/^From 1,200/);
    expect(out.indexOf('role="slider"')).toBeLessThan(out.indexOf("<svg"));
    expect(out.match(/Balance/g)).toHaveLength(1);
  });

  it("has a sentence of its own for a series that never changed", () => {
    const months = MONTHS.map((m) => ({ ...m, total: 24 }));
    const format = (n: number) => `€${n}`;
    expect(picture(html({ months, format }))).toBe("Unchanged at €24.");
    expect(picture(html({ months, format, locale: "de-DE", pack: de }))).toBe(
      "Unverändert bei €24.",
    );
  });

  it("prints a true minus", () => {
    const months = MONTHS.map((m) => ({ ...m, total: m.total - 1000 }));
    const out = html({ months });
    expect(picture(out)).toContain("Lowest \u2212100 (Feb)");
    expect(out).toContain('data-slot="sparkline-zero"');
    expect(html()).not.toContain('data-slot="sparkline-zero"');
  });

  it("prints the last point at rest and can be walked, except when small", () => {
    const out = html();
    expect(out).toMatch(/data-slot="sparkline-readout"[^>]*aria-hidden="true"/);
    expect(out).toMatch(/role="slider"/);
    expect(out).toContain('aria-valuenow="4"');
    expect(out).toContain('aria-valuetext="Apr: 1,400"');
    expect(html({ size: "sm" })).not.toMatch(/slider|sparkline-readout/);
    expect(html({ size: "sm", readout: true })).toMatch(/role="slider"/);
    expect(html({ readout: false })).not.toMatch(/slider|sparkline-readout/);
  });

  it("joins two values with a line that ends in the one marked point", () => {
    const two = html({ months: MONTHS.slice(0, 2), area: true });
    expect(two).toMatch(/data-slot="sparkline-line"/);
    expect(two).toMatch(/data-slot="sparkline-area"/);
    expect(two.match(/data-slot="sparkline-point"/g)).toHaveLength(1);
  });

  it("prints one value in words and draws nothing, at every size", () => {
    for (const size of ["sm", "md"]) {
      const one = html({ months: MONTHS.slice(0, 1), size });
      expect(one).not.toMatch(/<svg|role="slider"|sparkline-plot/);
      expect(one).toMatch(/class="sr-only[^"]*">Balance\. One value: 1,200 \(Jan\)\.</);
      expect(one).toMatch(/data-slot="sparkline-readout"[^>]*aria-hidden="true"/);
    }
  });

  it("says so when there is nothing to draw", () => {
    const out = html({ months: [] });
    expect(out).not.toContain("<svg");
    expect(out).toMatch(/data-slot="sparkline-empty"[^>]*>.*Balance: .*No values yet/s);
  });

  it("draws the area only when asked", () => {
    expect(html()).not.toContain('data-slot="sparkline-area"');
    expect(html({ area: true })).toContain('data-slot="sparkline-area"');
  });
});
