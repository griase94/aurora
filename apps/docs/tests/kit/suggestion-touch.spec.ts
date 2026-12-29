/**
 * A suggestion or a word to press under a field answers 44 px under a finger,
 * and none of it lies on the field above: a press on the frame's lower edge is
 * meant for the field.
 */
import { expect, test } from "@playwright/test";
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
