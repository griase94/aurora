/**
 * FormFooter's secondary action: where the buttons sit per `layout` and width.
 *
 * Below @md `layout` decides the order (stack: submit above secondary,
 * stack-reverse: secondary above submit, inline: side by side); from @md all
 * three are one row, secondary first. With nothing missing the (still
 * mounted) reason must leave no gap above the buttons. Without a secondary the
 * submit is as wide as a form (up to 40rem), whatever the window.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const LAYOUTS = ["stack", "stack-reverse", "inline"] as const;

async function measure(page: Page, width: number, empty: boolean) {
  return page.evaluate(
    ({ width, empty }) => {
      const frame = [...document.querySelectorAll("figure")].find(
        (f) => (f as HTMLElement).style.width === `${width}px`,
      )!;
      if (empty)
        frame
          .querySelectorAll('[data-testid="form-footer-missing"]')
          .forEach((n) => n.remove());
      const actions = frame.querySelector<HTMLElement>(
        '[data-testid="form-footer-actions"]',
      )!;
      const secondary = frame
        .querySelector('[data-slot="form-footer-secondary"]')!
        .getBoundingClientRect();
      const submit = [...actions.querySelectorAll("button")]
        .find((b) => !b.closest('[data-slot="form-footer-secondary"]'))!
        .getBoundingClientRect();
      const a = actions.getBoundingClientRect();
      return {
        gapTop: Math.min(secondary.top, submit.top) - a.top,
        gapBottom: a.bottom - Math.max(secondary.bottom, submit.bottom),
        submitAbove: submit.top < secondary.top - 1,
        sameRow: Math.abs(submit.top - secondary.top) < 2,
      };
    },
    { width, empty },
  );
}

test("the only button ends on the fields' line up to a form's width, and is as wide as its words on a wider page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(
    storyUrl("components-page-frames-formfooter--gaps-of-every-kind"),
    {
      waitUntil: "load",
    },
  );
  const footer = page.locator('[data-slot="form-footer"]');
  await footer.waitFor();
  const share = (width: string) =>
    footer.evaluate((el, width) => {
      const form = el.closest("form")!;
      form.style.maxWidth = "none";
      form.style.width = width;
      return (
        el.querySelector("button")!.getBoundingClientRect().width /
        el.clientWidth
      );
    }, width);
  expect(await share("20rem")).toBeCloseTo(1, 2);
  expect(await share("40rem")).toBeCloseTo(1, 2);
  expect(await share("48rem")).toBeLessThan(0.6);
});

test("layout inline keeps the only button as wide as its words in a form", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1200 });
  await page.goto(storyUrl("components-page-frames-formfooter--one-button"), {
    waitUntil: "load",
  });
  const share = (id: string) =>
    page.getByTestId(id).evaluate((el) => {
      const button = el.querySelector("button")!.getBoundingClientRect();
      const field = el
        .querySelector('[data-slot="input"], input')!
        .getBoundingClientRect();
      return {
        width: button.width / field.width,
        end: button.right - field.right,
      };
    });
  const alone = await share("one-button-640");
  expect(alone.width).toBeCloseTo(1, 2);
  expect(Math.abs(alone.end)).toBeLessThan(1);
  expect((await share("one-button-640-inline")).width).toBeLessThan(0.6);
  expect((await share("one-button-860")).width).toBeLessThan(0.6);
});

test("a sticky FormFooter with a secondary is one row on a phone, the submit larger", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(storyUrl("components-page-frames-formfooter--sticky"), {
    waitUntil: "load",
  });
  const actions = page.locator(
    '[data-testid="sticky-frame-secondary"] [data-testid="form-footer-actions"]',
  );
  await expect(actions).toHaveAttribute("data-layout", "inline");
  const m = await actions.evaluate((el) => {
    const [cancel, submit] = [...el.querySelectorAll("button")].map((b) =>
      b.getBoundingClientRect(),
    );
    return {
      sameRow: Math.abs(cancel!.top - submit!.top) < 2,
      cancel: cancel!.width,
      submit: submit!.width,
      endGap: el.getBoundingClientRect().right - submit!.right,
    };
  });
  expect(m.sameRow).toBe(true);
  expect(m.submit).toBeGreaterThan(m.cancel);
  expect(Math.abs(m.endGap)).toBeLessThan(0.5);
});

test("a sticky FormFooter with two long labels gives each its own line on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(storyUrl("components-page-frames-formfooter--sticky"), {
    waitUntil: "load",
  });
  const m = await page
    .locator(
      '[data-testid="sticky-frame-long"] [data-testid="form-footer-actions"]',
    )
    .evaluate((el) => {
      const row = el.getBoundingClientRect();
      return {
        row: row.width,
        buttons: [...el.querySelectorAll("button")].map((b) => {
          const r = b.getBoundingClientRect();
          return { top: r.top, width: r.width };
        }),
      };
    });
  expect(m.buttons[1]!.top).toBeGreaterThan(m.buttons[0]!.top + 40);
  for (const b of m.buttons) expect(b.width).toBeCloseTo(m.row, 0);
});

test("a sticky FormFooter ends at the same height with and without a secondary", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(storyUrl("components-page-frames-formfooter--sticky"), {
    waitUntil: "load",
  });
  const inset = (frame: string) =>
    page.getByTestId(frame).evaluate((el) => {
      const submit = el.querySelector('button[type="submit"]')!;
      return (
        el.getBoundingClientRect().bottom -
        submit.getBoundingClientRect().bottom
      );
    });
  expect(await inset("sticky-frame")).toBeCloseTo(
    await inset("sticky-frame-secondary"),
    0,
  );
});

test("a sticky FormFooter with a long label and a gap stays inside 320px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(
    `${storyUrl("components-page-frames-formfooter--playground")}&args=sticky:!true`,
    { waitUntil: "load" },
  );
  const actions = page.getByTestId("form-footer-actions");
  await expect(actions).toHaveAttribute("data-layout", "inline");
  const m = await actions.evaluate((el) => {
    const a = el.getBoundingClientRect();
    const [cancel, submit] = [...el.querySelectorAll("button")].map((b) =>
      b.getBoundingClientRect(),
    );
    const reason = el
      .querySelector('[data-testid="form-footer-missing"]')!
      .getBoundingClientRect();
    return {
      left: Math.min(cancel!.left, submit!.left) - a.left,
      right: a.right - Math.max(cancel!.right, submit!.right),
      sameRow: Math.abs(cancel!.top - submit!.top) < 2,
      width: a.width,
      cancel: cancel!.width,
      submit: submit!.width,
      reasonAbove: reason.bottom <= cancel!.top + 0.5,
    };
  });
  expect(m.left).toBeGreaterThan(-0.5);
  expect(m.right).toBeGreaterThan(-0.5);
  expect(m.reasonAbove).toBe(true);
  // One line: the submit is the larger. Two lines: both fill theirs.
  if (m.sameRow) expect(m.submit).toBeGreaterThan(m.cancel);
  else {
    expect(m.cancel).toBeCloseTo(m.width, 0);
    expect(m.submit).toBeCloseTo(m.width, 0);
  }
});

for (const layout of LAYOUTS) {
  test(`FormFooter ${layout}: order per width, no gap when nothing is missing`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1400, height: 1000 });
    await page.goto(
      `${storyUrl("components-page-frames-formfooter--widths")}&args=layout:${layout}`,
      { waitUntil: "load" },
    );
    await page.waitForSelector('[data-testid="form-footer-actions"]');
    const narrow = await measure(page, 320, true);
    const wide = await measure(page, 768, true);

    // From @md one row for every layout.
    expect(wide.sameRow).toBe(true);
    // Narrow: the order the layout names.
    // inline keeps secondary first; a long label may wrap the submit below it.
    if (layout === "inline") expect(narrow.submitAbove).toBe(false);
    if (layout === "stack") expect(narrow.submitAbove).toBe(true);
    if (layout === "stack-reverse") expect(narrow.submitAbove).toBe(false);
    if (layout !== "inline") expect(narrow.sameRow).toBe(false);
    // The empty reason takes no room above or below the buttons.
    for (const m of [narrow, wide]) {
      expect(Math.abs(m.gapTop)).toBeLessThan(0.5);
      expect(Math.abs(m.gapBottom)).toBeLessThan(0.5);
    }
  });
}
