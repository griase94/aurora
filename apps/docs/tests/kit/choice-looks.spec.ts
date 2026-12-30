/**
 * The choice controls as a person reads them: a chip row that goes on says so,
 * wrapped chips keep one rhythm, a switch that is off shows its thumb, radio cards
 * fill a very wide group, and an armed action lines up with a small Button.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

async function open(page: Page, id: string, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(storyUrl(id));
  await page
    .locator("#storybook-root :is([data-slot], [role=radio], button)")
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
        chips: [...row.firstElementChild!.children].map((chip) => {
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

for (const dir of ["ltr", "rtl"] as const)
  for (const look of ["counts", "labels", "one character"] as const) {
    test(`Components/Choice/FilterChips · the end of a scrolling row runs out softly and leaves whole words alone, ${look}, ${dir}`, async ({
      page,
    }) => {
      await open(page, "components-choice-filterchips--overflow", 390);
      const seen = await page
        .locator('#storybook-root [role="radiogroup"]')
        .evaluate(
          async (row, [d, look]) => {
            const rtl = d === "rtl";
            const el = row as HTMLElement;
            row.parentElement!.dir = d;
            // The row snaps to a chip's start: a finger still on it does not.
            el.style.scrollSnapType = "none";
            if (look !== "counts")
              for (const count of row.querySelectorAll<HTMLElement>(
                '[data-slot="chip-count"]',
              )) {
                count.parentElement!.style.paddingInlineEnd = "13px";
                count.remove();
              }
            if (look === "one character")
              for (const chip of [...row.firstElementChild!.children].slice(
                3,
                4,
              ))
                chip.querySelector("span > span")!.textContent = "3";
            const settled = () =>
              new Promise((r) =>
                requestAnimationFrame(() => requestAnimationFrame(r)),
              );
            await settled();
            /** How far a part's start and end lie inside the row's end. */
            const inside = (part: Element) => {
              const [r, box] = [
                part.getBoundingClientRect(),
                row.getBoundingClientRect(),
              ];
              return rtl
                ? { start: r.right - box.left, end: r.left - box.left }
                : { start: box.right - r.left, end: box.right - r.right };
            };
            const max = row.scrollWidth - row.clientWidth;
            const chips = [...row.firstElementChild!.children];
            const out = [];
            // From 8px of the next capsule hidden to 44px of it in the row.
            for (const [i, next] of chips.slice(1).entries())
              for (let shows = -8; shows <= 44; shows++) {
                row.scrollLeft = 0;
                const cap = next.firstElementChild!;
                const by = shows - inside(cap).start;
                if (by < 2 || by > max - 2) continue;
                row.scrollLeft = rtl ? -by : by;
                await settled();
                const whole = chips[i];
                if (inside(whole).end < 0 || inside(next).end > -0.5) continue;
                const px = (name: string, plain: number) => {
                  const own = el.style.getPropertyValue(name);
                  return own ? parseFloat(own) : plain;
                };
                out.push({
                  shows: inside(cap).start,
                  words: inside(
                    [...whole.querySelectorAll("span > span")].at(-1)!,
                  ).end,
                  capsule: inside(whole.firstElementChild!).end,
                  hide: px("--hide-end", 12),
                  fade: px("--fade-end", 40),
                });
              }
            return out;
          },
          [dir, look] as const,
        );
      expect(seen.length).toBeGreaterThan(30);
      expect(seen.some((s) => s.shows < 3.5)).toBe(true);
      expect(seen.some((s) => s.shows >= 4 && s.shows <= 8.5)).toBe(true);
      for (const { shows, words, capsule, hide, fade } of seen) {
        const where = `${shows}px of the next capsule`;
        // The last whole chip keeps its words, and its count with its ground.
        expect(fade, where).toBeLessThanOrEqual(words + 0.01);
        // Never bare, never a flat cut.
        expect(fade - hide, where).toBeGreaterThanOrEqual(3.5);
        if (shows >= 4.01) {
          // The next capsule's edge stands at full strength and runs out.
          expect(fade, where).toBeLessThanOrEqual(shows);
          expect(hide, where).toBeLessThanOrEqual(Math.max(0.5, shows - 11.5));
        } else if (shows < 3.99) {
          // Nothing of it to see: the whole chip's own end runs out.
          expect(fade, where).toBeGreaterThan(capsule + 3);
          expect(Math.abs(hide - Math.max(0, capsule - 1)), where).toBeLessThan(
            1,
          );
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

test("Components/Choice/RadioGroup · cards take three or four columns in a very wide group, unless a wide card stands before the end", async ({
  page,
}) => {
  await open(page, "components-choice-radiogroup--layouts", 3440);
  // Rows of cards for a group of `n`, the wide ones given by their place.
  const rows = (n: number, wide: number[]) =>
    page
      .locator('[data-slot="radio-group"][data-layout="cards"]')
      .first()
      .locator('[data-slot="radio-group-items"]')
      .evaluate(
        (items, [count, places]) => {
          const card = items.firstElementChild!.cloneNode(true) as HTMLElement;
          items.replaceChildren(
            ...Array.from({ length: count }, (_, i) => {
              const el = card.cloneNode(true) as HTMLElement;
              el.toggleAttribute("data-wide", places.includes(i + 1));
              return el;
            }),
          );
          const tops = [...items.children].map((el) =>
            Math.round(el.getBoundingClientRect().top),
          );
          return [...new Set(tops)].map(
            (t) => tops.filter((x) => x === t).length,
          );
        },
        [n, wide] as const,
      );
  const cases: [number, number[], number[]][] = [
    [2, [], [2]],
    [3, [], [3]],
    [4, [], [4]],
    [5, [], [3, 2]],
    [6, [], [3, 3]],
    [7, [], [4, 3]],
    [8, [], [4, 4]],
    [9, [], [3, 3, 3]],
    [3, [3], [2, 1]],
    [4, [4], [3, 1]],
    [7, [7], [3, 3, 1]],
    // A wide card elsewhere, or two of them: the columns of a narrower group.
    [3, [1], [1, 2]],
    [4, [1, 4], [1, 2, 1]],
  ];
  for (const [n, wide, expected] of cases)
    expect(await rows(n, wide), `${n} cards, wide: ${wide}`).toEqual(expected);
});

test("Components/Actions/InlineConfirm · as tall as a small Button, and an app may keep its own size", async ({
  page,
}) => {
  await open(page, "components-actions-inlineconfirm--playground", 1440);
  const size = (hooks: Record<string, string>) =>
    page
      .locator("#storybook-root button")
      .first()
      .evaluate((el, own) => {
        for (const [k, v] of Object.entries(own))
          document.documentElement.style.setProperty(k, v);
        const cs = getComputedStyle(el);
        return [el.getBoundingClientRect().height, cs.paddingInlineStart];
      }, hooks);
  expect(await size({})).toEqual([32, "12px"]);
  expect(
    await size({
      "--au-inline-confirm-h": "2.25rem",
      "--au-inline-confirm-pad": "0.625rem",
    }),
  ).toEqual([36, "10px"]);
});

test("Components/Actions/DrillLink · the chevron stands behind the last word of a label that wraps", async ({
  page,
}) => {
  await open(page, "components-actions-drilllink--long-words", 390);
  const gaps = await page
    .locator('#storybook-root [data-slot="drill-link-label"]')
    .evaluateAll((labels) =>
      labels.flatMap((label) => {
        const chevron = label
          .closest("a, button, span[data-slot='drill-link']")
          ?.querySelector('[data-slot="drill-link-chevron"]');
        const range = document.createRange();
        range.selectNodeContents(label);
        const lines = [...range.getClientRects()].filter((r) => r.width > 0);
        // A back link's chevron leads, on the first line.
        const leads =
          chevron &&
          chevron.compareDocumentPosition(label) &
            Node.DOCUMENT_POSITION_FOLLOWING;
        if (!chevron || leads || lines.length < 2) return [];
        const last = lines.at(-1)!;
        const box = chevron.getBoundingClientRect();
        return [
          {
            behind: box.left - last.right,
            off: Math.abs(
              (box.top + box.bottom) / 2 - (last.top + last.bottom) / 2,
            ),
          },
        ];
      }),
    );
  expect(gaps.length).toBeGreaterThan(0);
  for (const { behind, off } of gaps) {
    expect(behind).toBeGreaterThanOrEqual(0);
    expect(behind).toBeLessThanOrEqual(8);
    expect(off).toBeLessThanOrEqual(3);
  }
});

test("Components/Actions/DrillLink · a back link's chevron stands on the first line of a label that wraps, and a long word breaks with a hyphen", async ({
  page,
}) => {
  await open(page, "components-actions-drilllink--long-words", 390);
  const back = await page
    .locator('#storybook-root [data-slot="drill-link"][data-back]')
    .evaluate((link) => {
      const label = link.querySelector('[data-slot="drill-link-label"]')!;
      const chevron = link
        .querySelector('[data-slot="drill-link-chevron"]')!
        .getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(label);
      const lines = [...range.getClientRects()].filter((r) => r.width > 0);
      return {
        lines: lines.length,
        hyphens: getComputedStyle(label).hyphens,
        before: lines[0]!.left - chevron.right,
        off: Math.abs(
          (chevron.top + chevron.bottom) / 2 -
            (lines[0]!.top + lines[0]!.bottom) / 2,
        ),
      };
    });
  expect(back.lines).toBeGreaterThan(1);
  expect(back.hyphens).toBe("auto");
  expect(back.before).toBeGreaterThanOrEqual(0);
  expect(back.before).toBeLessThanOrEqual(8);
  expect(back.off).toBeLessThanOrEqual(1.5);
});
