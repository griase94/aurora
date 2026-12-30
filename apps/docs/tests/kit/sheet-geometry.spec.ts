/**
 * The Sheet's geometry where room is short, against the built Handbook:
 *
 * - short window: at 320 x 256 (400 % zoom) and 844 x 390 (a phone on its
 *   side) at least half the window's height is content, every field can be
 *   scrolled clear, and the X stays in reach on a ground of its own;
 * - a list longer than a BottomSheet scrolls under its title: the title, the
 *   grabber and the X stay, and the last row can be reached;
 * - a BottomSheet's title stands over its choices at every width;
 * - the software keyboard: a side sheet ends where the keyboard starts, and
 *   a form's own footer pinned in it is not lifted a second time;
 * - a phone on its side: a side sheet's content keeps clear of the camera;
 * - a small side sheet: its buttons fill the row, the act last;
 * - one family with the Dialog: fields stand as far apart, a form's own submit
 *   stands at the end edge, and a popover's docked buttons wear one label.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { openKeyboard } from "./_helpers/software-keyboard";
import { storyUrl } from "./_helpers/story-url";

const PLAYGROUND = "components-overlays-sheet--playground";
const SIZES = "components-overlays-sheet--sizes";
const SIDES = "components-overlays-sheet--states";
const RTL = "components-overlays-sheet--rtl";
const PINNED_FORM = "components-overlays-sheet--pinned-form-footer";
const SHORT_WINDOW = "components-overlays-sheet--short-window";
const ACTION_SHEET = "components-overlays-bottomsheet--playground";
const LONG_LIST = "components-overlays-bottomsheet--long-list";
const LONG_FORM = "components-overlays-sheet--long-form";
const DIALOG_LONG_FORM = "components-overlays-dialog--long-form";
const POPOVER_SHEET = "components-overlays-popover--as-sheet";
const SURFACE = '[data-slot="sheet-content"]';

async function open(page: Page, url: string, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto(url, { waitUntil: "load" });
  await page.locator("#storybook-root").waitFor();
}

/** Open the Playground's sheet and wait until it stands still. */
async function openPlayground(
  page: Page,
  width: number,
  height: number,
): Promise<Locator> {
  await open(page, storyUrl(PLAYGROUND), width, height);
  await page.getByRole("button", { name: "Filter" }).click();
  const surface = page.locator(SURFACE);
  await expect(surface).toBeVisible();
  await surface.evaluate((el) =>
    Promise.all(el.getAnimations().map((a) => a.finished)),
  );
  return surface;
}

/** Whether a press on the X's centre reaches the X. */
function xOnTop(surface: Locator): Promise<boolean> {
  return surface
    .locator('[data-slot="sheet-close-anchor"] button')
    .evaluate((x) => {
      const r = x.getBoundingClientRect();
      const hit = document.elementFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2,
      );
      return !!hit && (hit === x || x.contains(hit));
    });
}

