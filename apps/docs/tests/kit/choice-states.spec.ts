/**
 * The states of checkbox, radio and switch that only the cascade decides: a
 * read-only control keeps its focus ring, an invalid one its red and a chosen
 * card its tint under the pointer, and the mark stands on the label's first
 * line.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

async function open(page: Page, story: string) {
  await page.goto(storyUrl(story), { waitUntil: "load" });
  await page.locator("#storybook-root > *").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

const style = (at: Locator, prop: string) =>
  at.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);

/** Focus as the keyboard does, so `:focus-visible` holds. */
async function focusByKey(page: Page, input: Locator) {
  await page.keyboard.press("Tab");
  await input.focus();
}

test("a read-only switch and a read-only, unanswered radio show the focus ring", async ({
  page,
}) => {
  await open(page, "components-choice-switch--states");
  const control = page.locator('[data-slot="switch"][data-readonly]').first();
  await focusByKey(page, control.locator('[data-slot="switch-input"]'));
  const track = control.locator('[data-slot="switch-track"]');
  expect(await style(track, "outline-style")).toBe("solid");
  expect(await style(track, "outline-width")).toBe("2px");

  await open(page, "components-choice-radiogroup--states");
  const group = page.getByRole("radiogroup", {
    name: "Read-only, unanswered",
  });
  await focusByKey(page, group.getByRole("radio").first());
  const mark = group.locator('[data-slot="radio-group-indicator"]').first();
  expect(await style(mark, "outline-style")).toBe("solid");
  expect(await style(mark, "border-top-style")).toBe("dashed");
});

test("under the pointer, invalid stays red and a chosen card stays chosen", async ({
  page,
}) => {
  await open(page, "components-choice-radiogroup--states");
  const still = async (item: Locator, read: Locator, props: string[]) => {
    const before = await Promise.all(props.map((p) => style(read, p)));
    await item.hover();
    // Longer than the colour transition: the end state is what counts.
    await page.waitForTimeout(400);
    expect(await Promise.all(props.map((p) => style(read, p)))).toEqual(before);
  };
  const invalid = page
    .getByRole("radiogroup", { name: "Invalid", exact: true })
    .locator('[data-slot="radio-group-item"]')
    .first();
  await still(invalid, invalid.locator('[data-slot="radio-group-indicator"]'), [
    "border-top-color",
  ]);
  const chosen = page
    .getByRole("radiogroup", { name: "Cards", exact: true })
    .locator('[data-slot="radio-group-item"][data-state="checked"]');
  await still(chosen, chosen, ["background-color", "box-shadow"]);

  await open(page, "components-choice-switch--states");
  const control = page.locator('[data-slot="switch"][data-invalid]').first();
  await still(control, control.locator('[data-slot="switch-track"]'), [
    "box-shadow",
  ]);
});

test("a checkbox stands on the first line of its label, however long", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "components-choice-checkbox--marks-in-a-form");
  const offsets = await page.evaluate(() =>
    [...document.querySelectorAll('[data-slot="checkbox-row"]')].map((row) => {
      const box = row
        .querySelector('[data-slot="checkbox-box"]')!
        .getBoundingClientRect();
      const label = row.querySelector('[data-slot="checkbox-row-label"]')!;
      const line = parseFloat(getComputedStyle(label).lineHeight);
      const top = label.getBoundingClientRect().top;
      return {
        off: Math.abs(box.top + box.height / 2 - (top + line / 2)),
        lines: Math.round(label.getBoundingClientRect().height / line),
      };
    }),
  );
  expect(offsets.some((o) => o.lines > 1)).toBe(true);
  for (const { off } of offsets) expect(off).toBeLessThanOrEqual(1);
});
