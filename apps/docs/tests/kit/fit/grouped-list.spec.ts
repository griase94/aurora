/**
 * The robustness sweep for GroupedList, and what only a layout can show: nothing
 * of a row is read in or above a pinned head, no row moves when a head pins, a
 * jump is seen, focus stays clear, figures end on the amounts' line, and inside
 * a Card or a Sheet the list paints no surface.
 */
import { expect, test, type Page } from "@playwright/test";
import { openStory } from "../_helpers/open-story";
import { storyUrl } from "../_helpers/story-url";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const LIST = "components-data-display-groupedlist";
const HEADS = ["tint", "card"] as const;

const stories = [
  ...new Set([
    `${LIST}--long-words`,
    `${LIST}--states`,
    `${LIST}--playground`,
    ...pickFitStories([LIST]),
  ]),
];

// By design: the rows' hairline is clipped at the host's edge, and so is the
// band of light that crosses a skeleton.
const options = {
  allowClip: ['[data-slot="list-group-rows"]', '[data-slot="skeleton"]'],
};

for (const c of fitCases("grouped-list", stories, options)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}

/** The `Handover` story at rest, with one head look. */
async function openBox(page: Page, head: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${storyUrl(`${LIST}--handover`)}&args=at:0;head:${head}`);
  await expect(
    page.locator(`[data-slot="grouped-list"][data-head="${head}"]`),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  // The list reads its line a frame after it is there.
  await settled(page);
}

/** Two frames, and what an observer says after them. */
const settled = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => setTimeout(done, 0)),
        ),
      ),
  );

const scrollBox = async (page: Page, top: number) => {
  await page.locator("[data-scroller]").evaluate((box, y) => {
    box.scrollTop = y;
  }, top);
  await settled(page);
};

/** Each group's place in the box's content, its head's height, and the line. */
const measureBox = (page: Page) =>
  page.locator("[data-scroller]").evaluate((box) => {
    const from = box.getBoundingClientRect().top - box.scrollTop;
    const head = box.querySelector<HTMLElement>(
      '[data-slot="list-group-head"]',
    )!;
    return {
      over: parseFloat(getComputedStyle(head).top),
      head: head.offsetHeight,
      groups: [
        ...box.querySelectorAll<HTMLElement>('[data-slot="list-group"]'),
      ].map((g) => ({
        top: g.getBoundingClientRect().top - from,
        height: g.offsetHeight,
      })),
    };
  });

/** Blurred shadows round by a few levels from one paint to the next. */
const NOISE = 4;

/** The largest difference of a colour channel between two pictures. */
const furthest = (page: Page, a: Buffer, b: Buffer) =>
  page.evaluate(
    async (urls) => {
      const [one, two] = await Promise.all(
        urls.map(async (url) => {
          const picture = await createImageBitmap(
            await (await fetch(url)).blob(),
          );
          const canvas = new OffscreenCanvas(picture.width, picture.height);
          // Read in software: a GPU read-back is not the same twice.
          const paint = canvas.getContext("2d", { willReadFrequently: true })!;
          // On white, as on the page: the box's round corners are see-through.
          paint.fillStyle = "white";
          paint.fillRect(0, 0, picture.width, picture.height);
          paint.drawImage(picture, 0, 0);
          return paint.getImageData(0, 0, picture.width, picture.height).data;
        }),
      );
      return one!.reduce(
        (most, value, i) => Math.max(most, Math.abs(value - two![i]!)),
        0,
      );
    },
    [a, b].map((png) => `data:image/png;base64,${png.toString("base64")}`),
  );

for (const head of HEADS)
  test(`nothing of a row is read in or above a pinned head (${head})`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openBox(page, head);
    const at = await measureBox(page);
    const second = at.groups[1]!.top;
    const box = (await page.locator("[data-scroller]").boundingBox())!;
    // From the box's edge to the lower edge of a pinned head.
    const clip = {
      x: box.x,
      y: box.y,
      width: box.width,
      height: Math.floor(at.over + at.head),
    };
    const rows = (visibility: string) =>
      page
        .locator('[data-scroller] [data-slot="entity-row"]')
        .evaluateAll((els, v) => {
          for (const el of els as HTMLElement[]) el.style.visibility = v;
        }, visibility);
    // One handover: from before the second head meets the first until it pins.
    const start = Math.floor(second - at.over - at.head - 12);
    const end = Math.ceil(second + 12);
    for (let y = start; y <= end; y += 3) {
      await scrollBox(page, y);
      // No point of a pinned head belongs to a row.
      const hit = await page.locator("[data-scroller]").evaluate((scroller) => {
        const edge = scroller.getBoundingClientRect();
        const found: string[] = [];
        for (const h of scroller.querySelectorAll(
          '[data-slot="list-group-head"]',
        )) {
          const r = h.getBoundingClientRect();
          // From the box's edge: a tap on the strip above the head reaches no row either.
          const from =
            scroller.contains(h) && r.top - edge.top < 12 ? edge.top : r.top;
          for (let py = Math.max(from, edge.top) + 1; py < r.bottom; py += 4)
            for (let px = r.left + 2; px < r.right; px += 12) {
              const top = document.elementFromPoint(px, py);
              if (top?.closest('[data-slot="entity-row"]'))
                found.push(`${Math.round(px)},${Math.round(py - edge.top)}`);
            }
        }
        return found;
      });
      expect(hit, `scrollTop ${y}`).toEqual([]);
      const seen = await page.screenshot({ clip });
      await rows("hidden");
      const without = await page.screenshot({ clip });
      await rows("");
      expect(
        await furthest(page, seen, without),
        `a row shows at scrollTop ${y}`,
      ).toBeLessThanOrEqual(NOISE);
    }
  });

for (const width of [390, 1440])
  for (const head of HEADS)
    test(`a gradient ground goes on around a pinned head in the shell's default frame (${head}, ${width})`, async ({
      page,
    }) => {
      const ground =
        "linear-gradient(135deg, #ffd6ec, #d9d2ff 45%, #9fd3ff 100%)";
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(
        `${storyUrl(`${LIST}--on-a-page`)}&args=scrolled:!true;head:${head}`,
      );
      await page.addStyleTag({
        content: `[data-slot="app-shell-main"] { background: ${ground} fixed 0 0 / 100vw 100dvh !important; }
          [data-slot="app-shell-main"] > * { --au-grouped-list-ground: ${ground}; }`,
      });
      const pinned = page.locator('[data-slot="list-group-head"]').nth(1);
      await expect(pinned).toHaveAttribute("data-stuck", "");
      await page.waitForTimeout(300);
      const list = page.locator('[data-slot="grouped-list"]');
      const at = (await pinned.boundingBox())!;
      // The strip above the head, and the tip of each upper corner under it.
      const spots = [
        { x: at.x, y: at.y - 7, width: at.width, height: 6 },
        { x: at.x, y: at.y, width: 3, height: 3 },
        { x: at.x + at.width - 3, y: at.y, width: 3, height: 3 },
      ];
      for (const [i, clip] of spots.entries()) {
        const seen = await page.screenshot({ clip });
        await list.evaluate((el) => {
          (el as HTMLElement).style.visibility = "hidden";
        });
        const bare = await page.screenshot({ clip });
        await list.evaluate((el) => {
          (el as HTMLElement).style.visibility = "";
        });
        expect(
          await furthest(page, seen, bare),
          `spot ${i}`,
        ).toBeLessThanOrEqual(NOISE);
      }
    });

