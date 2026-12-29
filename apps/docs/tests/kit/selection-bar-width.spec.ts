/**
 * The SelectionBar arranges itself by its own width (34rem, 544px at the
 * default text size), its dock by the window's (40rem), its targets by the
 * pointer. Measured, because the unit tests have no layout.
 */
import { expect, test, type Page } from "@playwright/test";
import { beneath } from "./_helpers/pixels";
import { storyUrl } from "./_helpers/story-url";

const BAR = "components-actions-selectionbar";
const SELECT_ALL = `${BAR}--mixed-select-all`;
const LIVE = `${BAR}--live-select-then-commit`;
const LONG = `${BAR}--long-words`;
const LONG_COUNT = `${BAR}--long-count`;
const DOCK = `${BAR}--dock-open`;
const SHELL_DOCK = "components-page-frames-appshell--selection-dock";

const slot = (page: Page, name: string) =>
  page.locator(`[data-slot="${name}"]`).first();

/** Opens a story and gives the box the bar stands in a width of its own. */
async function inBox(page: Page, id: string, width: number, window = 1440) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: window, height: 800 });
  await page.goto(storyUrl(id), { waitUntil: "load" });
  await slot(page, "selection-bar").evaluate((bar, px) => {
    const box = bar.parentElement!;
    box.style.boxSizing = "content-box";
    box.style.maxWidth = "none";
    box.style.width = `${px}px`;
  }, width);
}

/** Where the parts stand, and the shape that makes. */
async function shape(page: Page) {
  await expect(slot(page, "selection-commit")).toBeVisible();
  return slot(page, "selection-bar").evaluate((bar) => {
    const box = (name: string) =>
      bar.querySelector(`[data-slot="${name}"]`)!.getBoundingClientRect();
    const middle = (r: DOMRect) => r.top + r.height / 2;
    const own = bar.getBoundingClientRect();
    const exit = box("selection-exit");
    const commit = box("selection-commit");
    return {
      bar: own.width,
      height: own.height,
      left: own.left,
      right: own.right,
      oneLine: Math.abs(middle(exit) - middle(commit)) <= 1,
      /** The room beside the commit, before it and after it. */
      before: Math.round(commit.left - own.left),
      after: Math.round(own.right - commit.right),
      commit: commit.width,
      commitHeight: commit.height,
      overflow: bar.scrollWidth - bar.clientWidth,
    };
  });
}

/** Puts other words in the count, in both places the bar holds them. */
const say = (page: Page, words: string) =>
  slot(page, "selection-count").evaluate((el, text) => {
    el.textContent = text;
    el.parentElement!.dataset.countLabel = text;
  }, words);

/** Whether the count ends in "…": its words need more than the one line it has. */
const cut = (page: Page) =>
  slot(page, "selection-count").evaluate(
    (el) =>
      el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight,
  );

/** How much of the count's box its first line leaves empty before the end. */
const blank = (page: Page) =>
  slot(page, "selection-count").evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0);
    const top = Math.min(...rects.map((r) => r.top));
    const line = rects.filter((r) => r.top - top < r.height / 2);
    return (
      el.getBoundingClientRect().right - Math.max(...line.map((r) => r.right))
    );
  });

/** The room of the "…" and of the letter that did not fit beside it. */
const ELLIPSIS = 28;

test("under 34rem the commit has its own full-width line, from there one line holds everything", async ({
  page,
}) => {
  await inBox(page, SELECT_ALL, 543);
  const stacked = await shape(page);
  expect(stacked.bar).toBe(543);
  expect(stacked.oneLine).toBe(false);
  expect([stacked.before, stacked.after]).toEqual([8, 8]);
  expect(stacked.commitHeight).toBe(44);

  await inBox(page, SELECT_ALL, 544);
  const line = await shape(page);
  expect(line.bar).toBe(544);
  expect(line.oneLine).toBe(true);
  expect(line.after).toBe(8);
  expect(line.commit).toBeLessThan(300);
  expect(line.commitHeight).toBe(44);
});

test("a narrow box in a wide window has the phone's form", async ({ page }) => {
  await inBox(page, SELECT_ALL, 400);
  const s = await shape(page);
  expect(s.oneLine).toBe(false);
  expect([s.before, s.after]).toEqual([8, 8]);
});

test("a wide box in a narrow window has one line", async ({ page }) => {
  await inBox(page, SELECT_ALL, 600, 700);
  expect((await shape(page)).oneLine).toBe(true);
});

test("on a very wide bar the commit follows the content", async ({ page }) => {
  await inBox(page, SELECT_ALL, 3300, 3440);
  const s = await shape(page);
  expect(s.oneLine).toBe(true);
  expect(s.before).toBeLessThan(400);
});

