/**
 * Tabs where only a browser can tell: which key a native button answers, and
 * where the next Tab press lands.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const open = (id: string) => storyUrl(`components-choice-tabs--${id}`);

test("manual activation: arrows move focus, Enter and Space activate, Tab reaches the panel", async ({
  page,
}) => {
  // The story's own play presses the same keys, so this starts from its end.
  await page.goto(open("manual-activation"), { waitUntil: "load" });
  const tab = (name: string) => page.getByRole("tab", { name });
  await expect(tab("Materials")).toHaveAttribute("aria-selected", "true");

  await tab("Materials").focus();
  await page.keyboard.press("Home");
  await expect(tab("Details")).toBeFocused();
  await expect(tab("Materials")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(tab("Details")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await expect(tab("Photos")).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("Tab");
  await expect(page.getByRole("tabpanel", { name: "Photos" })).toBeFocused();
});

test("a tab that is off for a reason takes focus and never activates", async ({
  page,
}) => {
  await page.goto(open("disabled-with-reason"), { waitUntil: "load" });
  // The story's own play ends with focus on the first strip's tab.
  await expect(
    page.getByRole("tab", { name: "Invoice" }).first(),
  ).toBeFocused();
  for (const strip of await page.getByRole("tablist").all()) {
    const off = strip.getByRole("tab", { name: "Invoice" });
    await expect(off).toHaveAccessibleDescription("Finish the job first");
    await off.focus();
    await expect(off).toBeFocused();
    await page.keyboard.press("Space");
    // A click by hand: Playwright waits for an enabled element otherwise.
    await off.dispatchEvent("click");
    await expect(off).toHaveAttribute("aria-selected", "false");
  }
});

test("the reason stands under its tab, inside the strip, and the pointer can move onto it", async ({
  page,
}) => {
  await page.goto(open("disabled-with-reason"), { waitUntil: "load" });
  await expect(
    page.getByRole("tab", { name: "Invoice" }).first(),
  ).toBeFocused();
  // The focused tab keeps its reason: here the pointer alone decides.
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  for (const frame of await page.locator('[data-slot="tabs"]').all()) {
    const off = frame.getByRole("tab", { name: "Invoice" });
    const reason = frame.locator('[data-slot="tab-reason"]');
    await off.hover({ force: true });
    await expect(reason).toBeVisible();
    const [tab, bubble, strip] = await Promise.all([
      off.boundingBox(),
      reason.boundingBox(),
      frame.boundingBox(),
    ]);
    expect(bubble!.y).toBeGreaterThanOrEqual(tab!.y + tab!.height - 1);
    expect(bubble!.x).toBeLessThan(tab!.x + tab!.width);
    expect(bubble!.x + bubble!.width).toBeGreaterThan(tab!.x);
    expect(bubble!.x + bubble!.width).toBeLessThanOrEqual(
      strip!.x + strip!.width + 1,
    );
    // Slowly, over the gap between the two.
    await page.mouse.move(
      bubble!.x + bubble!.width / 2,
      bubble!.y + bubble!.height / 2,
      { steps: 12 },
    );
    await expect(reason).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(reason).toBeHidden();
    // Esc closes it without a move of the pointer, wherever focus is.
    await off.hover({ force: true });
    await expect(reason).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(reason).toBeHidden();
  }
});
