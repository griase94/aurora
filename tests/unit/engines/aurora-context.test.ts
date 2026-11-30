// AuroraContext: one place the kit reads the locale, the currency, the time
// zone, the week start and today from.
import { describe, expect, it } from "vitest";
import { AURORA_DEFAULTS, resolveAuroraContext } from "@aurora/svelte/context";
import { runtimeTimeZone, todayIn } from "@aurora/svelte/date";

describe("resolveAuroraContext", () => {
  it("defaults to English, no currency and the runtime's zone (the app names its own)", () => {
    const ctx = resolveAuroraContext();
    expect(ctx.locale).toBe("en");
    expect(ctx.currency).toBeUndefined();
    expect(ctx.timeZone).toBe(runtimeTimeZone());
    expect(ctx.weekStart).toBe(7);
    expect(ctx.today()).toBe(todayIn(runtimeTimeZone()));
    expect(AURORA_DEFAULTS.locale).toBe("en");
  });

  it("derives the week start from the locale unless one is named", () => {
    expect(resolveAuroraContext({ locale: "en-US" }).weekStart).toBe(7);
    expect(
      resolveAuroraContext({ locale: "en-US", weekStart: 1 }).weekStart,
    ).toBe(1);
  });

  it("inherits what a nested provider leaves out, and a new locale brings its own week", () => {
    const outer = resolveAuroraContext({
      locale: "en-US",
      currency: "USD",
      today: () => "2026-07-04",
    });
    const inner = resolveAuroraContext({ currency: "CAD" }, outer);
    expect(inner).toMatchObject({
      locale: "en-US",
      currency: "CAD",
      weekStart: 7,
    });
    expect(inner.today()).toBe("2026-07-04");
    const german = resolveAuroraContext({ locale: "de-DE" }, outer);
    expect(german.weekStart).toBe(1);
  });

  it("counts today in a new zone unless a clock is named", () => {
    const outer = resolveAuroraContext({ today: () => "2026-07-04" });
    const tokyo = resolveAuroraContext({ timeZone: "Asia/Tokyo" }, outer);
    expect(tokyo.today()).toBe(todayIn("Asia/Tokyo"));
    const frozen = resolveAuroraContext(
      { timeZone: "Asia/Tokyo", today: () => "2030-01-01" },
      outer,
    );
    expect(frozen.today()).toBe("2030-01-01");
  });

  it("is read-only from outside; update() is the one way to change it", () => {
    const ctx = resolveAuroraContext({ locale: "de-DE" });
    expect(() => {
      (ctx as { locale: string }).locale = "fr";
    }).toThrow(TypeError);
    ctx.update({ locale: "fr-FR" });
    expect(ctx.locale).toBe("fr-FR");
    expect(ctx.weekStart).toBe(1);
  });
});
