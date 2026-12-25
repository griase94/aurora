/**
 * The robustness sweep for Result, and what only a browser can show: the sign
 * sits in the middle of its mark, the actions turn with the result's own width,
 * the moment draws and moves nothing, and a form that gives way hands the focus
 * to the title.
 */
import { expect, test, type Page } from "@playwright/test";
import { openStory } from "../_helpers/open-story";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const RESULT = "components-feedback-result";

const stories = [
  ...new Set([
    `${RESULT}--widths`,
    `${RESULT}--long-content`,
    ...pickFitStories([RESULT]),
  ]),
];

for (const c of fitCases("result", stories, {})) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}

test("the sign is in the middle of its mark, at every named size", async ({
  page,
}) => {
  await openStory(page, `${RESULT}--sizes`);
  const marks = await page
    .locator('[data-slot="result-mark"]')
    .evaluateAll((els) =>
      els.map((el) => {
        const box = el.getBoundingClientRect();
        const sign = el.querySelector("svg")!.getBoundingClientRect();
        return {
          size: box.width,
          sign: sign.width,
          x: sign.x + sign.width / 2 - (box.x + box.width / 2),
          y: sign.y + sign.height / 2 - (box.y + box.height / 2),
        };
      }),
    );
  // The story: sm, md, lg, and 6rem of its own.
  expect(marks.map((m) => Math.round(m.size))).toEqual([40, 56, 72, 96]);
  expect(marks.slice(0, 3).map((m) => Math.round(m.sign))).toEqual([
    20, 28, 36,
  ]);
  for (const m of marks) {
    expect(Math.abs(m.x)).toBeLessThan(0.25);
    expect(Math.abs(m.y)).toBeLessThan(0.25);
  }
});

test("the actions fill a narrow result and stand side by side in a wide one", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStory(page, `${RESULT}--widths`);
  const rows = await page.locator('[data-slot="result"]').evaluateAll((els) =>
    els.map((el) => {
      const buttons = [
        ...el.querySelectorAll('[data-slot="result-actions"] > *'),
      ].map((b) => b.getBoundingClientRect());
      return {
        width: el.getBoundingClientRect().width,
        first: buttons[0]!.width,
        stacked: buttons[1]!.top >= buttons[0]!.bottom,
        before: buttons[0]!.right <= buttons[1]!.left,
      };
    }),
  );
  // The story: 15, 22 and 30rem.
  expect(rows).toHaveLength(3);
  for (const narrow of rows.slice(0, 2)) {
    expect(narrow.stacked).toBe(true);
    expect(Math.abs(narrow.first - narrow.width)).toBeLessThan(0.5);
  }
  expect(rows[2]!.before).toBe(true);
  expect(rows[2]!.first).toBeLessThan(rows[2]!.width / 2);
});

test("under details the actions are two halves of their width, and a reference stands on its label's line", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStory(page, `${RESULT}--details`);
  const seen = await page.locator('[data-slot="result"]').evaluate((el) => {
    const rect = (node: Element) => node.getBoundingClientRect();
    const [first, second] = [
      ...el.querySelectorAll('[data-slot="result-actions"] > *'),
    ].map(rect);
    const table = rect(el.querySelector('[data-slot="result-details"]')!);
    /** Where the text of an element stands: the foot of an empty inline box. */
    const baseline = (text: string) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        if (walker.currentNode.textContent?.trim() !== text) continue;
        const mark = document.createElement("span");
        mark.style.display = "inline-block";
        walker.currentNode.parentElement!.append(mark);
        const { bottom } = rect(mark);
        mark.remove();
        return bottom;
      }
      return Number.NaN;
    };
    return {
      start: first!.left - table.left,
      end: table.right - second!.right,
      halves: first!.width - second!.width,
      line: baseline("Reference") - baseline("EX-2041-77"),
    };
  });
  for (const off of Object.values(seen)) expect(Math.abs(off)).toBeLessThan(1);
});

