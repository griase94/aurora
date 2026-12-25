/**
 * The choice controls as a person reads them: a chip row that goes on says so,
 * wrapped chips keep one rhythm, and a switch that is off shows its thumb.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

async function open(page: Page, id: string, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(storyUrl(id));
  await page
    .locator("#storybook-root [data-slot], #storybook-root [role=radio]")
    .first()
    .waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => {}));
}

/** What the fade leaves to read at the row's edges, chip by chip (start edge first). */
const readable = (page: Page, at: number) =>
  page
    .locator('#storybook-root [role="radiogroup"]')
    .evaluate(async (row, share) => {
      const rtl = getComputedStyle(row).direction === "rtl";
      row.scrollLeft =
        (row.scrollWidth - row.clientWidth) * share * (rtl ? -1 : 1);
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
      );
      const box = row.getBoundingClientRect();
      const cs = getComputedStyle(row);
      const state = row.getAttribute("data-overflow");
      const hidden = (edge: "start" | "end") => {
        if (state !== edge && state !== "both") return 0;
        const own = cs.getPropertyValue(`--hide-${edge}`).trim();
        return own ? parseFloat(own) : 12;
      };
      // Positions along the reading direction, the row's start at 0.
      const along = (el: Element) => {
        const r = el.getBoundingClientRect();
        return rtl
          ? { from: box.right - r.right, to: box.right - r.left }
          : { from: r.left - box.left, to: r.right - box.left };
      };
      const [first, last] = [hidden("start"), box.width - hidden("end")];
      const shown = (r: { from: number; to: number }) =>
        Math.max(0, Math.min(r.to, last) - Math.max(r.from, first));
      return {
        state,
        chips: [...row.children].map((chip) => {
          const [label, count] = [...chip.querySelectorAll("span > span")];
          return {
            visible: along(chip).to > 0 && along(chip).from < box.width,
            cutAtEnd: along(chip).to > box.width,
            words: shown(along(label!)),
            count: count ? shown(along(count)) : 0,
            countWidth: count ? count.getBoundingClientRect().width : 0,
          };
        }),
      };
    }, at);

for (const width of [320, 390]) {
  for (const dir of ["ltr", "rtl"] as const) {
    test(`Components/Choice/FilterChips · a scrolling row says that it goes on at ${width}, ${dir}`, async ({
      page,
    }) => {
      await open(page, "components-choice-filterchips--overflow", width);
      await page
        .locator('#storybook-root [role="radiogroup"]')
        .evaluate((row, d) => void (row.parentElement!.dir = d), dir);
      for (const at of [0, 0.25, 0.5, 0.75, 1]) {
        const { state, chips } = await readable(page, at);
        expect(state, `at ${at}`).not.toBeNull();
        for (const [i, chip] of chips.entries()) {
          const where = `chip ${i} at ${at}`;
          // No count without words, and no half of one. Three pixels are the
          // edge of its badge, before any digit.
          if (chip.count > 3) {
            expect(chip.words, where).toBeGreaterThan(8);
            expect(chip.count, where).toBeGreaterThan(chip.countWidth - 1);
          }
          // Never a blank in the row: a chip that has room for a word shows it.
          if (chip.visible && !chip.cutAtEnd && chip.words === 0)
            expect(i, `${where} is blank`).toBe(
              chips.findIndex((c) => c.visible),
            );
        }
        // The blank at the start is a count and a syllable at most.
        const seen = chips.filter((c) => c.words > 0).length;
        expect(seen, `words at ${at}`).toBeGreaterThanOrEqual(2);
      }
    });
  }
}