/** Marks the box the story's list scrolls in, as `Handover` marks its own. */
const markBox = (page: Page) =>
  page.locator('[data-slot="grouped-list"]').evaluate((list) => {
    let box = list.parentElement!;
    while (!/auto|scroll/.test(getComputedStyle(box).overflowY))
      box = box.parentElement!;
    box.setAttribute("data-scroller", "");
  });

for (const story of ["in-a-card", "in-a-sheet", "bare"])
  test(`${story}: without a surface nothing of a row is read in or above a pinned head`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const head of HEADS) {
      await page.goto(`${storyUrl(`${LIST}--${story}`)}&args=head:${head}`);
      await expect(
        page.locator(`[data-slot="grouped-list"][data-head="${head}"]`),
      ).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      // The story scrolls itself once, 150 ms after it is there.
      await page.waitForTimeout(300);
      await markBox(page);
      const at = await measureBox(page);
      const box = (await page.locator("[data-scroller]").boundingBox())!;
      for (const i of [0, 1])
        for (const part of [0.3, 0.37, 0.44]) {
          const group = at.groups[i]!;
          await scrollBox(page, Math.round(group.top + group.height * part));
          const pinned = await page
            .locator('[data-slot="list-group-head"]')
            .nth(i)
            .evaluate((h) => h.getBoundingClientRect().bottom);
          const clip = {
            x: box.x,
            y: box.y,
            width: box.width,
            height: Math.floor(pinned - box.y),
          };
          expect(clip.height, `${head} is pinned`).toBeGreaterThan(20);
          const seen = await page.screenshot({ clip });
          const rows = page.locator('[data-scroller] [data-slot="entity-row"]');
          await rows.evaluateAll((els) => {
            for (const el of els as HTMLElement[])
              el.style.visibility = "hidden";
          });
          const without = await page.screenshot({ clip });
          await rows.evaluateAll((els) => {
            for (const el of els as HTMLElement[]) el.style.visibility = "";
          });
          expect(
            await furthest(page, seen, without),
            `${head}, group ${i} at ${part}`,
          ).toBeLessThanOrEqual(NOISE);
        }
    }
  });

