/**
 * A Storybook link with `&args=` reaches a select or radio arg (app#549).
 *
 * Storybook maps a URL arg through the arg's type before it checks the arg's
 * options, and Svelte docgen types a literal union as a type it cannot map,
 * so `args=engine:smart` opened the mask engine and `args=type:email` a text
 * input, with no error. `apps/docs/.storybook/preview.ts` (optionsAreEnums) types an
 * arg with primitive options as an enum. A boolean and a text arg are checked
 * too, so the fix cannot trade one kind for another.
 *
 * Runs in the desktop `chromium` project.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

async function open(page: Page, id: string, args: string): Promise<void> {
  await page.goto(`${storyUrl(id)}&args=${args}`, {
    waitUntil: "load",
  });
  await page.waitForSelector("#storybook-root > *");
}

test("a select arg from the URL reaches the story (Input type)", async ({
  page,
}) => {
  await open(page, "components-fields-input--playground", "type:email");
  await expect(page.locator("#storybook-root input").first()).toHaveAttribute(
    "type",
    "email",
  );
});

test("an inline-radio arg from the URL reaches the story (DateField engine)", async ({
  page,
}) => {
  await open(page, "components-fields-datefield--playground", "engine:smart");
  await expect(
    page.locator('#storybook-root [data-slot="smart-shell"]'),
  ).toHaveCount(1);
});

test("a value outside the options is still refused", async ({ page }) => {
  await open(page, "components-fields-input--playground", "type:date");
  // `date` is left out of the options on purpose (a native date field is
  // banned repo-wide), so the story keeps its default.
  await expect(page.locator("#storybook-root input").first()).toHaveAttribute(
    "type",
    "text",
  );
});

test("boolean and text args still arrive", async ({ page }) => {
  await open(
    page,
    "components-fields-input--playground",
    "disabled:!true;placeholder:Zebra",
  );
  const input = page.locator("#storybook-root input").first();
  await expect(input).toBeDisabled();
  await expect(input).toHaveAttribute("placeholder", "Zebra");
});