test.describe("Sheet in a short window", () => {
  for (const [width, height] of [
    [320, 256],
    [844, 390],
  ] as const) {
    test(`content gets at least half of ${width} x ${height}, and every part is in reach`, async ({
      page,
    }) => {
      const surface = await openPlayground(page, width, height);
      await expect(surface).toHaveAttribute("data-short", "");
      const footer = surface.locator('[data-slot="sheet-footer"]');
      // Nothing pinned but the X: the surface is the scroller.
      const region = await surface.evaluate((el) => {
        const pinned = [
          ...el.querySelectorAll<HTMLElement>(
            '[data-slot="sheet-header"], [data-slot="sheet-footer"]',
          ),
        ].filter((part) => getComputedStyle(part).position === "sticky");
        const scrolls = getComputedStyle(el).overflowY === "auto";
        return scrolls && pinned.length === 0 ? el.clientHeight : 0;
      });
      expect(region).toBeGreaterThanOrEqual(height / 2);
      for (const part of [surface.locator("#sheet-pg-to"), footer]) {
        await part.evaluate((el) => el.scrollIntoView({ block: "end" }));
        const box = (await part.boundingBox())!;
        expect(box.y + box.height).toBeLessThanOrEqual(height + 0.5);
        expect(box.y + box.height).toBeGreaterThan(0);
        expect(await xOnTop(surface)).toBe(true);
      }
    });
  }

  /** The ground the X stands on, beside what the sheet itself paints. */
  const plateOf = (surface: Locator) =>
    surface.locator('[data-slot="sheet-close-anchor"]').evaluate((el) => {
      const own = getComputedStyle(el, "::before");
      const sheet = getComputedStyle(el.parentElement!);
      const button = el.querySelector("button")!.getBoundingClientRect();
      return {
        drawn: own.content !== "none",
        ground: own.backgroundColor,
        sheetGround: sheet.backgroundColor,
        step: own.boxShadow,
        sheetSteps: sheet.boxShadow,
        covers:
          parseFloat(own.width) >= button.width &&
          parseFloat(own.height) >= button.height,
      };
    });

  for (const theme of ["Light", "Dark"] as const)
    test(`the X stays while the sheet scrolls, and nothing shows through it, ${theme}`, async ({
      page,
    }) => {
      await open(page, storyUrl(SHORT_WINDOW, theme), 1440, 1100);
      const surfaces = page.locator(SURFACE);
      await expect(surfaces).toHaveCount(3);
      for (const surface of await surfaces.all()) {
        const side = await surface.getAttribute("data-side");
        const x = surface.locator('[data-slot="sheet-close-anchor"] button');
        const before = (await x.boundingBox())!;
        expect((await plateOf(surface)).drawn, `${side}: bare at rest`).toBe(
          false,
        );
        const moved = await surface.evaluate((el) => {
          el.scrollTop = 80;
          return el.scrollTop;
        });
        expect(moved, `${side}: scrolls`).toBeGreaterThan(20);
        await expect(surface).toHaveAttribute("data-scrolled", "");
        const after = (await x.boundingBox())!;
        expect(
          Math.abs(after.y - before.y),
          `${side}: X stays`,
        ).toBeLessThanOrEqual(0.5);
        const plate = await plateOf(surface);
        expect(plate.drawn, `${side}: a plate`).toBe(true);
        expect(plate.covers, `${side}: the plate is as large as the X`).toBe(
          true,
        );
        // The colour and, in Dark, the step the sheet lays over it.
        expect(plate.ground).toBe(plate.sheetGround);
        const layers = plate.step.split(/,(?![^(]*\))/).map((l) => l.trim());
        expect(plate.sheetSteps).toContain(layers.at(-1));
        // An edge of its own: a field behind it does not read as its box.
        expect(layers[0], `${side}: an edge`).toMatch(
          /^(?!rgba\(0, 0, 0, 0\)).* 0px 0px 0px 1px inset$/,
        );
      }
    });
});

test("a list longer than a BottomSheet scrolls under its title", async ({
  page,
}) => {
  await open(page, storyUrl(LONG_LIST), 390, 844);
  const surface = page.locator(SURFACE);
  await expect(surface).toHaveCount(1);
  await expect(surface).not.toHaveAttribute("data-short", "");
  const parts = [
    '[data-slot="sheet-title"]',
    '[data-slot="sheet-grabber"]',
    '[data-slot="sheet-close-anchor"] button',
  ];
  const tops = () =>
    Promise.all(
      parts.map(async (p) => (await surface.locator(p).boundingBox())!.y),
    );
  const before = await tops();
  // Without a footer the list itself says that it goes on.
  const list = surface.locator('[data-slot="sheet-body"]');
  const fade = () => list.evaluate((el) => getComputedStyle(el).maskImage);
  const below = () =>
    list.evaluate((el) =>
      getComputedStyle(el).getPropertyValue("--_fade-below"),
    );
  expect(await fade()).toContain("linear-gradient");
  const last = surface.getByRole("button", { name: "Travel" });
  await last.focus();
  expect(await tops()).toEqual(before);
  const [row, sheet] = [
    (await last.boundingBox())!,
    (await surface.boundingBox())!,
  ];
  expect(row.y + row.height).toBeLessThanOrEqual(sheet.y + sheet.height + 0.5);
  await list.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  // Nothing is faded at its end; what went under the title is.
  await expect.poll(below).toContain("min(0px,");
  // The list runs to the sheet's edge; only its own padding stands below.
  const body = (await surface
    .locator('[data-slot="sheet-body"]')
    .boundingBox())!;
  expect(
    Math.abs(body.y + body.height - (sheet.y + sheet.height)),
  ).toBeLessThanOrEqual(0.5);
});

for (const width of [390, 768, 1440])
  test(`a BottomSheet's title stands over its choices at ${width}`, async ({
    page,
  }) => {
    await open(page, storyUrl(ACTION_SHEET), width, 900);
    await page.getByRole("button", { name: "Neu anlegen" }).click();
    const surface = page.locator(SURFACE);
    await expect(surface).toBeVisible();
    const title = (await surface
      .locator('[data-slot="sheet-title"]')
      .boundingBox())!;
    const choice = (await surface
      .getByRole("button", { name: "Auslage" })
      .boundingBox())!;
    expect(Math.abs(title.x - choice.x)).toBeLessThanOrEqual(0.5);
  });