test("a flex row gives the bar the room that is left, a container does not collapse", async ({
  page,
}) => {
  await inBox(page, SELECT_ALL, 800);
  await slot(page, "selection-bar").evaluate((bar) => {
    bar.parentElement!.style.display = "flex";
    const next = document.createElement("span");
    next.style.cssText = "flex: 0 0 100px";
    bar.after(next);
  });
  expect((await shape(page)).bar).toBe(700);
});

test("right to left the line is mirrored", async ({ page }) => {
  await inBox(page, SELECT_ALL, 544);
  await page.evaluate(() => (document.documentElement.dir = "rtl"));
  const s = await shape(page);
  expect(s.oneLine).toBe(true);
  expect(s.before).toBe(8);
  const exit = (await slot(page, "selection-exit").boundingBox())!;
  expect(s.right - exit.x - exit.width).toBeCloseTo(8, 0);
});

test("text at 200 % brings the stacked form back", async ({ page }) => {
  await inBox(page, SELECT_ALL, 1000);
  expect((await shape(page)).oneLine).toBe(true);
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  const s = await shape(page);
  expect(s.oneLine).toBe(false);
  expect(s.before).toBe(s.after);
  expect(s.overflow).toBe(0);
});

for (const width of [400, 544, 720])
  test(`the first tap keeps the bar's height at ${width}`, async ({ page }) => {
    await inBox(page, LIVE, width);
    const count = () => slot(page, "selection-bar").getAttribute("data-count");
    const first = page.getByRole("checkbox", { name: /Drinks/ });
    await first.click();
    await expect.poll(count).toBe("0");
    const gate = await shape(page);
    expect(gate.oneLine).toBe(width >= 544);
    await first.click();
    await expect.poll(count).toBe("1");
    expect((await shape(page)).height).toBe(gate.height);
  });

for (const width of [320, 544, 720, 960])
  test(`a count as long as a sentence stays inside the bar at ${width}`, async ({
    page,
  }) => {
    await inBox(page, SELECT_ALL, width);
    await say(page, "12 von 1.482 Mitgliedsbeiträgen ausgewählt · 12.345,67 €");
    const s = await shape(page);
    expect(s.overflow).toBe(0);
    // At 544 the words do not all fit: there the button wraps, at its width.
    expect(s.oneLine).toBe(width >= 720);
  });

for (const [name, args] of [
  ["inline", ""],
  ["docked", "&args=docked:!true"],
] as const)
  for (const width of [600, 768, 900])
    test(`${name}, ${width} wide: a long count is whole where it fits, and gives way where it does not`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width: 1440, height: 800 });
      await page.goto(`${storyUrl(LONG_COUNT)}${args}`, {
        waitUntil: "load",
      });
      // An address whose arg is dropped would show the inline bar twice.
      await expect(slot(page, "selection-dock")).toHaveCount(args ? 1 : 0);
      await slot(page, "selection-bar").evaluate((bar, px) => {
        bar.style.inlineSize = `${px}px`;
      }, width);
      const whole = await shape(page);
      expect(whole.bar).toBe(width);
      expect(whole.oneLine).toBe(true);
      expect(await cut(page)).toBe(false);

      for (const words of [
        "12 of 1,482 members selected and ready ".repeat(6),
        `12 ${"Mitgliedsbeitragsrechnungen".repeat(8)}`,
      ]) {
        await say(page, words);
        const long = await shape(page);
        expect(long.oneLine).toBe(true);
        expect(long.height).toBe(whole.height);
        expect(long.overflow).toBe(0);
        expect(long.after).toBe(whole.after);
        expect(await cut(page)).toBe(true);
        // The words run up to the "…", also where one of them is a long compound.
        expect(await blank(page)).toBeLessThanOrEqual(ELLIPSIS);
        // It gives way to the commit only: no room is left empty between them.
        const free = await slot(page, "selection-bar").evaluate((bar) => {
          const box = (name: string) =>
            bar.querySelector(`[data-slot="${name}"]`)?.getBoundingClientRect();
          const all = bar
            .querySelector('[data-slot="selection-all"]')
            ?.closest("label")
            ?.getBoundingClientRect();
          return (
            box("selection-commit")!.left -
            (all ?? box("selection-status"))!.right
          );
        });
        expect(free).toBeGreaterThanOrEqual(11);
        expect(free).toBeLessThanOrEqual(13);
      }
    });

test("a compound that does not fit is cut inside, not left out", async ({
  page,
}) => {
  await inBox(page, SELECT_ALL, 600);
  await say(page, "12 Mitgliedsbeitragsrechnungen ausgewählt");
  expect((await shape(page)).oneLine).toBe(true);
  expect(await cut(page)).toBe(true);
  expect(await blank(page)).toBeLessThanOrEqual(ELLIPSIS);
});

