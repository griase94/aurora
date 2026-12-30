/**
 * The states of checkbox, radio and switch that only the cascade decides: a
 * read-only control keeps its focus ring, an invalid one its red and a chosen
 * card its tint under the pointer, and the mark stands on the label's first
 * line, in a card in its middle (more on cards: choice-card.spec.ts).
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

test("a word longer than its column breaks inside the checkbox's label", async ({
  page,
}) => {
  await open(page, "components-choice-checkbox--long-content");
  const row = page.locator('[data-slot="checkbox-row"]');
  const past = await row.evaluate((el) => {
    const words = document.createRange();
    words.selectNodeContents(
      el.querySelector('[data-slot="checkbox-row-label"]')!,
    );
    const lines = [...words.getClientRects()];
    return {
      right:
        Math.max(...lines.map((l) => l.right)) -
        el.getBoundingClientRect().right,
      lines: new Set(lines.map((l) => Math.round(l.top))).size,
    };
  });
  expect(past.right).toBeLessThanOrEqual(0.5);
  expect(past.lines).toBeGreaterThan(1);
});

test("a click on Reset brings back the answers the form started with", async ({
  page,
}) => {
  // A real click: the browser clears the inputs after the event's microtasks,
  // which a script's form.reset() does not show.
  await open(page, "components-choice-radiogroup--reset");
  const yearly = page.getByRole("radio", { name: "Yearly" });
  const reminder = page.getByRole("switch");
  const sent = () =>
    page.evaluate(() => [
      ...new FormData(document.querySelector("form")!).entries(),
    ]);
  const start = await sent();
  expect(start).toEqual([
    ["plan", "yearly"],
    ["reminder", "on"],
  ]);
  for (const change of [true, false]) {
    if (change) {
      await page.getByRole("radio", { name: "Monthly" }).click();
      await page.getByText("Remind me before it renews").click();
      expect(await sent()).toEqual([["plan", "monthly"]]);
    }
    await page.getByRole("button", { name: "Undo changes" }).click();
    await expect(yearly).toBeChecked();
    await expect(reminder).toBeChecked();
    // Still there once every timer of the reset has run.
    await page.waitForTimeout(100);
    expect(await sent()).toEqual(start);
  }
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

  // A fieldset around it switches it off, and says so on no card.
  await open(page, "components-choice-optiongrid--looks");
  const off = page.locator("[data-choice-card]:not(:has(:checked))").first();
  await off.evaluate((card) => (card.closest("fieldset")!.disabled = true));
  await still(off, off, ["background-color", "box-shadow"]);
  expect(await style(off, "cursor")).toBe("not-allowed");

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
  await open(page, "components-choice-checkbox--form-marks");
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
  // The line is 21.75 px and the box 20: half a pixel tells the two apart.
  for (const { off } of offsets) expect(off).toBeLessThanOrEqual(0.5);
});

test("a one-line label with a height keeps box and text in its middle", async ({
  page,
}) => {
  await open(page, "components-choice-checkbox--all-variants");
  const label = page.locator('[data-slot="checkbox"]', { hasText: "Marlene" });
  const middle = (l: Locator) =>
    l.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return r.top + r.height / 2;
    });
  const row = label.first();
  expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const at = await middle(row);
  for (const part of ['[data-slot="checkbox-box"]', "text=Marlene"])
    expect(Math.abs((await middle(row.locator(part))) - at)).toBeLessThan(1.5);
});

test.describe("under a finger", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  const choices = (page: Page, group: string) =>
    page.locator(group).evaluateAll((items) =>
      items.map((item) => {
        const box = item.getBoundingClientRect();
        const mark = item
          .querySelector('[data-slot="radio-group-indicator"]')!
          .getBoundingClientRect();
        const text = item
          .querySelector('[data-slot="radio-group-text"]')!
          .getBoundingClientRect();
        return {
          top: box.top,
          height: box.height,
          text: text.height,
          line: text.top,
          off: (text.top + text.bottom - box.top - box.bottom) / 2,
          beside: text.left - mark.right,
          markAt: (mark.top + mark.bottom) / 2 - text.top,
        };
      }),
    );
  const LIST =
    '[data-layout="list"][data-orientation] [data-slot="radio-group-item"]';

  test("a choice is 44 px high or as high as its text, never both added up", async ({
    page,
  }) => {
    await open(page, "components-choice-radiogroup--layouts");
    // One label that needs three lines: its text is higher than a finger.
    await page
      .locator(`${LIST} [data-slot="radio-group-text"] > :first-child`)
      .nth(1)
      .evaluate((el) => {
        el.textContent = "Quarterly, in four payments of the same size ".repeat(
          3,
        );
      });
    const items = await choices(page, LIST);
    expect(items.some((i) => i.text > 44)).toBe(true);
    expect(items.some((i) => i.text < 30)).toBe(true);
    for (const { height, text, off, beside } of items) {
      expect(height).toBeCloseTo(Math.max(44, text), 0);
      expect(Math.abs(off)).toBeLessThanOrEqual(1);
      expect(beside).toBeCloseTo(12, 0);
    }
  });

  test("choices side by side keep their first lines on one height", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await open(page, "components-choice-radiogroup--widths");
    const row = await choices(
      page,
      'figure:last-of-type [data-orientation="horizontal"] [data-slot="radio-group-item"]',
    );
    // One line each, and one with a description.
    expect(row.length).toBe(4);
    expect(Math.max(...row.map((i) => i.text))).toBeGreaterThan(
      Math.min(...row.map((i) => i.text)) + 10,
    );
    for (const i of row) {
      expect(i.height).toBeGreaterThanOrEqual(43.5);
      expect(Math.abs(i.line - row[0]!.line)).toBeLessThanOrEqual(0.5);
      // Chosen or not, the mark is where it was: on the first line.
      expect(Math.abs(i.markAt - row[1]!.markAt)).toBeLessThanOrEqual(0.5);
    }
  });
});

test.describe("forced colours", () => {
  test.beforeEach(({ page }) => page.emulateMedia({ forcedColors: "active" }));

  test("a switch keeps its edge inside a field or group in another state", async ({
    page,
  }) => {
    await open(page, "components-choice-switch--states");
    const track = page
      .locator(
        '[data-slot="switch"]:not([data-invalid], [data-readonly], [data-disabled])[data-state="unchecked"] [data-slot="switch-track"]',
      )
      .first();
    const edge = await style(track, "box-shadow");
    expect(edge).not.toBe("none");
    await page
      .locator("#storybook-root")
      .evaluate((el) =>
        ["invalid", "readonly", "disabled"].forEach((s) =>
          el.setAttribute(`data-${s}`, ""),
        ),
      );
    expect(await style(track, "box-shadow")).toBe(edge);
  });

  test("read-only and invalid marks differ in shape, a radio card has an edge", async ({
    page,
  }) => {
    await open(page, "components-choice-radiogroup--states");
    const mark = (name: string) =>
      page
        .getByRole("radiogroup", { name, exact: true })
        .locator('[data-state="unchecked"] [data-slot="radio-group-indicator"]')
        .first();
    expect(await style(mark("Invalid"), "border-top-style")).toBe("double");
    expect(await style(mark("Read-only, unanswered"), "border-top-style")).toBe(
      "dashed",
    );
    const card = page
      .getByRole("radiogroup", { name: "Cards", exact: true })
      .locator('[data-slot="radio-group-item"]')
      .first();
    expect(await style(card, "border-top-style")).toBe("solid");
  });
});

test("mark and text stand in the middle of a card at every size, also beside a taller one", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, "components-choice-radiogroup--sizes");
  const groups = await page
    .locator('[data-layout="cards"]')
    .evaluateAll((all) =>
      all.map((group) =>
        [...group.querySelectorAll('[data-slot="radio-group-item"]')].map(
          (card) => {
            const middle = (el: Element) => {
              const box = el.getBoundingClientRect();
              return (box.top + box.bottom) / 2;
            };
            const part = (slot: string) =>
              middle(card.querySelector(`[data-slot="radio-group-${slot}"]`)!);
            return {
              plain: !card.querySelector(
                '[data-slot="radio-group-item-description"]',
              ),
              card: middle(card),
              text: part("text"),
              mark: part("indicator"),
            };
          },
        ),
      ),
    );
  expect(groups.length).toBe(4);
  for (const cards of groups) {
    expect(new Set(cards.map((card) => card.plain)).size).toBe(2);
    for (const { card, text, mark } of cards) {
      expect(Math.abs(text - card)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(mark - card)).toBeLessThanOrEqual(0.5);
    }
  }
});

for (const theme of ["Light", "Dark"] as const)
  test(`${theme}: the circle of a card that is not offered shows, and less than one to choose`, async ({
    page,
  }) => {
    await page.goto(storyUrl("components-choice-radiogroup--layouts", theme), {
      waitUntil: "load",
    });
    const card = page
      .locator('[data-layout="cards"] [data-slot="radio-group-item"]')
      .filter({ hasText: "Lifetime" })
      .first();
    await card.waitFor();
    const [off, open] = await card.evaluate((el) => {
      const pen = document
        .createElement("canvas")
        .getContext("2d", { willReadFrequently: true })!;
      /** The colours painted over each other, as luminance. */
      const seen = (...colours: string[]) => {
        for (const colour of colours) {
          pen.fillStyle = colour;
          pen.fillRect(0, 0, 1, 1);
        }
        const [r, g, b] = [...pen.getImageData(0, 0, 1, 1).data]
          .slice(0, 3)
          .map((c) => c / 255)
          .map((c) =>
            c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
          );
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const contrast = (item: Element) => {
        // A card that is not offered may have no ground of its own: what lies
        // under it counts, from the page up.
        const ground: string[] = [];
        for (let at: Element | null = item; at; at = at.parentElement)
          ground.unshift(getComputedStyle(at).backgroundColor);
        const mark = getComputedStyle(
          item.querySelector('[data-slot="radio-group-indicator"]')!,
        );
        const lit = [
          seen(...ground),
          seen(...ground, mark.backgroundColor, mark.borderTopColor),
        ].sort((a, b) => b - a);
        return (lit[0]! + 0.05) / (lit[1]! + 0.05);
      };
      const other = [
        ...el.parentElement!.querySelectorAll(
          '[data-slot="radio-group-item"][data-state="unchecked"]:not([data-disabled])',
        ),
      ][0]!;
      return [contrast(el), contrast(other)];
    });
    expect(off).toBeGreaterThan(1.5);
    expect(off).toBeLessThan(open!);
  });
