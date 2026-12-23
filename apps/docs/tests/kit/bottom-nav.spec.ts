/**
 * BottomNav layout and keyboard: the centre action sits exactly on the bar's
 * centre, Tab walks the cells in order with the action in the middle, More
 * toggles aria-expanded through onMore, and under 19rem every label is hidden
 * together.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const CENTRING = "components-page-frames-bottomnav--centring";
const PLAYGROUND = "components-page-frames-bottomnav--playground";
const MARKS = "components-page-frames-bottomnav--nav-marks";
const RTL = "components-page-frames-bottomnav--rtl";
const STATES = "components-page-frames-bottomnav--states";

for (const width of [320, 390]) {
  test(`the action's centre is the bar's centre at ${width} px`, async ({
    page,
  }) => {
    await page.goto(storyUrl(CENTRING), { waitUntil: "load" });
    const frame = page.locator(`[data-bar-frame="centring-${width}"]`);
    const nav = frame.locator('[data-slot="bottom-nav"]');
    const action = frame.locator('[data-slot="bottom-nav-action"]');
    await expect(action).toBeVisible();
    const bar = (await nav.boundingBox())!;
    const box = (await action.boundingBox())!;
    expect(bar.width).toBeCloseTo(width, 0);
    expect(
      Math.abs(box.x + box.width / 2 - (bar.x + bar.width / 2)),
    ).toBeLessThanOrEqual(0.5);
    // The four cells share what is left equally.
    const widths = await frame
      .locator('[data-slot="bottom-nav-cell"]')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
    expect(widths).toHaveLength(4);
    for (const w of widths) {
      expect(Math.abs(w - widths[0])).toBeLessThanOrEqual(0.5);
      expect(w).toBeGreaterThanOrEqual(48);
    }
  });
}

test("the raised action stands a third above the bar, centred, whole and at least 44 px", async ({
  page,
}) => {
  await page.goto(storyUrl(CENTRING), { waitUntil: "load" });
  const frame = page.locator('[data-bar-frame="centring-390"]');
  const nav = frame.locator('[data-slot="bottom-nav"]');
  const row = frame.locator('[data-slot="bottom-nav-row"]');
  const button = frame.locator('[data-slot="bottom-nav-action"] > button');
  await expect(button).toBeVisible();
  const bar = (await nav.boundingBox())!;
  const cells = (await row.boundingBox())!;
  const box = (await button.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(
    Math.abs(box.x + box.width / 2 - (bar.x + bar.width / 2)),
  ).toBeLessThanOrEqual(0.5);
  // Raised: its top edge a third of its size above the row's top edge.
  expect(cells.y - box.y).toBeCloseTo(box.height / 3, 0);
  // Not into the safe area: its bottom edge stays inside the row.
  expect(box.y + box.height).toBeLessThanOrEqual(cells.y + cells.height);
  // Not clipped: its top and bottom edges are the button's own pixels.
  const hits = await page.evaluate(
    ([x, top, bottom]) =>
      [top, bottom].map(
        (y) =>
          !!document
            .elementFromPoint(x!, y!)
            ?.closest('[data-slot="bottom-nav-action"]'),
      ),
    [box.x + box.width / 2, box.y + 2, box.y + box.height - 2],
  );
  expect(hits).toEqual([true, true]);
});

test("Tab walks the cells from the start, the action in the middle", async ({
  page,
}) => {
  await page.goto(storyUrl(PLAYGROUND), { waitUntil: "load" });
  const nav = page.locator('[data-slot="bottom-nav"]');
  await nav.locator("a[href]").first().focus();
  const seen: string[] = [];
  for (let i = 0; i < 5; i++) {
    seen.push(
      await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        return (
          el.getAttribute("data-cell") ??
          (el.closest('[data-slot="bottom-nav-action"]') ? "action" : "?")
        );
      }),
    );
    await page.keyboard.press("Tab");
  }
  expect(seen).toEqual(["dashboard", "jobs", "action", "schedule", "more"]);
});

test("More toggles aria-expanded through onMore", async ({ page }) => {
  await page.goto(storyUrl(PLAYGROUND), { waitUntil: "load" });
  const more = page.locator('[data-slot="bottom-nav"] [data-cell="more"]');
  await expect(more).toHaveAttribute("aria-haspopup", "dialog");
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "false");
});

test("under 19rem every label is hidden together; at 320 px all show", async ({
  page,
}) => {
  await page.goto(storyUrl(STATES), { waitUntil: "load" });
  const labels = (key: string) =>
    page.locator(`[data-bar-frame="${key}"] [data-slot="bottom-nav-label"]`);
  // The story renders after `load`; evaluateAll does not wait for it.
  await expect(labels("narrow").first()).toBeAttached();
  const sizes = async (key: string) =>
    labels(key).evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect().width),
    );
  const narrow = await sizes("narrow");
  expect(narrow.length).toBeGreaterThan(0);
  for (const w of narrow) expect(w).toBeLessThanOrEqual(1);
  const wide = await sizes("edges");
  expect(wide.length).toBeGreaterThan(0);
  for (const w of wide) expect(w).toBeGreaterThan(1);
});

test("the current cell keeps its box with every mark, and only bar draws a line", async ({
  page,
}) => {
  await page.goto(storyUrl(MARKS), { waitUntil: "load" });
  const boxes: number[][] = [];
  for (const mark of ["tint", "ink", "bar"]) {
    const nav = page.locator(
      `[data-bar-frame="mark-${mark}"] [data-slot="bottom-nav"]`,
    );
    await expect(nav).toHaveAttribute("data-nav-mark", mark);
    await expect(nav.locator('[data-slot="bottom-nav-indicator"]')).toHaveCount(
      mark === "bar" ? 1 : 0,
    );
    boxes.push(
      await nav
        .locator('[data-slot="bottom-nav-cell"]')
        .evaluateAll((cells) =>
          cells.map((cell) => cell.getBoundingClientRect().width),
        ),
    );
  }
  expect(boxes[1]).toEqual(boxes[0]);
  expect(boxes[2]).toEqual(boxes[0]);
});

test("under dir=rtl the indicator sits under the current cell", async ({
  page,
}) => {
  await page.goto(`${storyUrl(RTL)}&args=navMark:bar`, { waitUntil: "load" });
  const nav = page.locator('[data-bar-frame="rtl"] [data-slot="bottom-nav"]');
  const indicator = nav.locator('[data-slot="bottom-nav-indicator"]');
  await expect(indicator).toBeVisible();
  const current = (await nav
    .locator('[data-slot="bottom-nav-cell"][data-current]')
    .boundingBox())!;
  // The indicator slides in; wait until it rests under the cell.
  await expect
    .poll(async () => {
      const box = (await indicator.boundingBox())!;
      return Math.abs(box.x + box.width / 2 - (current.x + current.width / 2));
    })
    .toBeLessThanOrEqual(2);
});

// dir="rtl" on the bar itself (not on an ancestor) mirrors the indicator too.
test("with dir=rtl on the bar itself the indicator sits under the current cell", async ({
  page,
}) => {
  await page.goto(`${storyUrl(RTL)}&args=navMark:bar`, { waitUntil: "load" });
  const nav = page.locator('[data-bar-frame="rtl"] [data-slot="bottom-nav"]');
  const indicator = nav.locator('[data-slot="bottom-nav-indicator"]');
  await expect(indicator).toBeVisible();
  await nav.evaluate((el) => {
    el.setAttribute("dir", "rtl");
    el.closest('div[dir="rtl"]:not([data-slot])')?.removeAttribute("dir");
  });
  expect(
    await nav.evaluate((el) => el.parentElement!.closest('[dir="rtl"]')),
  ).toBeNull();
  const current = (await nav
    .locator('[data-slot="bottom-nav-cell"][data-current]')
    .boundingBox())!;
  await expect
    .poll(async () => {
      const box = (await indicator.boundingBox())!;
      return Math.abs(box.x + box.width / 2 - (current.x + current.width / 2));
    })
    .toBeLessThanOrEqual(2);
});
