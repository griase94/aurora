/**
 * Card, measured in the browser: what a press on a link card reaches, that the
 * parts of every card stand on the same lines, that a list and a table run to
 * the ring with their text under the title, and what paper and forced colours
 * show.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { letLinksWork, openStory } from "./_helpers/open-story";

const STORY = "components-data-display-card";

const open = (page: Page, story: string) =>
  openStory(page, `${STORY}--${story}`);
const hash = (page: Page) => new URL(page.url()).hash;
const box = async (el: Locator) => (await el.boundingBox())!;

test.describe("a link card", () => {
  test.beforeEach(async ({ page }) => {
    await letLinksWork(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page, "link-cards");
  });

  test("a press on its empty ground, on its text or on a figure follows the link", async ({
    page,
  }) => {
    const first = page.getByTestId("link-card");
    const card = await box(first);
    // The corner of the inset: nothing is drawn there.
    await page.mouse.click(card.x + card.width - 6, card.y + card.height - 6);
    await expect(page).toHaveURL(/#unit-4$/);

    await open(page, "link-cards");
    const text = await box(first.locator('[data-slot="card-content"]'));
    await page.mouse.click(text.x + 20, text.y + 10);
    await expect(page).toHaveURL(/#unit-4$/);

    const figure = await box(page.locator('[data-slot="money"]').first());
    await page.mouse.click(
      figure.x + figure.width / 2,
      figure.y + figure.height / 2,
    );
    await expect(page).toHaveURL(/#unit-5$/);
  });

  test("a press on a button of its head or foot does not", async ({ page }) => {
    const card = page.getByTestId("link-card");
    await card.getByRole("button", { name: "Edit Unit 4" }).click();
    await card.getByRole("button", { name: "Reserve" }).click();
    await expect(page.getByTestId("presses")).toHaveText("Buttons pressed: 2");
    expect(hash(page)).toBe("");
    // A disabled one swallows the press; it does not hand it to the card.
    const off = await box(card.getByRole("button", { name: "Release" }));
    await page.mouse.click(off.x + off.width / 2, off.y + off.height / 2);
    expect(hash(page)).toBe("");
  });

  test("a hover lifts it and moves nothing", async ({ page }) => {
    const card = page.getByTestId("link-card");
    const shadow = () => card.evaluate((el) => getComputedStyle(el).boxShadow);
    const [rest, before] = [await shadow(), await box(card)];
    await page.mouse.move(before.x + 6, before.y + before.height - 6);
    await expect.poll(shadow).not.toBe(rest);
    expect(await box(card)).toEqual(before);
  });

  test("its chevron moves where a press follows the link, and not over a button", async ({
    page,
  }) => {
    // The suite asks for less motion, and then it stands still.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const card = page.getByTestId("link-card");
    const moved = () =>
      card
        .locator('[data-slot="chevron-slide"]')
        .evaluate((el) => getComputedStyle(el).translate);
    const at = await box(card);
    await page.mouse.move(at.x + 6, at.y + at.height - 6);
    await expect.poll(moved).toBe("2px");
    await card.getByRole("button", { name: "Reserve" }).hover();
    await expect.poll(moved).toBe("0px");
  });

  test("the feet of one row stand on one line", async ({ page }) => {
    const feet = await page
      .locator('[data-slot="card-actions"]')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().bottom));
    expect(feet.length).toBe(2);
    expect(Math.abs(feet[0]! - feet[1]!)).toBeLessThan(1);
  });
});

test("a control in the content of a link card works, the text beside it follows the link", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.resolve() },
    }),
  );
  await letLinksWork(page);
  await open(page, "link-controls");
  const card = page.getByTestId("link-controls");
  // Real presses at the place: what lies on top there gets them.
  const press = async (el: Locator) => {
    const b = await box(el);
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  };
  const checkbox = card.getByRole("checkbox");
  await press(checkbox);
  await expect(checkbox).toBeChecked();
  const copy = page.getByTestId("copy-room");
  await press(copy);
  await expect(copy).toHaveAttribute("data-copied", "true");
  expect(hash(page)).toBe("");
  await press(card.getByRole("link", { name: "House rules" }));
  await expect(page).toHaveURL(/#house-rules$/);
  await press(page.getByTestId("plain-text"));
  await expect(page).toHaveURL(/#unit-4$/);
});

test("a disabled button in a link card stays as it is under the pointer", async ({
  page,
}) => {
  await open(page, "link-cards");
  const off = page.getByRole("button", { name: "Release" });
  const ground = () =>
    off.evaluate((el) => getComputedStyle(el).backgroundColor);
  const rest = await ground();
  const b = await box(off);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  expect(await off.evaluate((el) => el.matches(":hover"))).toBe(true);
  // Longer than the colour's transition would take to show.
  await page.waitForTimeout(300);
  expect(await ground()).toBe(rest);
});

test("Enter follows the link, whose outline runs round the whole card", async ({
  page,
}) => {
  await letLinksWork(page);
  await open(page, "keyboard");
  const card = page.locator('[data-slot="card"]');
  const link = page.getByRole("link", { name: "Unit 4" });
  // The story's own play has run through once.
  await expect(page.getByRole("button", { name: "Reserve" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(link).toBeFocused();
  const ring = await link.evaluate((el) => {
    const s = getComputedStyle(el, "::after");
    return { style: s.outlineStyle, width: s.width, height: s.height };
  });
  const size = await box(card);
  expect(ring.style).toBe("solid");
  expect(parseFloat(ring.width)).toBeCloseTo(size.width, 0);
  expect(parseFloat(ring.height)).toBeCloseTo(size.height, 0);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#unit-4$/);
});

for (const hasTouch of [false, true])
  test.describe(hasTouch ? "coarse pointer" : "fine pointer", () => {
    test.use(hasTouch ? { hasTouch: true, isMobile: true } : {});
    test("the line under a caps label stands at one height, with a button, a figure or nothing beside it", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await open(page, "headings");
      const heights = await Promise.all(
        ["caps-action", "caps-figure", "caps-plain"].map((id) =>
          page
            .getByTestId(id)
            .locator('[data-slot="card-head"]')
            .evaluate((el) => el.getBoundingClientRect().height),
        ),
      );
      for (const h of heights)
        expect(Math.abs(h - heights[2]!)).toBeLessThan(0.6);
    });
  });

test("a button beside the title does not make the head taller", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, "aside");
  const grown = await page
    .locator('[data-slot="card-head"]')
    .evaluateAll((els) =>
      els
        .slice(0, 4)
        .map(
          (el) =>
            el.getBoundingClientRect().height -
            el.querySelector('[data-slot="card-text"]')!.getBoundingClientRect()
              .height,
        ),
    );
  expect(grown).toHaveLength(4);
  for (const extra of grown) expect(Math.abs(extra)).toBeLessThan(1.5);
});

for (const width of [390, 1280])
  test(`rows and cells stand under the title at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, "insets");
    const start = (id: string, selector: string) =>
      page
        .getByTestId(id)
        .locator(selector)
        .first()
        .evaluate((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return range.getBoundingClientRect().left;
        });
    for (const [id, part] of [
      ["inset-table", "thead th"],
      ["inset-list", '[data-slot="entity-row-title"] span'],
    ] as const)
      expect(
        Math.abs(
          (await start(id, part)) -
            (await start(id, '[data-slot="card-title"]')),
        ),
      ).toBeLessThan(1);
    // The list has no frame of its own inside the card.
    await expect(
      page.getByTestId("inset-list").locator('[data-slot="entity-list"]'),
    ).toHaveCSS("box-shadow", "none");
  });

/** The edges of the words in an element, not of its box. */
const words = (el: Locator) =>
  el.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const { left, right, top, bottom } = range.getBoundingClientRect();
    return { left, right, top, bottom };
  });
