/**
 * A segmented tab keeps its width whichever tab is selected (app#705).
 *
 * The selected segment's label turns 600, and a
 * bolder face is about 3 % wider. In a strip whose labels fit, `flex-1`
 * hides that; in a strip that scrolls, every tab sits at its min-content
 * width, so the selected tab grew and its neighbours moved with each pick.
 * Tabs now wears SegmentedControl's label box (SEGMENT_LABEL): a hidden 600
 * twin reserves the bold width on every tab.
 *
 * The specimen is the Overflow story's segmented strip at 390, which
 * scrolls: each tab is picked in turn and every tab's width is compared with
 * the widths under the first pick.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

test.use({ viewport: { width: 390, height: 844 } });

test("a scrolling segmented strip keeps every tab's width across picks", async ({
  page,
}) => {
  await page.goto(storyUrl("components-choice-tabs--overflow"), {
    waitUntil: "load",
  });
  const strip = page
    .locator('[data-slot="tabs-list"][data-variant="segmented"]')
    .first();
  await strip.waitFor();
  await page.evaluate(() => document.fonts.ready);

  const scrolls = await strip.evaluate((el) => el.scrollWidth > el.clientWidth);
  expect(scrolls, "the Overflow story's segmented strip scrolls").toBe(true);

  const tabs = strip.getByRole("tab");
  const count = await tabs.count();
  expect(count).toBeGreaterThanOrEqual(3);

  const widths = () =>
    strip.evaluate((el) =>
      [...el.querySelectorAll<HTMLElement>('[role="tab"]')].map(
        (t) => Math.round(t.getBoundingClientRect().width * 100) / 100,
      ),
    );

  const byPick: number[][] = [];
  for (let i = 0; i < count; i++) {
    // dispatchEvent: an edge chevron may sit over a tab that scrolls in.
    await tabs.nth(i).dispatchEvent("click");
    await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true");
    byPick.push(await widths());
  }
  for (const [i, w] of byPick.entries())
    expect(w, `widths with tab ${i} selected`).toEqual(byPick[0]);
});
