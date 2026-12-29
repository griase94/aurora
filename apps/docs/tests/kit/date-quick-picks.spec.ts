/**
 * DateField's quick picks where only a layout can prove it: they stand right
 * under the frame they fill, taking one moves nothing on the form, and the
 * placements that need room (`inside`, `label`) give way to the line when
 * they do not fit. The rules without a layout are unit tests beside the
 * component (`quick-picks.test.ts`, `SmartDateField.test.ts`).
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const FORM = "components-fields-datefield--quick-picks";
const PLACEMENTS = "components-fields-datefield--quick-pick-placements";

const date = (page: Page) => page.locator('[data-slot="field-group"]').nth(1);
const shell = (page: Page) => date(page).locator('[data-slot="smart-shell"]');
const row = (page: Page) =>
  date(page).locator('[data-slot="date-field-quick"]');
const next = (page: Page) => page.locator('[data-slot="field-group"]').nth(2);

async function open(page: Page, id: string) {
  await page.goto(storyUrl(id), { waitUntil: "load" });
  await page.locator('[data-slot="date-field-quick"]').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}
const box = async (l: ReturnType<typeof row>) => (await l.boundingBox())!;

test.describe("on a phone, under a finger", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("the picks stand 8 px or less under the frame, on 44 px targets", async ({
    page,
  }) => {
    await open(page, FORM);
    const frame = await box(shell(page));
    const cap = await box(row(page).locator("button > span").first());
    expect(cap.y - (frame.y + frame.height)).toBeGreaterThanOrEqual(4);
    expect(cap.y - (frame.y + frame.height)).toBeLessThanOrEqual(8);
    for (const b of await row(page).getByRole("button").all()) {
      const target = await box(b);
      expect(target.height).toBeGreaterThanOrEqual(44);
      expect(target.width).toBeGreaterThanOrEqual(44);
    }
  });

  test("they are nearer to their own field than to the next label", async ({
    page,
  }) => {
    await open(page, FORM);
    const frame = await box(shell(page));
    const cap = await box(row(page).locator("button > span").first());
    const label = await box(next(page).locator("label"));
    expect(label.y - (cap.y + cap.height)).toBeGreaterThan(
      cap.y - (frame.y + frame.height),
    );
  });

  for (const focused of [false, true])
    test(`under a sentence they stay with their own field (${focused ? "focused" : "at rest"})`, async ({
      page,
    }) => {
      await page.goto(storyUrl("patterns-form--refused"), {
        waitUntil: "load",
      });
      const said = date(page).locator(".smart-line-text", { hasText: /\w/ });
      await expect(said).toBeVisible();
      if (focused) await date(page).locator('[data-slot="smart-input"]').tap();
      await page.waitForTimeout(400);
      const words = await box(said);
      const cap = await box(row(page).locator("button > span").first());
      const label = await box(
        page.locator("label", { hasText: "Bezeichnung" }),
      );
      const above = cap.y - (words.y + words.height);
      expect(above).toBeGreaterThanOrEqual(2);
      expect(above).toBeLessThanOrEqual(6);
      expect(label.y - (cap.y + cap.height)).toBeGreaterThan(above + 4);
    });

  test("repairing the date leaves the picks in place and within reach", async ({
    page,
  }) => {
    await page.goto(storyUrl("patterns-form--refused"), { waitUntil: "load" });
    await row(page).waitFor();
    const input = date(page).locator('[data-slot="smart-input"]');
    await input.tap();
    await page.waitForTimeout(400);
    const cap = row(page).locator("button > span").first();
    const before = await box(cap);
    await input.pressSequentially("1");
    await expect(input).not.toHaveAttribute("aria-invalid", "true");
    await page.waitForTimeout(400);
    const after = await box(cap);
    expect(after.y).toBeCloseTo(before.y, 0);
    await page.touchscreen.tap(
      after.x + after.width / 2,
      after.y + after.height - 2,
    );
    await expect(row(page).locator('[aria-pressed="true"]')).toHaveCount(1);
  });

  test("a tap fills the date, marks the pick, moves nothing and leaves the keypad closed", async ({
    page,
  }) => {
    await open(page, FORM);
    const before = await box(next(page));
    const pick = row(page).getByRole("button").nth(1);
    await pick.tap();
    await expect(date(page).locator('[data-slot="smart-input"]')).toHaveValue(
      "13.10.2026",
    );
    await expect(pick).toHaveAttribute("aria-pressed", "true");
    await expect(
      date(page).locator('[data-slot="smart-input"]'),
    ).not.toBeFocused();
    expect((await box(next(page))).y).toBeCloseTo(before.y, 0);
  });
});

/** How far the row's first cap stands inside whatever would cut its ring. */
const ringRoom = (cap: ReturnType<typeof row>) =>
  cap.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const room = { top: Infinity, bottom: Infinity, left: Infinity };
    for (let up = el.parentElement; up; up = up.parentElement) {
      const cs = getComputedStyle(up);
      if (up === document.body) break;
      const b = up.getBoundingClientRect();
      if (cs.overflowY !== "visible") {
        room.top = Math.min(room.top, r.top - b.top);
        room.bottom = Math.min(room.bottom, b.bottom - r.bottom);
      }
      if (cs.overflowX !== "visible")
        room.left = Math.min(room.left, r.left - b.left);
    }
    return room;
  });