test("a side sheet ends where the software keyboard starts", async ({
  page,
}) => {
  const KEYBOARD = 336;
  await openKeyboard(page, KEYBOARD);
  const surface = await openPlayground(page, 390, 844);
  await expect(surface).toHaveAttribute("data-side", "end");
  await expect(surface).toHaveAttribute("data-keyboard", "");
  const footer = (await surface
    .locator('[data-slot="sheet-footer"]')
    .boundingBox())!;
  expect(footer.y).toBeGreaterThanOrEqual(0);
  expect(footer.y + footer.height).toBeLessThanOrEqual(844 - KEYBOARD + 0.5);
});

test("a form's own footer in a sheet stands on the keyboard once", async ({
  page,
}) => {
  await openKeyboard(page, 336);
  await open(page, storyUrl(PINNED_FORM), 390, 844);
  const surface = page.locator(SURFACE);
  const footer = surface.locator('[data-testid="form-footer"]');
  await expect(footer).toBeVisible();
  const [bar, sheet] = [
    (await footer.boundingBox())!,
    (await surface.boundingBox())!,
  ];
  // The sheet ends at the keyboard by itself: its footer stays on its edge.
  expect(
    Math.abs(bar.y + bar.height - (sheet.y + sheet.height)),
  ).toBeLessThanOrEqual(1);
});

/** How far the parts of a side sheet stand from the screen's edge it lies on. */
function roomAtEdge(surface: Locator, edge: "left" | "right") {
  return surface.evaluate((el, edge) => {
    const sheet = el.getBoundingClientRect();
    const parts = {
      title: '[data-slot="sheet-title"]',
      x: '[data-slot="sheet-close-anchor"] svg',
      body: '[data-slot="sheet-body"] > *',
      footer: '[data-slot="sheet-footer"] > *',
    };
    return Object.entries(parts).map(([part, pick]) => ({
      part,
      room: Math.min(
        ...[...el.querySelectorAll(pick)].map((n) => {
          const box = n.getBoundingClientRect();
          return edge === "left"
            ? box.left - sheet.left
            : sheet.right - box.right;
        }),
      ),
    }));
  }, edge);
}

test("a side sheet keeps its content clear of the camera of a phone on its side", async ({
  page,
}) => {
  const CAMERA = 59;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", {
    insets: { top: 0, bottom: 21, left: CAMERA, right: CAMERA },
  });
  for (const [story, side, edge] of [
    [SIDES, "start", "left"],
    [SIDES, "end", "right"],
    [RTL, "start", "right"],
    [RTL, "end", "left"],
  ] as const) {
    await open(page, storyUrl(story), 1280, 900);
    const surface = page.locator(`${SURFACE}[data-side="${side}"]`);
    await expect(surface).toHaveCount(1);
    const away = edge === "left" ? "right" : "left";
    for (const { part, room } of await roomAtEdge(surface, edge))
      expect(room, `${story} ${side}: ${part}`).toBeGreaterThanOrEqual(
        CAMERA - 0.5,
      );
    // The side that faces the page keeps its own room.
    const body = (await roomAtEdge(surface, away)).find(
      ({ part }) => part === "body",
    )!;
    expect(body.room, `${story} ${side}: the other side`).toBeLessThan(
      CAMERA / 2,
    );
  }
  // Over a page: in a phone's low window the X is sticky, in a tall one not.
  for (const [width, height, low] of [
    [844, 390, true],
    [1000, 800, false],
  ] as const) {
    const sheet = await openPlayground(page, width, height);
    await expect(sheet).toHaveCount(1);
    expect((await sheet.getAttribute("data-short")) !== null).toBe(low);
    for (const { part, room } of await roomAtEdge(sheet, "right"))
      expect(room, `${width} x ${height}: ${part}`).toBeGreaterThanOrEqual(
        CAMERA - 0.5,
      );
  }
});

