/**
 * At 390 and 320 no EntityRow name and no list title in the List page
 * pattern is cut, and no meta fact is a stub.
 *
 * The name WRAPS by default; a cut on a phone drops the part that tells two
 * rows apart. Every title box must hold its whole text (scrollWidth equals
 * clientWidth, no ellipsis), and the page itself must not scroll sideways.
 * The meta line drops whole facts, tail first: every fact still on the first
 * line is either whole or (a `truncate` fact) at least 4rem wide.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

for (const [story, width] of [
  ["compose", 390],
  ["states", 390],
  ["playground", 390],
  ["compose", 320],
  ["states", 320],
] as const) {
  test(`patterns-list-page--${story}: no title is truncated and no meta fact is a stub at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(storyUrl(`patterns-list-page--${story}`), {
      waitUntil: "load",
    });
    await page.locator('[data-slot="entity-row"]').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    const report = await page.evaluate(() => {
      const cut: string[] = [];
      for (const row of document.querySelectorAll('[data-slot="entity-row"]')) {
        const title = row.querySelector<HTMLElement>(
          '[data-slot="entity-row-title"] > span',
        );
        if (!title) continue;
        const cs = getComputedStyle(title);
        if (
          title.scrollWidth > title.clientWidth + 1 ||
          cs.textOverflow === "ellipsis"
        ) {
          cut.push(title.textContent?.trim() ?? "?");
        }
      }
      for (const h1 of document.querySelectorAll<HTMLElement>("h1")) {
        // A mode (search, selection) keeps the page's name as an `sr-only` h1
        // for assistive tech: a 1px box by design, not a cut title.
        if (h1.getBoundingClientRect().width <= 1) continue;
        if (
          h1.scrollWidth > h1.clientWidth + 1 ||
          getComputedStyle(h1).textOverflow === "ellipsis"
        )
          cut.push(`h1 ${h1.textContent?.trim()}`);
      }
      const stubs: string[] = [];
      const rem = Number.parseFloat(
        getComputedStyle(document.documentElement).fontSize,
      );
      for (const meta of document.querySelectorAll<HTMLElement>(
        '[data-slot="entity-row-meta"]',
      )) {
        const top = meta.getBoundingClientRect().top;
        for (const fact of meta.children as HTMLCollectionOf<HTMLElement>) {
          const r = fact.getBoundingClientRect();
          if (r.width === 0 || r.top - top > 8) continue; // stepped off the line
          const whole = fact.scrollWidth <= fact.clientWidth + 1;
          if (!whole && r.width < 4 * rem - 1)
            stubs.push(
              `${fact.textContent?.trim()} (${Math.round(r.width)}px)`,
            );
        }
      }
      const d = document.documentElement;
      return {
        rows: document.querySelectorAll('[data-slot="entity-row"]').length,
        cut,
        stubs,
        sideways: d.scrollWidth - d.clientWidth,
      };
    });
    expect(report.rows).toBeGreaterThan(0);
    expect(report.cut, `titles cut at ${width}`).toEqual([]);
    expect(report.stubs, `meta stubs at ${width}`).toEqual([]);
    expect(
      report.sideways,
      `page scrolls sideways at ${width}`,
    ).toBeLessThanOrEqual(0);
  });
}
