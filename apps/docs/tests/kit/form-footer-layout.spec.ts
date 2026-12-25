/**
 * FormFooter's secondary action: where the buttons sit per `layout` and width.
 *
 * Below @md `layout` decides the order (stack: submit above secondary,
 * stack-reverse: secondary above submit, inline: side by side); from @md all
 * three are one row, secondary first. With nothing missing the (still
 * mounted) reason must leave no gap above the buttons. Without a secondary the
 * submit fills the footer up to a form's width (40rem), whatever the window.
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

test("the only button fills the footer up to a form's width in a wide window, and is as wide as its label in a wider one", async ({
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

for (const [width, distance] of [
  [390, 28],
  [1440, 32],
] as const)
  test(`at ${width} the footer stands ${distance} px under the last field of a form`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(storyUrl("components-page-frames-formfooter--one-button"));
    const form = page.getByTestId("one-button-320").locator("form");
    const field = (await form.locator('[data-slot="input"]').boundingBox())!;
    const footer = (await form
      .locator('[data-slot="form-footer"]')
      .boundingBox())!;
    expect(footer.y - field.y - field.height).toBeCloseTo(distance, 0);
  });

test("the only button follows the app's own form width", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1200 });
  await page.goto(storyUrl("components-page-frames-formfooter--one-button"), {
    waitUntil: "load",
  });
  const share = (width: string) =>
    page.getByTestId("one-button-860").evaluate((el, width) => {
      el.style.setProperty("--au-page-width-form", width);
      return (
        el.querySelector("button")!.getBoundingClientRect().width /
        el.querySelector('[data-slot="form-footer"]')!.clientWidth
      );
    }, width);
  expect(await share("60rem")).toBeCloseTo(1, 2);
  expect(await share("30rem")).toBeLessThan(0.6);
});

test("a press that closes the last gap on its way is sent: the button stays under the pointer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1200 });
  await page.goto(
    storyUrl("components-page-frames-formfooter--gaps-of-every-kind"),
    { waitUntil: "load" },
  );
  const field = (name: string) => page.locator(`[id$="-${name}"]`).first();
  await field("amount").fill("12");
  await field("date").fill("4/12/2026");
  await field("iban").fill("DE89 3704 0044 0532 0130 00");
  await field("receipts").check();
  // A field that hands over its value when it loses the focus: with the press.
  await field("purpose").focus();
  await field("purpose").evaluate((el) =>
    el.addEventListener(
      "blur",
      () => {
        (el as HTMLInputElement).value = "Saatgut";
        el.dispatchEvent(new Event("input", { bubbles: true }));
      },
      { once: true },
    ),
  );
  const reason = page.getByTestId("form-footer-missing");
  await expect(reason).toContainText("Purpose");
  await expect(reason).not.toContainText("IBAN");

  const button = page.getByRole("button", { name: "Send" });
  await page.evaluate(() => {
    document.querySelector("form")!.addEventListener("submit", () => {
      document.body.dataset["sent"] = "true";
    });
  });
  const at = (await button.boundingBox())!;
  await page.mouse.move(at.x + at.width / 2, at.y + at.height - 4);
  await page.mouse.down();
  await expect(reason).toHaveCount(0);
  expect((await button.boundingBox())!.y).toBeCloseTo(at.y, 0);
  await page.mouse.up();
  await expect(page.locator("body")).toHaveAttribute("data-sent", "true");
  // Then the empty line goes.
  await expect
    .poll(async () => (await button.boundingBox())!.y)
    .toBeLessThan(at.y - 8);
});

test("the only button ends on the fields' line, and what is missing stands above it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1200 });
  await page.goto(storyUrl("components-page-frames-formfooter--one-button"), {
    waitUntil: "load",
  });
  const measured = (id: string) =>
    page.getByTestId(id).evaluate((el) => {
      const box = (s: string) => el.querySelector(s)!.getBoundingClientRect();
      const button = box("button");
      const field = box('[data-slot="input"]');
      const reason = box('[data-testid="form-footer-missing"]');
      return {
        width: button.width,
        share: button.width / field.width,
        end: button.right - field.right,
        start: button.left - field.left,
        reasonAbove: reason.bottom <= button.top,
        reasonBeside: reason.left >= button.right,
      };
    });
  for (const id of ["one-button-320", "one-button-640"]) {
    const m = await measured(id);
    expect(m.share, id).toBeCloseTo(1, 2);
    expect(Math.abs(m.end), id).toBeLessThan(1);
    expect(m.reasonAbove, id).toBe(true);
  }
  const wide = await measured("one-button-860");
  expect(wide.width).toBeGreaterThanOrEqual(192);
  expect(wide.share).toBeLessThan(0.6);
  expect(Math.abs(wide.end)).toBeLessThan(1);
  expect(wide.reasonAbove).toBe(true);
  // The value that keeps the look from before.
  const label = await measured("one-button-640-label");
  expect(label.share).toBeLessThan(0.6);
  expect(Math.abs(label.start)).toBeLessThan(1);
  expect(label.reasonBeside).toBe(true);
});

test("where the two buttons and what is missing do not fit one line, it stands above them and they stay together", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  // A form of 28rem: the footer is a row there, with no room for all three.
  await page.goto(storyUrl("components-page-frames-formfooter--playground"), {
    waitUntil: "load",
  });
  const actions = page.getByTestId("form-footer-actions");
  await actions.waitFor();
  const measured = () =>
    actions.evaluate((el) => {
      const a = el.getBoundingClientRect();
      const [cancel, submit] = [...el.querySelectorAll("button")].map((b) =>
        b.getBoundingClientRect(),
      );
      const reason = el
        .querySelector('[data-testid="form-footer-missing"]')!
        .getBoundingClientRect();
      return {
        sameRow: Math.abs(cancel!.top - submit!.top) < 2,
        end: a.right - submit!.right,
        above: reason.bottom <= submit!.top + 0.5,
        start: reason.left - a.left,
      };
    });
  const narrow = await measured();
  expect(narrow.sameRow).toBe(true);
  expect(Math.abs(narrow.end)).toBeLessThan(0.5);
  expect(narrow.above).toBe(true);
  expect(Math.abs(narrow.start)).toBeLessThan(0.5);
  // With the room it stands before them, on their line.
  await actions.evaluate((el) => {
    el.closest("form")!.style.maxWidth = "48rem";
    el.closest("form")!.style.width = "48rem";
  });
  const wide = await measured();
  expect(wide.sameRow).toBe(true);
  expect(wide.above).toBe(false);
  expect(Math.abs(wide.start)).toBeLessThan(0.5);
});

// The footer's rows are size containers, and those have no width of their own.
for (const [story, what] of [
  ["one-button", "the only button"],
  ["playground", "a secondary and the submit"],
] as const)
  test(`in a parent as wide as its content ${what} keep their words on one line`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(storyUrl(`components-page-frames-formfooter--${story}`), {
      waitUntil: "load",
    });
    await page.locator('[data-slot="form-footer"]').first().waitFor();
    const footers = await page.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLElement>('[data-slot="form-footer"]'),
      ].map((footer) => {
        footer.style.width = "max-content";
        return {
          width: footer.offsetWidth,
          lines: [...footer.querySelectorAll("button")].map((button) => {
            const range = document.createRange();
            range.selectNodeContents(button);
            return new Set(
              [...range.getClientRects()]
                .filter((r) => r.width > 0)
                .map((r) => Math.round(r.bottom)),
            ).size;
          }),
        };
      }),
    );
    expect(footers.length).toBeGreaterThan(0);
    for (const footer of footers) {
      expect(footer.width).toBeGreaterThanOrEqual(240);
      expect(footer.width).toBeLessThanOrEqual(390 - 32);
      expect(Math.max(...footer.lines)).toBe(1);
    }
  });

test("what is missing is no wider than a form, and its lines start on one edge", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1200 });
  await page.goto(storyUrl("components-page-frames-formfooter--one-button"), {
    waitUntil: "load",
  });
  const m = await page.getByTestId("one-button-860").evaluate((el) => {
    const reason = el.querySelector('[data-testid="form-footer-missing"]')!;
    const words = reason.querySelector("span")!;
    words.append(
      " Kategorie, Datum, Konto, Beleg, Kostenstelle, Zweck,".repeat(4),
    );
    const range = document.createRange();
    range.selectNodeContents(words);
    const starts = new Map<number, number>();
    for (const r of range.getClientRects())
      starts.set(
        Math.round(r.top),
        Math.min(starts.get(Math.round(r.top)) ?? Infinity, r.left),
      );
    const block = reason.getBoundingClientRect();
    const footer = el
      .querySelector('[data-slot="form-footer"]')!
      .getBoundingClientRect();
    return {
      width: block.width,
      end: footer.right - block.right,
      lines: starts.size,
      spread: Math.max(...starts.values()) - Math.min(...starts.values()),
    };
  });
  expect(m.lines).toBeGreaterThan(1);
  expect(m.width).toBeLessThanOrEqual(640.5);
  expect(Math.abs(m.end)).toBeLessThan(1);
  expect(m.spread).toBeLessThan(1);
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