test("a head pins under what is above it, and knows when that changes", async ({
  page,
}) => {
  await openBox(page, "tint");
  const first = page.locator('[data-slot="list-group-head"]').first();
  const top = () => first.evaluate((h) => parseFloat(getComputedStyle(h).top));
  const gap = await top();
  // A bar outside the box is not above a list that scrolls in it.
  await page.evaluate(() =>
    document.body.style.setProperty("--list-head-h", "56px"),
  );
  await settled(page);
  expect(await top()).toBe(gap);
  // A bar in the box is, and the head is marked at the new line.
  await page
    .locator("[data-scroller]")
    .evaluate((box) =>
      (box as HTMLElement).style.setProperty("--list-head-h", "90px"),
    );
  await settled(page);
  expect(await top()).toBe(gap + 90);
  const second = page.locator('[data-slot="list-group-head"]').nth(1);
  const at = await measureBox(page);
  await scrollBox(page, at.groups[1]!.top - 90 - gap - 20);
  await expect(second).not.toHaveAttribute("data-stuck");
  await scrollBox(page, at.groups[1]!.top - 90 - gap + 20);
  await expect(second).toHaveAttribute("data-stuck", "");
});

test("without a ListHead a head pins under the shell's bar", async ({
  page,
}) => {
  await openStory(page, `${LIST}--playground`);
  await page.evaluate(() =>
    document.documentElement.style.setProperty(
      "--au-app-shell-inset-top",
      "56px",
    ),
  );
  await settled(page);
  expect(
    await page
      .locator('[data-slot="list-group-head"]')
      .first()
      .evaluate((h) => parseFloat(getComputedStyle(h).top)),
  ).toBe(64);
});

test("a head is as high pinned as at rest, and no row moves", async ({
  page,
}) => {
  for (const head of HEADS) {
    await openBox(page, head);
    const read = () =>
      page.locator("[data-scroller]").evaluate((box) => {
        const list = box
          .querySelector('[data-slot="grouped-list"]')!
          .getBoundingClientRect();
        return {
          heads: [
            ...box.querySelectorAll<HTMLElement>(
              '[data-slot="list-group-head"]',
            ),
          ].map((h) => h.offsetHeight),
          rows: [...box.querySelectorAll('[data-slot="entity-row"]')].map(
            (r) => r.getBoundingClientRect().top - list.top,
          ),
          height: list.height,
        };
      });
    const rest = await read();
    const at = await measureBox(page);
    await scrollBox(page, at.groups[1]!.top + at.groups[1]!.height / 2);
    await expect(
      page.locator('[data-slot="list-group-head"]').nth(1),
    ).toHaveAttribute("data-stuck", "");
    const pinned = await read();
    expect(pinned.heads, head).toEqual(rest.heads);
    expect(pinned.height, head).toBeCloseTo(rest.height, 1);
    pinned.rows.forEach((top, i) =>
      expect(top, `${head}, row ${i}`).toBeCloseTo(rest.rows[i]!, 1),
    );
  }
});