/** The empty field of a placement's card in the placements story. */
const card = (page: Page, at: string) =>
  page
    .locator('[data-slot="field-group"]')
    .nth({ line: 0, inside: 2, label: 4 }[at]!);

test("in the label's row the chosen word has the ink of every chosen word", async ({
  page,
}) => {
  await page.goto(
    `${storyUrl("components-fields-datefield--quick-pick-states")}&args=quickAt:label`,
    { waitUntil: "load" },
  );
  const word = page
    .locator('[data-look="label"] button[aria-pressed="true"] > span')
    .first();
  await word.waitFor();
  const [ink, chosen] = await word.evaluate((el) => {
    const probe = el.appendChild(document.createElement("i"));
    probe.style.color = "var(--au-selected-text)";
    return [getComputedStyle(el).color, getComputedStyle(probe).color];
  });
  expect(ink).toBe(chosen);

  // In a locked field it is as quiet as the other words.
  const quiet = await word.evaluate((el) => {
    const probe = el.appendChild(document.createElement("i"));
    probe.style.color = "var(--ink-500)";
    el.closest("button")!.disabled = true;
    return getComputedStyle(probe).color;
  });
  expect(quiet).not.toBe(chosen);
  await expect(word).toHaveCSS("color", quiet);
});

// In the placements story, where each has its room: in the form's narrow date
// column `inside` and `label` would both have given way to the line.
for (const quickAt of ["line", "inside", "label"])
  test(`${quickAt}: the keyboard's focus ring is whole, no scroller cuts it`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1000, height: 900 });
    await open(page, PLACEMENTS);
    const field = card(page, quickAt);
    const picks = field.locator(`[data-look="${quickAt}"]`);
    await expect(picks).toBeVisible();
    const cap = picks.locator("button > span").first();
    await field.locator('[data-slot="smart-input"]').focus();
    // The calendar's button, then the first pick; the label's row comes before.
    for (
      let i = 0;
      i < 4 &&
      !(await cap.evaluate(
        (el) => el.parentElement === document.activeElement,
      ));
      i++
    )
      await page.keyboard.press(quickAt === "label" ? "Shift+Tab" : "Tab");
    const ring = await cap.evaluate((el) => {
      const cs = getComputedStyle(el);
      return cs.outlineStyle === "none"
        ? 0
        : parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset);
    });
    expect(ring).toBeGreaterThan(0);
    const room = await ringRoom(cap);
    expect(room.top).toBeGreaterThanOrEqual(ring);
    expect(room.bottom).toBeGreaterThanOrEqual(ring);
    expect(room.left).toBeGreaterThanOrEqual(ring);
  });

test("typing and clearing moves nothing below the field", async ({ page }) => {
  await open(page, FORM);
  const before = (await box(next(page))).y;
  const input = date(page).locator('[data-slot="smart-input"]');
  await input.click();
  await input.pressSequentially("2.9.");
  expect((await box(next(page))).y).toBeCloseTo(before, 0);
  await input.fill("");
  await expect(row(page)).toBeVisible();
  expect((await box(next(page))).y).toBeCloseTo(before, 0);
});

test("a problem named by the press that leaves the field moves nothing until the release", async ({
  page,
}) => {
  await open(page, FORM);
  const input = date(page).locator('[data-slot="smart-input"]');
  await input.click();
  await input.pressSequentially("blub");
  const before = (await box(next(page))).y;
  const target = await box(next(page).locator("input"));
  await page.mouse.move(target.x + 20, target.y + target.height / 2);
  await page.mouse.down();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await page.waitForTimeout(250);
  expect((await box(next(page))).y).toBeCloseTo(before, 0);
  await page.mouse.up();
  await expect
    .poll(async () => (await box(next(page))).y)
    .toBeGreaterThan(before + 10);
});

