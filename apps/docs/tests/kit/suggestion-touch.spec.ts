/**
 * A suggestion or a word to press under a field answers 44 px under a finger,
 * and none of it lies on the field above: a press on the frame's lower edge is
 * meant for the field. What stands below and can be pressed keeps its ground.
 */
import { expect, type Locator, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  contextOptions: { reducedMotion: "reduce" },
});

for (const [what, story, target] of [
  ["chips", "emailfield--moments", ".smart-chip"],
  ["a chip's ×", "emailfield--moments", ".smart-chip-x"],
  ["a word", "emailfield--moments", ".smart-linkbtn"],
  ["a date's days", "datefield-engine--weekday-enter", ".date-choices button"],
  ["the working", "moneyfield--rounded", '[data-slot="money-show"]'],
] as const)
  test(`${what} under a field: 44 px, none on the frame above`, async ({
    page,
  }) => {
    await page.goto(storyUrl(`components-fields-${story}`), {
      waitUntil: "load",
    });
    const targets = page.locator(target).filter({ visible: true });
    await targets.first().waitFor();
    const reach = () =>
      targets.evaluateAll((all) =>
        all.flatMap((el) => {
          el.scrollIntoView({ block: "center", inline: "center" });
          const box = el.getBoundingClientRect();
          const x = box.left + box.width / 2;
          const y = box.top + box.height / 2;
          const far = (way: 1 | -1) => {
            let d = 0;
            while (
              d < 60 &&
              el.contains(document.elementFromPoint(x, y + way * (d + 1)))
            )
              d++;
            return d;
          };
          const frame = [
            ...el
              .closest('[data-slot="field-group"]')!
              .querySelectorAll(".smart-shell"),
          ]
            .map((shell) => shell.getBoundingClientRect().bottom)
            .filter((bottom) => bottom <= box.top + 2)
            .sort((a, b) => b - a)[0]!;
          const up = far(-1);
          return up + far(1) + 1 >= 43 && y - up >= frame - 0.5
            ? []
            : [
                `${el.textContent!.trim()}: ${y - up - frame} px from the frame`,
              ];
        }),
      );
    await expect.poll(reach).toEqual([]);
  });

test("ready periods under a suggestion are pressed, not the suggestion", async ({
  page,
}) => {
  await page.goto(storyUrl("components-fields-daterangefield--presets"), {
    waitUntil: "load",
  });
  const field = page.locator('[data-slot="date-range-field"]').first();
  const from = field.locator("input:not([type=hidden])").first();
  await from.fill("yesterdya");
  await from.press("Tab");
  const chip = field.locator(".smart-chip").filter({ visible: true }).first();
  await chip.waitFor();
  const periods = field.locator(
    '[data-slot="date-range-field-presets"] button',
  );
  expect(await periods.count()).toBeGreaterThan(1);
  // How many of them something else covers in their middle.
  const own = (targets: Locator) => () =>
    targets.evaluateAll(
      (all) =>
        all.filter((el) => {
          el.scrollIntoView({ block: "center", inline: "center" });
          const box = el.getBoundingClientRect();
          return !el.contains(
            document.elementFromPoint(
              box.left + box.width / 2,
              box.top + box.height / 2,
            ),
          );
        }).length,
    );
  // The pill, without its clear border, stands nearer to its field than to them.
  const pill = await chip.evaluate(
    (el) =>
      el.getBoundingClientRect().bottom -
      parseFloat(getComputedStyle(el).borderBottomWidth),
  );
  const cap = await periods
    .locator("span")
    .first()
    .evaluate((el) => el.getBoundingClientRect().top);
  const above = await chip.evaluate(
    (el) =>
      el.getBoundingClientRect().top +
      parseFloat(getComputedStyle(el).borderTopWidth) -
      el
        .closest('[data-slot="field-group"]')!
        .querySelector(".smart-shell")!
        .getBoundingClientRect().bottom,
  );
  expect(cap - pill).toBeGreaterThan(above + 3);
  await expect.poll(own(chip)).toBe(0);
  await expect.poll(own(periods)).toBe(0);
});