test("after a jump the head knows it is pinned", async ({ page }) => {
  await openBox(page, "tint");
  const at = await measureBox(page);
  const third = at.groups[2]!;
  const heads = page.locator('[data-slot="list-group-head"]');
  await expect(heads.nth(2)).not.toHaveAttribute("data-stuck");
  // In one step from below the view to past the edge.
  await scrollBox(page, third.top + third.height / 2);
  await expect(heads.nth(2)).toHaveAttribute("data-stuck", "");
  // And by a link into the page.
  await openBox(page, "tint");
  await page
    .locator('[data-slot="list-group"]')
    .nth(2)
    .locator('[data-slot="entity-row"]')
    .nth(5)
    .evaluate((row) => {
      row.id = "far-row";
      location.hash = "far-row";
    });
  await settled(page);
  await expect(heads.nth(2)).toHaveAttribute("data-stuck", "");
});

test("Shift+Tab never leaves the focused row under the head", async ({
  page,
}) => {
  for (const head of HEADS) {
    await openBox(page, head);
    const links = page.locator('[data-scroller] [data-slot="list-group"] a');
    await links.nth(14).focus();
    for (let step = 0; step < 14; step += 1) {
      await page.keyboard.press("Shift+Tab");
      await settled(page);
      const clear = await page.evaluate(() => {
        const link = document.activeElement!;
        const group = link.closest('[data-slot="list-group"]')!;
        const row = link.closest('[data-slot="entity-row"]')!;
        const head = group.querySelector<HTMLElement>(
          '[data-slot="list-group-head"]',
        )!;
        const box = document.querySelector("[data-scroller]")!;
        // At the very top the first head already stands at its line, a strip
        // under its own place, over the padding of the first row.
        const rest =
          box.scrollTop === 0 ? parseFloat(getComputedStyle(head).top) : 0;
        return (
          row.getBoundingClientRect().top -
          head.getBoundingClientRect().bottom +
          rest
        );
      });
      expect(clear, `${head}, step ${step}`).toBeGreaterThanOrEqual(-0.5);
    }
  }
});

for (const width of [390, 1440])
  test(`a figure ends where the amounts end at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openStory(page, `${LIST}--playground`);
    await settled(page);
    const ends = await page
      .locator('[data-slot="list-group"]')
      .evaluateAll((groups) =>
        groups.map((g) => ({
          figure: g
            .querySelector('[data-slot="list-group-figure"] bdi')!
            .getBoundingClientRect().right,
          amounts: [
            ...g.querySelectorAll(
              '[data-slot="entity-row"] span.text-lead.font-semibold',
            ),
          ].map((a) => a.getBoundingClientRect().right),
        })),
      );
    expect(ends.length).toBeGreaterThan(1);
    for (const group of ends) {
      expect(group.amounts.length).toBeGreaterThan(0);
      for (const right of group.amounts)
        expect(Math.abs(right - group.figure)).toBeLessThanOrEqual(0.5);
    }
  });

for (const story of ["in-a-card", "in-a-sheet"])
  test(`${story}: the list paints no surface of its own`, async ({ page }) => {
    for (const head of HEADS) {
      await page.goto(`${storyUrl(`${LIST}--${story}`)}&args=head:${head}`);
      const list = page.locator(
        `[data-slot="grouped-list"][data-head="${head}"]`,
      );
      await expect(list).toBeVisible();
      const painted = await list.evaluate((root) =>
        [
          root,
          ...root.querySelectorAll(
            '[data-slot="list-group"], [data-slot="list-group-rows"]',
          ),
        ].flatMap((el) => {
          const s = getComputedStyle(el);
          // A shadow of nothing is written with alpha 0.
          const shadow = s.boxShadow
            .split(/,(?![^(]*\))/)
            .filter(
              (p) => p !== "none" && !/rgba\([^)]*,\s*0\)|transparent/.test(p),
            );
          const ground = !/^(transparent|rgba\([^)]*,\s*0\))$/.test(
            s.backgroundColor,
          );
          return ground || shadow.length
            ? [
                `${el.getAttribute("data-slot")}: ${s.backgroundColor} ${s.boxShadow}`,
              ]
            : [];
        }),
      );
      expect(painted, head).toEqual([]);
    }
  });