test("auto: in the frame where a wide screen has room for them, else in the row under it", async ({
  page,
}) => {
  const at = async (width: number, beside: boolean) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(
      `${storyUrl(FORM)}&args=quickAt:auto;size:field;beside:!${beside}`,
      { waitUntil: "load" },
    );
    await row(page).waitFor();
    return row(page).getAttribute("data-look");
  };
  expect(await at(390, false)).toBe("line");
  expect(await at(1440, true)).toBe("line");
  expect(await at(1440, false)).toBe("inside");
  // The screen changes under an open page: turned, or a window made narrow.
  // The pick that had focus goes, the field keeps it.
  await row(page).getByRole("button").first().focus();
  await page.setViewportSize({ width: 700, height: 900 });
  await expect(row(page)).toHaveAttribute("data-look", "line");
  await expect(
    date(page).locator('[data-slot="smart-shell"] button:focus'),
  ).toHaveCount(1);
});

for (const width of [768, 1024, 1440])
  for (const beside of [false, true])
    test(`auto: a date that is there from the start keeps its picks (${width}, ${beside ? "a narrow column" : "a wide one"})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const size of ["field", "hero"])
        for (const hint of [false, true]) {
          const args = `quickAt:auto;size:${size};beside:!${beside};hint:!${hint}`;
          const at = `${size}, hint: ${hint}`;
          const load = async (more: string) => {
            await page.goto(`${storyUrl(FORM)}&args=${args}${more}`, {
              waitUntil: "load",
            });
            await expect(row(page), at).toBeVisible();
            await page.evaluate(() => document.fonts.ready);
          };
          await load("");
          const empty = (await box(next(page))).y;
          await load(";value:2026-10-13");
          await expect(row(page), at).toHaveAttribute(
            "data-look",
            beside ? "line" : "inside",
          );
          const pressed = row(page).locator('[aria-pressed="true"]');
          await expect(pressed, at).toHaveCount(1);
          expect((await box(next(page))).y, at).toBeCloseTo(empty, 0);
          // Whole, and clear of the date.
          const input = date(page).locator('[data-slot="smart-input"]');
          expect(
            await input.evaluate((el) => el.scrollWidth - el.clientWidth),
            at,
          ).toBeLessThanOrEqual(0);
          // The other day is one press away, and the form stays where it is.
          await row(page).locator('[aria-pressed="false"]').first().click();
          await expect(input, at).toHaveValue("14.10.2026");
          await expect(row(page), at).toBeVisible();
          expect((await box(next(page))).y, at).toBeCloseTo(empty, 0);
        }
    });

for (const size of ["field", "hero"])
  test(`auto: around the width that takes the picks, a pick moves neither them nor the form (${size})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const places = new Set<string | null>();
    const from = size === "hero" ? 340 : 260;
    for (let width = from; width <= from + 120; width += 15) {
      await page.goto(
        `${storyUrl(FORM)}&args=quickAt:auto;size:${size};beside:!false;hint:!true`,
        { waitUntil: "load" },
      );
      await row(page).waitFor();
      // The card's padding and edge stand around the frame.
      await shell(page).evaluate((el, w) => {
        const card = el.closest<HTMLElement>(".form-rows")!;
        card.style.maxWidth = "none";
        card.style.width = `${w + card.offsetWidth - (el as HTMLElement).offsetWidth}px`;
      }, width);
      await expect
        .poll(async () => Math.round((await box(shell(page))).width))
        .toBe(width);
      await page.waitForTimeout(100);
      const at = `at ${width}`;
      const place = await row(page).getAttribute("data-look");
      places.add(place);
      const y = (await box(next(page))).y;
      await row(page).getByRole("button").nth(1).click();
      await expect(
        date(page).locator('[data-slot="smart-input"]'),
      ).not.toHaveValue("");
      await page.waitForTimeout(300);
      await expect(row(page), at).toHaveAttribute("data-look", place!);
      expect((await box(next(page))).y, at).toBeCloseTo(y, 0);
    }
    // Both sides of the threshold were seen.
    expect([...places].sort()).toEqual(["inside", "line"]);
  });