test("the bar holds the count's words for its least width, and keeps them in step", async ({
  page,
}) => {
  const held = () =>
    slot(page, "selection-count").evaluate((el) => ({
      words: el.textContent!.trim(),
      label: el.parentElement!.dataset.countLabel,
    }));
  await inBox(page, LONG_COUNT, 600);
  const long = "12 of 1,482 members selected and ready";
  expect(await held()).toEqual({ words: long, label: long });

  await inBox(page, LIVE, 600);
  const first = page.getByRole("checkbox", { name: /Drinks/ });
  for (const n of ["0", "1"]) {
    await first.click();
    await expect(slot(page, "selection-bar")).toHaveAttribute("data-count", n);
    const words = `${n} selected`;
    await expect.poll(held).toEqual({ words, label: words });
  }
});

test.describe("the first tap with longer words, under a finger", () => {
  test.use({ hasTouch: true, isMobile: true });
  for (const width of [544, 560, 600])
    test(`keeps one line and its height at ${width}`, async ({ page }) => {
      await inBox(page, LIVE, width);
      const count = () =>
        slot(page, "selection-bar").getAttribute("data-count");
      await page
        .locator('[data-slot="selection-bar"] [data-slot="checkbox-label"]')
        .evaluate((el) => (el.textContent = "Alle offenen Auslagen"));
      const first = page.getByRole("checkbox", { name: /Drinks/ });
      await first.click();
      await expect.poll(count).toBe("0");
      const gate = await shape(page);
      await first.click();
      await expect.poll(count).toBe("1");
      const one = await shape(page);
      expect([gate.oneLine, one.oneLine]).toEqual([true, true]);
      expect(one.height).toBe(gate.height);
      expect([gate.overflow, one.overflow]).toEqual([0, 0]);
      // The count is never cut to make room.
      expect(await cut(page)).toBe(false);
    });

  // The size control of a list's pager, whose label is the full one from 34rem.
  for (const width of [544, 600, 639])
    test(`ListContinuation at ${width}: the range and the size share a line`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height: 800 });
      await page.goto(
        storyUrl(
          "components-data-display-list-query-listcontinuation--playground",
        ),
        { waitUntil: "load" },
      );
      const range = page.getByTestId("list-query-range");
      await expect(range).toBeVisible();
      const m = await slot(page, "list-continuation").evaluate((bar, px) => {
        bar.parentElement!.style.width = `${px}px`;
        const text = bar.querySelector('[data-testid="list-query-range"]')!;
        text.textContent = "1.451–1.482 von 1.482 Mitgliedsbeitragsrechnungen";
        const size = bar.querySelector('[data-slot="list-page-size"]')!;
        const own = bar.getBoundingClientRect();
        const [a, b] = [text, size].map((el) => el.getBoundingClientRect());
        return {
          bar: own.width,
          apart: Math.abs(a!.top + a!.height / 2 - b!.top - b!.height / 2),
          gap: b!.left - a!.right,
          end: own.right - b!.right,
          overflow: bar.scrollWidth - bar.clientWidth,
        };
      }, width);
      expect(m.bar).toBe(width);
      expect(m.apart).toBeLessThanOrEqual(1);
      expect(m.gap).toBeGreaterThanOrEqual(15);
      expect(m.end).toBeCloseTo(0, 0);
      expect(m.overflow).toBe(0);
    });
});

test("forced colours draw the bar's edge, inline and in the dock", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.setViewportSize({ width: 1024, height: 800 });
  for (const id of [SELECT_ALL, DOCK]) {
    await page.goto(storyUrl(id), { waitUntil: "load" });
    await expect(slot(page, "selection-bar")).toHaveCSS(
      "outline-style",
      "solid",
    );
    await expect(slot(page, "selection-bar")).toHaveCSS("outline-width", "1px");
  }
});

for (const width of [320, 390, 544])
  test(`long words beside select-all and extra stay in a bar of ${width}`, async ({
    page,
  }) => {
    await inBox(page, LONG, width);
    const s = await shape(page);
    expect(s.overflow).toBe(0);
    const out = await slot(page, "selection-bar").evaluate((bar) => {
      const own = bar.getBoundingClientRect();
      return [...bar.querySelectorAll("button, label, [data-slot]")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          // A part with no box of its own (a spinner at rest) stands nowhere.
          const out = r.left < own.left - 0.5 || r.right > own.right + 0.5;
          return r.width > 0 && out;
        })
        .map((el) => el.outerHTML.slice(0, 80));
    });
    expect(out).toEqual([]);
    // Wrapped at 544 the commit still has the width of its words, at the end.
    if (width === 544) {
      expect(s.after).toBe(8);
      expect(s.commit).toBeLessThan(300);
    } else {
      expect([s.before, s.after]).toEqual([8, 8]);
      // The page's own buttons fill their lines too.
      const own = (await slot(page, "selection-bar").boundingBox())!;
      const last = (await page
        .locator('[data-slot="selection-extra"] button')
        .last()
        .boundingBox())!;
      expect(own.x + own.width - last.x - last.width).toBeCloseTo(8, 0);
    }
  });