for (const dir of ["ltr", "rtl"] as const) {
  test(`Components/Choice/FilterChips · a chip that ends inside the row keeps its words and the row its cue, ${dir}`, async ({
    page,
  }) => {
    await open(page, "components-choice-filterchips--overflow", 390);
    for (const place of [1, 4, 8, 16]) {
      const seen = await page
        .locator('#storybook-root [role="radiogroup"]')
        .evaluate(
          async (row, [d, at]) => {
            row.parentElement!.dir = d;
            const rtl = d === "rtl";
            const el = row as HTMLElement;
            // The row snaps to a chip's start: a finger still on it does not.
            el.style.scrollSnapType = "none";
            const gapAfter = (part: Element) => {
              const [r, box] = [
                part.getBoundingClientRect(),
                row.getBoundingClientRect(),
              ];
              return rtl ? r.left - box.left : box.right - r.right;
            };
            const max = row.scrollWidth - row.clientWidth;
            // Every chip with a neighbour behind it that the row can bring there.
            const out = [];
            for (const chip of [...row.children].slice(0, -1)) {
              row.scrollLeft = 0;
              const by = at - gapAfter(chip);
              if (by < 2 || by > max - 2) continue;
              row.scrollLeft = rtl ? -by : by;
              await new Promise((r) =>
                requestAnimationFrame(() => requestAnimationFrame(r)),
              );
              out.push({
                gap: gapAfter(chip),
                words: gapAfter(
                  [...chip.querySelectorAll("span > span")].at(-1)!,
                ),
                fade: parseFloat(el.style.getPropertyValue("--fade-end")),
                hide: parseFloat(el.style.getPropertyValue("--hide-end")),
              });
            }
            return out;
          },
          [dir, place] as const,
        );
      expect(seen.length, `at ${place}`).toBeGreaterThan(0);
      for (const { gap, words, fade, hide } of seen) {
        const where = `${place}px before the edge`;
        expect(Math.abs(gap - place), where).toBeLessThan(1);
        // The mask begins behind the count or, without one, the label.
        expect(fade, where).toBeLessThanOrEqual(words);
        if (place === 16) {
          // The chip is whole, and the edge of the next capsule stands there.
          expect(fade, where).toBeLessThan(gap);
          expect(hide, where).toBeLessThanOrEqual(1);
        } else {
          // Nothing of the next one shows: the end of this capsule is open.
          expect(hide, where).toBeGreaterThan(gap + 1);
        }
      }
    }
  });
}

test("Components/Choice/FilterChips · wrapped lines stand 10px apart, and an app may widen them", async ({
  page,
}) => {
  await open(page, "components-choice-filterchips--wrapped-lines", 390);
  const gaps = (name: string) =>
    page.evaluate((gap) => {
      const caps = [
        ...document.querySelectorAll(
          `[data-row-gap="${gap}"] [data-slot="filter-chip-toggle"] > span`,
        ),
      ].map((el) => el.getBoundingClientRect());
      const tops = [...new Set(caps.map((r) => Math.round(r.top)))];
      return tops
        .slice(1)
        .map((top, i) => top - tops[i]! - Math.round(caps[0]!.height));
    }, name);
  const shipped = await gaps("default");
  expect(shipped.length).toBeGreaterThan(0);
  for (const gap of shipped) expect(gap).toBe(10);
  for (const gap of await gaps("0.5rem")) expect(gap).toBe(18);
});

for (const scheme of ["light", "dark"] as const) {
  test(`Components/Choice/Switch · the thumb stands out while off, ${scheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await open(page, "components-choice-switch--states", 390);
    const ratios = await page.evaluate(() => {
      const ctx = document.createElement("canvas").getContext("2d", {
        willReadFrequently: true,
      })!;
      const lum = (color: string) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => {
          const c = v / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      return [
        ...document.querySelectorAll(
          '[data-slot="switch"][data-state="unchecked"]:not([data-disabled]) [data-slot="switch-track"]',
        ),
      ].map((track) => {
        const style = (el: Element) => getComputedStyle(el);
        const ratio = (a: string, b: string) => {
          const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
          return (x! + 0.05) / (y! + 0.05);
        };
        const thumb = track.querySelector('[data-slot="switch-thumb"]')!;
        const spinner = track.querySelector('[data-slot="switch-spinner"]');
        const ground = style(thumb).backgroundColor;
        return {
          thumb: ratio(ground, style(track).backgroundColor),
          spinner: spinner && ratio(style(spinner).color, ground),
        };
      });
    });
    expect(ratios.length).toBeGreaterThan(0);
    for (const { thumb, spinner } of ratios) {
      expect(thumb).toBeGreaterThanOrEqual(3);
      // A save in flight turns on the thumb: it has to be seen there too.
      if (spinner !== null) expect(spinner).toBeGreaterThanOrEqual(3);
    }
    expect(ratios.some((r) => r.spinner !== null)).toBe(true);
  });
}
