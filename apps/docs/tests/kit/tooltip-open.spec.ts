/**
 * A tooltip that is open from the start stands above its trigger, inside the
 * window. A unit test cannot see this: its DOM has no layout.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

for (const width of [320, 1440]) {
  test(`an open tooltip stands directly above its trigger at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(storyUrl("components-overlays-tooltip--states"), {
      waitUntil: "load",
    });
    const bubbles = page.locator('[data-slot="tooltip-content"]');
    await expect(bubbles).toHaveCount(2);
    for (const name of ["Copy link", "Save"]) {
      const bubble = bubbles.filter({ hasText: name });
      // The first "Copy link" in the story is the closed one.
      const trigger = page
        .locator("#storybook-root")
        .getByRole("button", { name })
        .last();
      await expect
        .poll(async () => {
          const b = (await bubble.boundingBox())!;
          const t = (await trigger.boundingBox())!;
          const gap = t.y - (b.y + b.height);
          return (
            b.y >= 0 &&
            b.x >= 0 &&
            b.x + b.width <= width &&
            gap >= 0 &&
            gap <= 12 &&
            b.x < t.x + t.width &&
            t.x < b.x + b.width
          );
        }, name)
        .toBe(true);
    }
  });
}