test("the buttons of a small side sheet fill its row, the act last", async ({
  page,
}) => {
  await open(page, storyUrl(SIZES), 1440, 1000);
  const surface = page.locator(`${SURFACE}[data-side="end"][data-size="sm"]`);
  await expect(surface).toHaveAttribute("data-presentation", "sheet");
  const footer = surface.locator('[data-slot="sheet-footer"]');
  const measure = () =>
    footer.evaluate((el) => {
      const cs = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const buttons = [...el.querySelectorAll("button")].map((b) =>
        b.getBoundingClientRect(),
      );
      return {
        start: box.left + parseFloat(cs.paddingLeft),
        end: box.right - parseFloat(cs.paddingRight),
        first: Math.min(...buttons.map((b) => b.left)),
        last: Math.max(...buttons.map((b) => b.right)),
        tops: buttons.map((b) => b.top),
        bottoms: buttons.map((b) => b.bottom),
      };
    });
  const fills = (row: Awaited<ReturnType<typeof measure>>) => {
    expect(Math.abs(row.first - row.start)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(row.last - row.end)).toBeLessThanOrEqual(0.5);
  };
  fills(await measure());
  // Two labels that do not share a row stack, and the act stands last.
  await footer
    .locator("button")
    .last()
    .evaluate((el) => {
      el.textContent = "Show the 12 overdue invoices of this year";
    });
  const stacked = await measure();
  fills(stacked);
  expect(stacked.tops[1]).toBeGreaterThanOrEqual(stacked.bottoms[0]!);
});

for (const [what, story, slot] of [
  ["centred dialog", DIALOG_LONG_FORM, "dialog-footer"],
  ["sheet beside the page", LONG_FORM, "sheet-footer"],
  ["popover", POPOVER_SHEET, "popover-footer"],
] as const) {
  test(`where the buttons of a ${what} do not share a row, the act stands under Cancel and both fill it`, async ({
    page,
  }) => {
    await open(page, storyUrl(story), 1440, 900);
    const footer = page.locator(`[data-slot="${slot}"]`).first();
    const buttons = footer.locator("button");
    await expect(buttons).toHaveCount(2);
    // Both at once: a popover may move as its footer grows.
    const boxes = () =>
      footer.evaluate((el) => {
        const cs = getComputedStyle(el);
        const box = el.getBoundingClientRect();
        const start = box.left + parseFloat(cs.paddingLeft);
        const end = box.right - parseFloat(cs.paddingRight);
        return [...el.querySelectorAll("button")].map((b) => {
          const { top, bottom, left, right } = b.getBoundingClientRect();
          return { top, bottom, fromStart: left - start, toEnd: end - right };
        });
      });
    const [cancel, act] = await boxes();
    expect(Math.abs(cancel!.top - act!.top)).toBeLessThanOrEqual(0.5);
    // In a row they are as wide as their words and end where the footer does.
    expect(cancel!.fromStart).toBeGreaterThan(8);
    expect(Math.abs(act!.toEnd)).toBeLessThanOrEqual(0.5);
    await expect(footer).not.toHaveAttribute("data-stacked");
    const label = (await buttons.last().textContent())!;
    await buttons.last().evaluate((el) => {
      el.textContent = "Create the customer and send the invoices. ".repeat(3);
    });
    await expect(footer).toHaveAttribute("data-stacked", "");
    const [above, under] = await boxes();
    expect(under!.top).toBeGreaterThanOrEqual(above!.bottom);
    for (const { fromStart, toEnd } of [above!, under!]) {
      expect(Math.abs(fromStart)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(toEnd)).toBeLessThanOrEqual(0.5);
    }
    // And back in a row once they fit again.
    await buttons.last().evaluate((el, text) => {
      el.textContent = text;
    }, label);
    await expect(footer).not.toHaveAttribute("data-stacked");
  });
}

for (const width of [390, 1440]) {
  test(`the fields of a sheet stand as far apart as those of a dialog at ${width}`, async ({
    page,
  }) => {
    const pitch = async (story: string) => {
      await open(page, storyUrl(story), width, 900);
      const labels = page.locator("[data-scroll-region] label");
      await expect(labels.first()).toBeVisible();
      return (
        (await labels.nth(1).boundingBox())!.y -
        (await labels.first().boundingBox())!.y
      );
    };
    expect(
      Math.abs((await pitch(LONG_FORM)) - (await pitch(DIALOG_LONG_FORM))),
    ).toBeLessThanOrEqual(0.5);
  });
}

test("a popover's docked buttons wear the label of a dialog's footer", async ({
  page,
}) => {
  const label = async (story: string, footer: string) => {
    await open(page, storyUrl(story), 390, 844);
    const buttons = page.locator(`[data-slot="${footer}"] button`);
    await expect(buttons.first()).toBeVisible();
    return buttons.evaluateAll((all) =>
      all.map((el) => {
        const cs = getComputedStyle(el);
        return [cs.fontSize, cs.lineHeight, cs.fontWeight].join(" ");
      }),
    );
  };
  const popover = await label(POPOVER_SHEET, "sheet-footer");
  const dialog = await label(DIALOG_LONG_FORM, "dialog-footer");
  expect(new Set([...popover, ...dialog]).size).toBe(1);
});