for (const size of ["field", "hero"])
  test(`auto: typing a date takes no row away, and a finished one keeps its picks (${size})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const hint of [false, true])
      for (const [beside, place] of [
        [true, "line"],
        [false, "inside"],
      ] as const) {
        const at = `hint: ${hint}, ${place}`;
        await page.goto(
          `${storyUrl(FORM)}&args=quickAt:auto;size:${size};beside:!${beside};hint:!${hint}`,
          { waitUntil: "load" },
        );
        await expect(row(page), at).toHaveAttribute("data-look", place);
        // The hint is there where a case says so; it once never arrived.
        await expect(
          date(page).getByText("Das Datum auf dem Beleg."),
          at,
        ).toHaveCount(hint ? 1 : 0);
        const before = (await box(next(page))).y;
        await date(page).locator('[data-slot="smart-input"]').click();
        for (const key of "12.10.2026") {
          await page.keyboard.type(key);
          // Under a wide frame without a hint the typed day opens its row, as in every date field.
          if (hint || place === "line")
            expect((await box(next(page))).y, `${at}, ${key}`).toBeCloseTo(
              before,
              0,
            );
        }
        await next(page).locator("input").focus();
        // Without a hint the day's words may stand in the picks' line.
        if (hint || place === "inside")
          await expect(row(page), at).toBeVisible();
        if (hint || place === "line")
          expect((await box(next(page))).y, at).toBeCloseTo(before, 0);
      }
  });

for (const size of ["field", "hero"])
  for (const beside of [false, true])
    test(`auto: the row a server draws ends where the awake one does (${size}, ${beside ? "a narrow column" : "a wide one"})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      for (const hint of [false, true]) {
        const url = (at: string) =>
          `${storyUrl(FORM)}&args=quickAt:${at};size:${size};beside:!${beside};hint:!${hint}`;
        const open = async (at: string) => {
          await page.goto(url(at), { waitUntil: "load" });
          await row(page).waitFor();
          await page.evaluate(() => document.fonts.ready);
        };
        await open("auto");
        const awake = (await box(next(page))).y;
        await open("line");
        await row(page).evaluate(
          (el, value) => el.setAttribute("data-pending", value),
          size,
        );
        expect((await box(next(page))).y, `hint: ${hint}`).toBeCloseTo(
          awake,
          0,
        );
      }
    });

test("a repaired date hands Tab to its picks, and Enter takes one", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(storyUrl("patterns-form--refused"), { waitUntil: "load" });
  await row(page).waitFor();
  const input = date(page).locator('[data-slot="smart-input"]');
  const picks = row(page).getByRole("button");
  await input.click();
  await input.press("1");
  await input.press("Backspace");
  // The calendar's button is on the way or not; it never swallows the focus.
  await page.keyboard.press("Tab");
  await expect(date(page).locator("button:focus")).toHaveCount(1);
  if (!(await row(page).locator("button:focus").count()))
    await page.keyboard.press("Tab");
  // Each stop is given time: the row closed a moment after the focus came.
  const stays = async (at: ReturnType<typeof picks.nth>) => {
    await expect(at).toBeFocused();
    await page.waitForTimeout(300);
    await expect(at).toBeFocused();
  };
  await stays(picks.nth(0));
  await page.keyboard.press("Tab");
  await stays(picks.nth(1));
  await page.keyboard.press("Shift+Tab");
  await stays(picks.nth(0));
  await page.keyboard.press("Enter");
  await expect(input).not.toHaveValue("");
  await page.waitForTimeout(300);
  // Still in the field, never on the page's body.
  await expect(date(page).locator(":focus")).toHaveCount(1);
});

test.describe("placements that need room", () => {
  test("inside and label stand where they were asked to, given the room", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1000, height: 900 });
    await open(page, PLACEMENTS);
    await expect(
      card(page, "inside").locator(
        '[data-slot="smart-shell"] [data-look="inside"]',
      ),
    ).toBeVisible();
    await expect(
      card(page, "label").locator(
        '[data-slot="field-aside"] [data-look="label"]',
      ),
    ).toBeVisible();
  });

  test("a narrow field that starts with a date has its picks in the line, and keeps them there when it is cleared", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 280, height: 900 });
    await open(page, PLACEMENTS);
    // The second field of the `inside` card.
    const inside = page.locator('[data-slot="field-group"]').nth(3);
    const input = inside.locator('[data-slot="smart-input"]');
    const line = inside.locator('[data-smart-line] [data-look="line"]');
    await expect(input).not.toHaveValue("");
    await expect(line).toBeVisible();
    await input.click();
    await input.fill("");
    await expect(line).toBeVisible();
    await expect(
      inside.locator(
        '[data-slot="smart-shell"] [data-slot="date-field-quick"]',
      ),
    ).toHaveCount(0);
  });

  test("in a narrow column both give way to the line, and come back", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1000, height: 900 });
    await open(page, PLACEMENTS);
    const root = page.locator("#storybook-root");
    await root.evaluate((el) => ((el as HTMLElement).style.width = "240px"));
    for (const at of ["inside", "label"])
      await expect(
        card(page, at).locator('[data-smart-line] [data-look="line"]'),
      ).toBeVisible();
    await root.evaluate((el) => ((el as HTMLElement).style.width = ""));
    for (const at of ["inside", "label"])
      await expect(card(page, at).locator(`[data-look="${at}"]`)).toBeVisible();
  });
});
