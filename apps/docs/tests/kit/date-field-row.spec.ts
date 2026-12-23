/**
 * DateField `size="row"` beside the other controls of a toolbar: the height is
 * the scope's, in both engines.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

test("a row is 40 px, and 32 px in a compact scope, in both engines", async ({
  page,
}) => {
  await page.goto(
    storyUrl("components-fields-datefield-engine--touch-targets"),
    {
      waitUntil: "load",
    },
  );
  const smart = page.locator('[data-slot="smart-shell"]:has(#sd-row-smart-in)');
  const mask = page.locator("#sd-row-mask-in");
  await smart.waitFor();
  for (const at of [smart, mask])
    expect((await at.boundingBox())!.height).toBe(40);
  await page
    .locator("body")
    .evaluate((el) => el.setAttribute("data-aurora-density", "compact"));
  for (const at of [smart, mask])
    expect((await at.boundingBox())!.height).toBe(32);
});
