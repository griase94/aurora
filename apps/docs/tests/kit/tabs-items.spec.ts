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