const titleOf = (card: Locator) => card.locator('[data-slot="card-title"]');

for (const width of [390, 1280])
  test(`a borderless button is aligned by its words at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, "aside");
    const button = await words(
      page.getByTestId("aside-button").getByRole("button"),
    );
    const figure = await words(
      page.getByTestId("aside-figure").locator('[data-slot="money"]'),
    );
    expect(Math.abs(button.right - figure.right)).toBeLessThan(1);

    const card = page.getByTestId("aside-under");
    const under = await words(card.getByRole("button"));
    const title = await words(titleOf(card));
    // One line: a button's words never wrap while the card has room.
    expect(under.bottom - under.top).toBeLessThan(28);
    expect(under.top).toBeGreaterThan(title.bottom);
    expect(Math.abs(under.left - title.left)).toBeLessThan(1);
  });

test("only the title decides whether the aside stays beside it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const read = async (card: Locator) => {
    const line = (slot: string) => card.locator(`[data-slot="card-${slot}"]`);
    return {
      title: await words(line("title")),
      description: await words(line("description")),
      figure: await words(card.locator('[data-slot="money"]').first()),
    };
  };
  // A short title in 288px, with a description longer than the room beside.
  await open(page, "widths");
  const short = await read(
    page.locator('[data-fit-part="width-288"] [data-slot="card"]'),
  );
  expect(short.figure.top).toBeLessThan(short.title.bottom);
  expect(short.description.top).toBeGreaterThanOrEqual(short.title.bottom - 1);
  // A long one beside a long figure would keep less than 12rem.
  await open(page, "long-german");
  const long = await read(page.getByTestId("german-title"));
  expect(long.figure.top).toBeGreaterThan(long.description.bottom - 1);
  expect(Math.abs(long.figure.left - long.title.left)).toBeLessThan(1);
});

test("an aside without a title stands on the content's first line", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await open(page, "aside");
  const read = (id: string, selector: string) =>
    page.getByTestId(id).evaluate((card, part) => {
      const content = card.querySelector('[data-slot="card-content"]')!;
      const range = document.createRange();
      range.selectNodeContents(content);
      const line = range.getClientRects()[0]!;
      const aside = card.querySelector(part)!.getBoundingClientRect();
      return {
        off: aside.top + aside.height / 2 - (line.top + line.height / 2),
        gap: aside.left - content.getBoundingClientRect().right,
        above:
          content.getBoundingClientRect().top -
          card.getBoundingClientRect().top,
        pad: parseFloat(getComputedStyle(card).paddingTop),
      };
    }, selector);
  for (const [id, part] of [
    ["untitled-button", "button svg"],
    ["untitled-figure", '[data-slot="money"]'],
  ] as const) {
    const at = await read(id, part);
    expect(Math.abs(at.off)).toBeLessThan(1.5);
    expect(at.gap).toBeGreaterThan(8);
    expect(Math.abs(at.above - at.pad)).toBeLessThan(1);
  }
});

test("a link card's chevron stands after the last word, on its line", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, "link-cards");
  const at = await page.locator('[data-slot="card-link"]').evaluateAll((els) =>
    els.map((el) => {
      const range = document.createRange();
      range.selectNodeContents(
        [...el.childNodes].find((node) => node.textContent?.trim())!,
      );
      const lines = range.getClientRects();
      const word = lines[lines.length - 1]!;
      const chevron = el
        .querySelector('[data-slot="chevron-slide"]')!
        .getBoundingClientRect();
      return {
        after: chevron.left - word.right,
        size: chevron.width,
        off: chevron.top + chevron.height / 2 - (word.top + word.height / 2),
      };
    }),
  );
  expect(at).toHaveLength(3);
  for (const { after, size, off } of at) {
    expect(Math.abs(after - 4)).toBeLessThan(1);
    expect(size).toBeCloseTo(16, 0);
    expect(Math.abs(off)).toBeLessThan(1.5);
  }
});

test("the lines between rows run from the text to the card's edge", async ({
  page,
}) => {
  await open(page, "insets");
  const cell = (n: "first" | "last") =>
    page
      .getByTestId("inset-table")
      .locator(`tbody tr:first-child > :${n}-child`)
      .evaluate((el) => {
        const line = getComputedStyle(el, "::after");
        return { start: line.left, end: line.right };
      });
  expect((await cell("last")).end).toBe("0px");
  expect((await cell("first")).start).not.toBe("0px");
});

test("a control is centred on the title's first line", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, "aside-controls");
  const off = await page
    .getByTestId("centred")
    .locator('[data-slot="card"]')
    .evaluateAll((cards) =>
      cards.map((card) => {
        const middle = (el: Element) => {
          const b = el.getBoundingClientRect();
          return b.top + b.height / 2;
        };
        const control = card.querySelector(
          '[data-slot="card-aside"] :is(button, a, [data-slot="switch-control"])',
        )!;
        // The titles here have one line.
        return (
          middle(control) -
          middle(card.querySelector('[data-slot="card-title"]')!)
        );
      }),
    );
  expect(off).toHaveLength(6);
  for (const by of off) expect(Math.abs(by)).toBeLessThan(1);
});

for (const [id, distance] of [
  ["regular", 16],
  ["none", 16],
  ["caps", 8],
] as const)
  test(`an aside under the text keeps its distance to what follows (${id})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page, "aside-controls");
    const at = await page.getByTestId(`wrapped-${id}`).evaluate((card) => {
      const rect = (slot: string) =>
        card
          .querySelector(`[data-slot="card-${slot}"]`)!
          .getBoundingClientRect();
      const button = card
        .querySelector('[data-slot="card-aside"] button')!
        .getBoundingClientRect();
      return {
        above: button.top - rect("text").bottom,
        toLine: rect("head").bottom - button.bottom,
        toContent: rect("content").top - button.bottom,
      };
    });
    // It did go under the text.
    expect(at.above).toBeGreaterThan(8);
    const gap = id === "caps" ? at.toLine : at.toContent;
    expect(gap).toBeGreaterThanOrEqual(distance - 0.6);
    if (id !== "caps") expect(gap).toBeLessThan(distance + 0.6);
  });