test("from the start edge, mark, title and first action share the edge", async ({
  page,
}) => {
  const edges = (side: "left" | "right") =>
    page
      .locator('[data-slot="result"][data-align="start"]')
      .evaluate((el, from) => {
        const at = (slot: string) =>
          el.querySelector(slot)!.getBoundingClientRect()[from];
        const home = el.getBoundingClientRect()[from];
        return [
          '[data-slot="result-mark"]',
          '[data-slot="result-title"]',
          '[data-slot="result-actions"] > *',
        ].map((slot) => Math.abs(at(slot) - home));
      }, side);
  await openStory(page, `${RESULT}--in-card`);
  for (const off of await edges("left")) expect(off).toBeLessThan(0.5);
  // In a card of 28rem the two ways on stand beside each other.
  const ways = page.locator('[data-slot="result-actions"] > *');
  const [first, second] = [
    await ways.nth(0).boundingBox(),
    await ways.nth(1).boundingBox(),
  ];
  expect(first!.x + first!.width).toBeLessThanOrEqual(second!.x);
  await openStory(page, `${RESULT}--rtl`);
  for (const off of await edges("right")) expect(off).toBeLessThan(0.5);
});

/** Everything the moment animates, held at its start so that it can be read. */
const moving = (page: Page) =>
  page.locator('[data-slot="result-mark"]').evaluate((el) =>
    el
      .getAnimations({ subtree: true })
      .map((a) => {
        const { target, pseudoElement } = a.effect as KeyframeEffect;
        return pseudoElement ?? (target === el ? "mark" : target!.nodeName);
      })
      .sort(),
  );

async function send(page: Page, hold = true) {
  await openStory(page, `${RESULT}--after-form`);
  if (hold)
    await page.addStyleTag({
      content:
        '[data-slot="result-mark"], [data-slot="result-mark"]::before, [data-slot="result-mark"] * { animation-play-state: paused !important; }',
    });
  await page.getByRole("textbox").last().press("Enter");
  await expect(page.locator('[data-slot="result"]')).toBeVisible();
}

test("a form that gives way: the check draws, and the title has the focus without a ring", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await send(page);
  expect(await moving(page)).toEqual(["::before", "mark", "path"]);

  const title = page.getByRole("heading", { name: "Expense submitted" });
  await expect(title).toBeFocused();
  expect(
    await title.evaluate((el) => {
      const { outlineStyle, outlineColor } = getComputedStyle(el);
      return outlineStyle === "none" || /, 0\)$/.test(outlineColor);
    }),
  ).toBe(true);
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Back to expenses" }),
  ).toBeFocused();
});

test("the moment moves nothing around it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await send(page);
  const places = (time: number) =>
    page.locator('[data-slot="result"]').evaluate((el, at) => {
      for (const a of el.getAnimations({ subtree: true })) a.currentTime = at;
      return [...el.children]
        .slice(1)
        .map((child) => child.getBoundingClientRect().top);
    }, time);
  const start = await places(0);
  expect(await places(170)).toEqual(start);
});

test("under reduced motion there is light and no movement", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await send(page);
  expect(await moving(page)).toEqual(["::before"]);
});

test("the moment is over once: hidden and shown again, nothing plays", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const mark = page.locator('[data-slot="result-mark"]');
  const hideAndShow = () =>
    page.locator('[data-slot="result"]').evaluate((el: HTMLElement) => {
      el.style.display = "none";
      void el.offsetWidth;
      // The wait that hands a cancelled animation back.
      return new Promise<void>((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            el.style.display = "";
            void el.offsetWidth;
            resolve();
          }),
        ),
      );
    });

  await send(page, false);
  await expect(mark).not.toHaveAttribute("data-moment");
  await hideAndShow();
  expect(await moving(page)).toEqual([]);

  // Hidden in the middle of it, the rest does not come later.
  await send(page);
  await expect(mark).toHaveAttribute("data-moment", "draw");
  await hideAndShow();
  await expect(mark).not.toHaveAttribute("data-moment");
  expect(await moving(page)).toEqual([]);
});

test("in a parent as wide as its content it does not collapse, and still fits a phone", async ({
  page,
}) => {
  const tight = (display: string) =>
    page.locator('[data-slot="result"]').evaluate((el, value) => {
      const box = document.createElement("div");
      box.style.cssText = value;
      el.replaceWith(box);
      box.append(el);
      const width = el.getBoundingClientRect().width;
      box.replaceWith(el);
      return width;
    }, display);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStory(page, `${RESULT}--waiting`);
  for (const parent of ["width: fit-content", "display: inline-block"])
    expect(await tight(parent)).toBeGreaterThanOrEqual(256);
  await page.setViewportSize({ width: 320, height: 700 });
  for (const parent of ["width: fit-content", "display: grid"])
    expect(await tight(parent)).toBeLessThanOrEqual(320);
});
