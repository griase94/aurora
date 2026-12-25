/**
 * A busy Button keeps its width. With no icon to take over from, the mark takes
 * its room from the padding on both sides; what stands beside the button must
 * not move, and the mark and the words stay inside.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const PLAYGROUND = "components-actions-button--playground";

async function measure(page: Page, args: string, css?: string) {
  await page.goto(`${storyUrl(PLAYGROUND)}&args=${args}`, {
    waitUntil: "load",
  });
  const button = page.locator('[data-slot="button"]').first();
  await button.waitFor();
  if (css) await page.addStyleTag({ content: css });
  await page.evaluate(() => document.fonts.ready);
  return button.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const words = document.createRange();
    const host = el.querySelector('[data-slot="button-label"]') ?? el;
    for (const n of host.childNodes)
      if (n.nodeType === Node.TEXT_NODE && n.textContent!.trim())
        words.selectNodeContents(n);
    const text = words.getBoundingClientRect();
    const mark = el
      .querySelector('[data-slot="button-spinner"] > svg')
      ?.getBoundingClientRect();
    return {
      width: box.width,
      height: box.height,
      before: (mark ?? text).left - box.left,
      after: box.right - text.right,
      apart: mark ? text.left - mark.right : undefined,
    };
  });
}

test("md with a table row's padding: the mark keeps clear of the edge", async ({
  page,
}) => {
  const row = ":root { --au-button-pad-inline: 0.75rem }";
  const rest = await measure(page, "size:md;pending:!false", row);
  const busy = await measure(page, "size:md;pending:!true", row);
  expect(busy.width).toBeCloseTo(rest.width, 1);
  expect(busy.before, "as far in as the small button's").toBeGreaterThan(4);
  expect(busy.after).toBeCloseTo(busy.before, 0);
  expect(busy.apart).toBeGreaterThan(3);
});

for (const size of ["sm", "md", "lg", "xl"])
  for (const [more, said] of [
    ["", ""],
    [";done:!false;doneLabel:Gebucht", ", with a done label"],
    [
      ";done:!false;doneLabel:Gebucht-und-an-alle-verschickt",
      ", with a done label longer than its own",
    ],
  ] as const)
    test(`${size}${said}: busy is as wide as at rest`, async ({ page }) => {
      const rest = await measure(page, `size:${size};pending:!false${more}`);
      const busy = await measure(page, `size:${size};pending:!true${more}`);
      expect(busy.width).toBeCloseTo(rest.width, 1);
      expect(busy.height).toBeCloseTo(rest.height, 1);
      expect(busy.apart, "the mark stands clear of the words").toBeGreaterThan(
        3,
      );
      expect(busy.before, "inside the start edge").toBeGreaterThan(3);
      expect(busy.after, "as far from the end as from the start").toBeCloseTo(
        busy.before,
        0,
      );
    });

/** The Playground at rest, with the rules that put it in the layout under test. */
async function openAtRest(page: Page, css: string) {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto(`${storyUrl(PLAYGROUND)}&args=pending:!false`, {
    waitUntil: "load",
  });
  const button = page.locator('[data-slot="button"]').first();
  await button.waitFor();
  await page.addStyleTag({ content: css });
  await page.evaluate(() => document.fonts.ready);
  const width = () => button.evaluate((el) => (el as HTMLElement).offsetWidth);
  /** The same button starts to work: only then does it measure its rest width. */
  const start = async () => {
    await page.evaluate((storyId) => {
      (
        globalThis as unknown as {
          __STORYBOOK_ADDONS_CHANNEL__: {
            emit: (event: string, payload: unknown) => void;
          };
        }
      ).__STORYBOOK_ADDONS_CHANNEL__.emit("updateStoryArgs", {
        storyId,
        updatedArgs: { pending: true },
      });
    }, PLAYGROUND);
    await expect(button).toHaveAttribute("aria-busy", "true");
  };
  return { button, width, start };
}

test("a phone turned while a full-width button works: it stays in its column", async ({
  page,
}) => {
  const { width, start } = await openAtRest(
    page,
    '[data-slot="button"] { width: 100% !important }',
  );
  const rest = await width();
  expect(rest, "as wide as the turned phone's column").toBeGreaterThan(390);
  await start();
  expect(await width(), "busy is as wide as at rest").toBe(rest);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(width).toBeLessThan(390);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThanOrEqual(0);
});

test("a shorter word while it works leaves the width, also where the parent takes its width from the button", async ({
  page,
}) => {
  const { button, width, start } = await openAtRest(
    page,
    '*:has(> [data-slot="button"]) { display: inline-flex !important; width: auto !important }',
  );
  const rest = await width();
  await start();
  await button.evaluate((el) => {
    const host = el.querySelector('[data-slot="button-label"]') ?? el;
    const words = [...host.childNodes].find(
      (n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim(),
    )!;
    words.textContent = "OK";
  });
  expect(await width()).toBe(rest);
});
