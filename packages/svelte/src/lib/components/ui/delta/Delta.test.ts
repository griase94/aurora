// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import { de } from "../../../locales/de/index.js";
import type { DeltaProps } from "./Delta.svelte";
import Host from "./Delta.test.svelte";

const html = (delta: DeltaProps, context: Record<string, unknown> = {}) =>
  render(Host, { props: { delta, ...context } }).body.replace(
    /<!--.*?-->/g,
    "",
  );
const clean = (s: string) =>
  s
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
/** What a screen reader gets, and what the eye gets. */
const spoken = (out: string) =>
  clean(/<span class="sr-only[^>]*>([\s\S]*?)<\/span>/.exec(out)?.[1] ?? "");
const seen = (out: string) =>
  clean(out.slice(out.indexOf('data-slot="delta-figure"')).replace(/^[^>]*>/, ""));
const root = (out: string) => /<span[^>]*data-slot="delta"[^>]*>/.exec(out)?.[0] ?? "";
const euro = (n: number) => `€${n}`;

describe("Delta", () => {
  it("shows a sign and says a sentence", () => {
    const out = html({ value: 112, previous: 100, period: "last year" });
    expect(seen(out)).toBe("+12% vs last year");
    expect(spoken(out)).toBe("12% more than last year");
    expect(root(out)).toContain('data-state="up"');
    expect(out).toMatch(/data-slot="delta-figure"[^>]*aria-hidden="true"/);
  });

  it("falls with a true minus, and says before without a period", () => {
    const out = html({ value: 80, previous: 100 });
    expect(seen(out)).toBe("\u221220%");
    expect(spoken(out)).toBe("20% less than before");
  });

  it("judges only when told which direction is better, in words too", () => {
    expect(root(html({ value: 2, previous: 1 }))).not.toContain("data-judgement");
    const bad = html({ value: 120, previous: 100, better: "down", period: "May" });
    expect(root(bad)).toContain('data-judgement="bad"');
    expect(seen(bad)).toBe("+20%, worse vs May");
    expect(spoken(bad)).toBe("20% more than May, which is worse");
    expect(seen(html({ value: 80, previous: 100, better: "down" }))).toBe(
      "\u221220%, better",
    );
  });

  it("gives the amount where there is no useful percentage", () => {
    expect(seen(html({ value: 50, previous: 0, format: euro }))).toBe("+€50");
    expect(seen(html({ value: -50, previous: -80, format: euro }))).toBe("+€30");
    expect(seen(html({ change: -7, format: euro }))).toBe("\u2212€7");
    expect(seen(html({ change: -7, format: euro, measure: "both" }))).toBe(
      "\u2212€7",
    );
  });

  it("gives both, the amount first", () => {
    const out = html({ value: 120, previous: 100, measure: "both", format: euro });
    expect(seen(out)).toBe("+€20 (+20%)");
    expect(spoken(out)).toBe("€20 (20%) more than before");
    expect(
      seen(html({ value: 120, previous: 100, measure: "both", format: euro, better: "up" })),
    ).toBe("+€20 (+20%), better");
  });

  it("names no figure for a change too small to name", () => {
    const out = html({ value: 1001, previous: 1000, better: "up", period: "last year" });
    expect(seen(out)).toBe("about the same as last year");
    expect(spoken(out)).toBe("about the same as last year");
    expect(root(out)).not.toContain("data-judgement");
  });

  it("tells the same from about the same", () => {
    const equal = html({ value: 7, previous: 7, period: "last year" });
    expect(seen(equal)).toBe("the same as last year");
    expect(spoken(equal)).toBe("the same as last year");
    expect(spoken(html({ value: 7, previous: 7 }))).toBe("the same as before");
    const german = { locale: "de-DE", pack: de };
    const period = "letztes Jahr";
    expect(seen(html({ value: 7, previous: 7, period }, german))).toBe(
      "genauso viel wie letztes Jahr",
    );
    expect(spoken(html({ value: 1001, previous: 1000, period }, german))).toBe(
      "etwa so viel wie letztes Jahr",
    );
  });

  it("leaves a rounded 0 % out beside a real amount", () => {
    const out = html({ value: 100_400, previous: 100_000, measure: "both", format: euro });
    expect(seen(out)).toBe("+€400");
    expect(spoken(out)).toBe("€400 more than before");
  });

  it("gives the amount when the figure crossed zero", () => {
    expect(seen(html({ value: -50, previous: 100, format: euro }))).toBe(
      "\u2212€150",
    );
  });

  it("renders nothing for a figure that is none", () => {
    expect(html({ value: NaN, previous: 100 }).trim()).toBe("");
    expect(html({ value: 100, previous: Infinity }).trim()).toBe("");
    expect(html({ change: NaN }).trim()).toBe("");
  });

  it("speaks the locale and the pack of the context", () => {
    const out = html(
      { value: 88, previous: 100, better: "up", period: "letztes Jahr" },
      { locale: "de-DE", pack: de },
    );
    expect(seen(out)).toBe("\u221212 %, schlechter gegen letztes Jahr");
    expect(spoken(out)).toBe(
      "12 % weniger als letztes Jahr, das ist schlechter",
    );
  });

  it("stands `against` beside the figure and keeps the period for the sentences", () => {
    const german = { locale: "de-DE", pack: de };
    const words = { period: "im Vorjahr", against: "zum Vorjahr" };
    const out = html({ value: 113, previous: 100, better: "up", ...words }, german);
    expect(seen(out)).toBe("+13 %, besser zum Vorjahr");
    expect(spoken(out)).toBe("13 % mehr als im Vorjahr, das ist besser");
    expect(seen(html({ value: 7, previous: 7, ...words }, german))).toBe(
      "genauso viel wie im Vorjahr",
    );
  });
});
