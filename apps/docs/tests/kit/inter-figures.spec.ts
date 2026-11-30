/**
 * Inter's figures in the browser: tabular digits line up, the hyphen keeps
 * its own width.
 *
 * Inter 4.1's tnum also swaps the hyphen for a figure-wide glyph, so every
 * tabular cell (td, th, time, [data-num]) and every `text-id` drew
 * "AUS - 2026 - 0104". scripts/subset-inter.py cuts the hyphen from tnum;
 * this measures the shipped face, after it loaded.
 */
import { expect, test } from "@playwright/test";

test("tnum makes digits equal width and leaves the hyphen alone", async ({
  page,
}) => {
  await page.goto(
    "/iframe.html?id=foundations-typography--docs&viewMode=docs",
    {
      waitUntil: "load",
    },
  );
  // Measure only once the docs page has rendered: a probe appended to <body>
  // before that could be detached by the docs mount and measured 0px wide
  // (a flake seen on CI and locally, about one run in five). The probes sit
  // on <html>, outside anything Storybook re-renders.
  await page.locator(".sbdocs-content").first().waitFor();
  const m = await page.evaluate(async () => {
    const make = (text: string, numeric: string) => {
      const el = document.createElement("span");
      el.textContent = text;
      el.style.cssText = `font: 400 40px "Inter Variable"; font-variant-numeric: ${numeric}; position: absolute; white-space: pre`;
      document.documentElement.append(el);
      return el;
    };
    await document.fonts.load('400 40px "Inter Variable"', "0123-");
    await document.fonts.ready;
    const w = (text: string, numeric: string) =>
      make(text, numeric).getBoundingClientRect().width;
    return {
      loaded: document.fonts.check('400 40px "Inter Variable"', "0"),
      one: [w("1", "tabular-nums"), w("0", "tabular-nums")],
      oneProportional: [w("1", "normal"), w("0", "normal")],
      hyphen: [w("-", "tabular-nums"), w("-", "normal")],
    };
  });
  expect(m.loaded).toBe(true);
  // tnum is live: 1 and 0 are equal width only with it.
  expect(m.one[0]).toBeCloseTo(m.one[1]!, 1);
  expect(m.oneProportional[0]).toBeLessThan(m.oneProportional[1]!);
  // ... and the hyphen is the same glyph either way.
  expect(m.hyphen[0]).toBeCloseTo(m.hyphen[1]!, 1);
});