test("what is fixed inside `extra` is placed on the window, not on the bar", async ({
  page,
}) => {
  await inBox(page, LONG, 600);
  const at = await slot(page, "selection-extra").evaluate((extra) => {
    const el = document.createElement("i");
    el.style.cssText = "position: fixed; top: 300px; left: 200px";
    extra.append(el);
    const r = el.getBoundingClientRect();
    return [r.left, r.top];
  });
  expect(at).toEqual([200, 300]);
});

test.describe("targets follow the pointer", () => {
  const heights = async (page: Page) =>
    Promise.all(
      ["selection-exit", "selection-all"].map(async (name) => {
        const part = slot(page, name);
        const box =
          name === "selection-all"
            ? part.locator("xpath=ancestor-or-self::label[1]")
            : part;
        return (await box.boundingBox())!.height;
      }),
    );

  for (const window of [390, 1024])
    test(`a mouse has 32px at ${window}`, async ({ page }) => {
      await inBox(page, SELECT_ALL, 360, window);
      expect(await heights(page)).toEqual([32, 32]);
    });

  test.describe("under a finger", () => {
    test.use({ hasTouch: true, isMobile: true });
    for (const window of [390, 1024])
      test(`44px at ${window}`, async ({ page }) => {
        await inBox(page, SELECT_ALL, Math.min(window, 700) - 40, window);
        expect(await heights(page)).toEqual([44, 44]);
      });
  });
});

/** The settled dock, its card and the list's edges. */
async function docked(page: Page, id: string, width: number) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width, height: 1000 });
  await page.goto(storyUrl(id), { waitUntil: "load" });
  if (id === SHELL_DOCK)
    await expect(slot(page, "app-shell")).toHaveAttribute("data-measured", "");
  await expect
    .poll(() =>
      slot(page, "selection-dock").evaluate((el) =>
        Math.round(
          Math.abs(window.innerHeight - el.getBoundingClientRect().bottom),
        ),
      ),
    )
    .toBeLessThanOrEqual(12);
}
const edges = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right };
    });

for (const [name, id, list] of [
  ["without a frame", DOCK, '[data-slot="entity-list"]'],
  ["in an AppShell", SHELL_DOCK, "[data-stand-in] > .grid"],
] as const) {
  for (const width of [640, 744, 767])
    test(`${name}: the dock is a card on the list's edges at ${width}`, async ({
      page,
    }) => {
      await docked(page, id, width);
      const want = await edges(page, list);
      await expect
        .poll(async () => {
          const s = await shape(page);
          return Math.max(
            Math.abs(s.left - want.left),
            Math.abs(s.right - want.right),
          );
        })
        .toBeLessThanOrEqual(1);
      const s = await shape(page);
      expect(s.oneLine).toBe(s.bar >= 544);
      if (width === 744) expect(s.oneLine).toBe(true);
    });

  test(`${name}: a window of 639 has the flush foot`, async ({ page }) => {
    await docked(page, id, 639);
    const s = await shape(page);
    const dock = await edges(page, '[data-slot="selection-dock"]');
    expect([s.left, s.right]).toEqual([dock.left, dock.right]);
  });
}

for (const width of [639, 640, 767]) {
  test(`nothing is readable under or beside the dock at ${width}`, async ({
    page,
  }) => {
    await docked(page, DOCK, width);
    const strays = await slot(page, "selection-dock").evaluate((dock) => {
      const out: string[] = [];
      const top = Math.ceil(dock.getBoundingClientRect().top) + 1;
      for (let y = top; y < window.innerHeight; y += 4)
        for (let x = 1; x < document.documentElement.clientWidth; x += 12) {
          const hit = document.elementFromPoint(x, y);
          if (hit && !dock.contains(hit)) out.push(`${x},${y} ${hit.tagName}`);
        }
      return out;
    });
    expect(strays).toEqual([]);
  });

  test(`in an AppShell nothing shows round the dock at ${width}`, async ({
    page,
  }) => {
    await docked(page, SHELL_DOCK, width);
    const shows = await beneath(page);
    const top = Math.ceil(
      (await slot(page, "selection-dock").boundingBox())!.y,
    );
    expect((await shows(top - 80, top - 40)).flat).toBeGreaterThan(200);
    const { flat, arcs } = await shows(top);
    expect(flat).toBeLessThanOrEqual(1);
    expect(arcs).toBeLessThanOrEqual(64);
  });
}