test("a caps heading stands on a hairline as wide as the content", async ({
  page,
}) => {
  await open(page, "headings");
  const card = page.getByTestId("caps-plain");
  const head = card.locator('[data-slot="card-head"]');
  await expect(head).toHaveCSS("border-bottom-style", "solid");
  await expect(head).toHaveCSS("border-bottom-width", "1px");
  const [line, content] = [
    await box(head),
    await box(card.locator('[data-slot="card-content"]')),
  ];
  expect(line.x).toBeCloseTo(content.x, 0);
  expect(line.width).toBeCloseTo(content.width, 0);
});

test("compact is 16px at a width where regular is 24", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, "insets");
  const inset = (name: string) =>
    page.locator(`[data-slot="card"][data-inset="${name}"]`).first();
  await expect(inset("regular")).toHaveCSS("padding-left", "24px");
  await expect(inset("compact")).toHaveCSS("padding-left", "16px");
});

test("content to the edge is clipped inside the ring, round at the card's own corners only", async ({
  page,
}) => {
  await open(page, "insets");
  const read = (id: string) =>
    page.getByTestId(id).evaluate((card) => {
      const content = card.querySelector('[data-slot="card-content"]')!;
      const b = content.getBoundingClientRect();
      content.scrollIntoView({ block: "center", behavior: "instant" });
      const c = content.getBoundingClientRect();
      const inside = (x: number, y: number) =>
        content.contains(document.elementFromPoint(x, y));
      return {
        clip: getComputedStyle(content).clipPath,
        width: b.width,
        top: inside(c.left + 2, c.top + 2),
        bottom: inside(c.left + 2, c.bottom - 2),
        middle: inside(c.left + 2, c.top + c.height / 2),
        ring: inside(c.left + 0.4, c.top + c.height / 2),
      };
    });
  // No head and no foot: both ends are the card's corners.
  const bare = await read("inset-bare");
  expect(bare.clip).toContain("inset(");
  expect(bare).toMatchObject({
    top: false,
    bottom: false,
    middle: true,
    ring: false,
  });
  // Under a head and over a foot: square at both ends.
  expect(await read("inset-list")).toMatchObject({ top: true, bottom: true });
});

test("a sticky table head still sticks to the page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 700 });
  await open(page, "sticky-head");
  await page.evaluate(() => window.scrollTo({ top: 400, behavior: "instant" }));
  const head = await box(
    page.getByTestId("sticky").locator("thead th").first(),
  );
  expect(Math.abs(head.y)).toBeLessThan(1);
});

test("paper has an edge without a shadow, and no buttons", async ({ page }) => {
  await page.emulateMedia({ media: "print" });
  await open(page, "print");
  const card = page.locator('[data-slot="card"]');
  await expect(card).toHaveCSS("outline-style", "solid");
  await expect(card).toHaveCSS("break-inside", "avoid");
  await expect(page.locator('[data-slot="card-actions"]')).toBeHidden();
  await open(page, "insets");
  await expect(
    page.getByTestId("inset-table").locator('[data-slot="card-content"]'),
  ).toHaveCSS("clip-path", "none");
  await open(page, "print");
  // Tailwind keeps the empty layers of its shadow list: none of them has a size.
  expect(
    await card.evaluate((el) =>
      /[1-9]\d*(\.\d+)?px/.test(getComputedStyle(el).boxShadow),
    ),
  ).toBe(false);
});

test("forced colours draw the edge", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "print");
  await expect(page.locator('[data-slot="card"]')).toHaveCSS(
    "outline-style",
    "solid",
  );
  // A focused link card: the outline round the card, none round its title.
  await open(page, "keyboard");
  await expect(page.getByRole("button", { name: "Reserve" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  const link = page.getByRole("link", { name: "Unit 4" });
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS("outline-color", "rgba(0, 0, 0, 0)");
  expect(
    await link.evaluate((el) => getComputedStyle(el, "::after").outlineStyle),
  ).toBe("solid");
});
