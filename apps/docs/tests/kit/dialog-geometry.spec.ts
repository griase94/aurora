/**
 * The Dialog's geometry on phones and at short heights, against the built
 * Handbook:
 *
 * - short viewport: at 320 x 256 (400 % zoom) and 844 x 390 (a phone in
 *   landscape) the form region of the LongForm story is at least half the
 *   viewport's height, and where two buttons do not share a row the act
 *   comes last; at 320 x 256 and on a small phone a ConfirmDialog keeps its
 *   name, its description and both answers;
 * - focus not obscured: tabbing through every field of LongForm at 390 and
 *   1440 leaves each focused field fully above the footer (a regression
 *   guard: with a Body the footer stands below the scroller, so this holds
 *   by layout and passes on main too);
 * - the keyboard: at 390 with the visual viewport shrunk as a software
 *   keyboard shrinks it, the docked footer lies inside the visual viewport;
 * - edges: a Body that scrolls reaches the header's and the footer's line,
 *   with no strip of nothing where a field ends too early;
 * - the X: its centre lies on the centre of the title's first line, in the
 *   Dialog and on every side of the Sheet, and on the badge's centre in a
 *   ConfirmDialog, in a tall window and in a low one;
 * - an icon tile beside the title: its centre and the X's lie on the title's
 *   first line beside a title alone, on the middle of title and description
 *   beside both, in dialogs and sheets; larger text sends the title under it;
 * - drag to dismiss: on the Drag story a 120 px pull on the grabber closes
 *   the dialog with reason drag, a slow 40 px pull settles it back, and the
 *   grabber policy `none` takes the grabber away;
 * - the footer on a phone: Cancel and the act share a row and fill it, stand
 *   under each other where the words do not fit, and always under `stacked`;
 * - more below: the Body fades towards the header and the footer while its
 *   contents go on there and nowhere else, or a line says it;
 * - closing early: a centred dialog closed while it still rises leaves on the
 *   exit's timing, every property of it.
 */
import { expect, test, type Page } from "@playwright/test";
import { openKeyboard } from "./_helpers/software-keyboard";
import { storyUrl } from "./_helpers/story-url";

const LONG_FORM = "components-overlays-dialog--long-form";
const PLAYGROUND = "components-overlays-dialog--playground";
const DRAG = "components-overlays-dialog--drag";
const DRAG_CHOICES = "components-overlays-dialog--drag-choices";
const ICON_TILES = [
  "components-overlays-dialog--icon-tile",
  "components-overlays-sheet--icon-tile",
];
const PHONE_FOOTER = "components-overlays-dialog--phone-footer";
const SCROLL_EDGES = "components-overlays-dialog--scroll-edges";
const PRESENTATIONS = "components-overlays-dialog--presentations";
const SHORT_VIEWPORT = "components-overlays-dialog--short-viewport";
const CONFIRM = "components-overlays-confirmdialog--playground";
const SHEET_LONG_FORM = "components-overlays-sheet--long-form";
const SHEET_SIDES = "components-overlays-sheet--states";
const SURFACE = '[data-slot="dialog-content"]';
const FIELDS = 9;

async function open(page: Page, url: string, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto(url, { waitUntil: "load" });
  await page.locator("#storybook-root").waitFor();
}

/**
 * The height the form can use at once: the visible part of the surface's
 * scroller (the Body while it scrolls, else the surface), less the chrome
 * pinned over it.
 */
function formRegion(page: Page): Promise<number> {
  return page.locator(SURFACE).evaluate((surface) => {
    const body = surface.querySelector<HTMLElement>(
      '[data-slot="dialog-body"]',
    );
    const bodyScrolls =
      !!body &&
      getComputedStyle(body).overflowY !== "visible" &&
      body.scrollHeight > body.clientHeight + 1;
    const scroller = bodyScrolls ? body! : (surface as HTMLElement);
    const r = scroller.getBoundingClientRect();
    const top = Math.max(r.top + scroller.clientTop, 0);
    const bottom = Math.min(
      r.top + scroller.clientTop + scroller.clientHeight,
      window.innerHeight,
    );
    let pinned = 0;
    for (const el of scroller.querySelectorAll<HTMLElement>(
      '[data-slot="dialog-header"], [data-slot="dialog-footer"]',
    ))
      if (getComputedStyle(el).position === "sticky")
        pinned += el.getBoundingClientRect().height;
    return Math.max(0, bottom - top - pinned);
  });
}

test.describe("Dialog short viewport", () => {
  for (const [width, height] of [
    [320, 256],
    [844, 390],
  ] as const) {
    test(`the LongForm form region is at least half of ${width} x ${height}`, async ({
      page,
    }) => {
      await open(page, storyUrl(LONG_FORM), width, height);
      const surface = page.locator(SURFACE);
      await expect(surface).toHaveAttribute("data-short", "");
      // Nothing is hidden: the description is still shown.
      await expect(
        surface.locator('[data-slot="dialog-description"]'),
      ).toBeVisible();
      const region = await formRegion(page);
      expect(region, `form region ${region}px`).toBeGreaterThanOrEqual(
        height / 2,
      );
    });
  }
});

test.describe("ConfirmDialog short viewport", () => {
  for (const [width, height] of [
    [320, 256],
    [390, 664],
  ] as const) {
    test(`keeps its name, its description and both answers at ${width} x ${height}`, async ({
      page,
    }) => {
      await open(page, storyUrl(CONFIRM), width, height);
      await page.getByRole("button", { name: "Delete invoice…" }).click();
      const dialog = page.getByRole("alertdialog");
      await expect(dialog).toHaveAccessibleName("Delete invoice?");
      await expect(dialog).toHaveAccessibleDescription(/gone for good/);
      const answers = dialog.locator('[data-slot="dialog-footer"] button');
      await expect(answers).toHaveCount(2);
      for (const answer of await answers.all()) {
        // At 400 % zoom the whole dialog scrolls; on a phone nothing has to.
        if (height < 480) await answer.scrollIntoViewIfNeeded();
        await expect(answer).toBeInViewport({ ratio: 1 });
      }
      // The subtitle belongs to the title, not to the sentence under it.
      const [title, subtitle, sentence] = await Promise.all(
        [
          dialog.locator('[data-slot="dialog-title"]'),
          dialog.getByTestId("confirm-dialog-subtitle"),
          dialog.locator('[data-slot="dialog-description"]'),
        ].map(async (part) => (await part.boundingBox())!),
      );
      const above = subtitle!.y - (title!.y + title!.height);
      const below = sentence!.y - (subtitle!.y + subtitle!.height);
      expect(below - above).toBeGreaterThanOrEqual(8);
    });
  }
});

test("a docked dialog in a short window keeps the act after Cancel when they stack", async ({
  page,
}) => {
  await open(page, storyUrl(PLAYGROUND), 320, 256);
  await page.getByRole("button", { name: "Create customer" }).click();
  const surface = page.locator(SURFACE);
  await expect(surface).toHaveAttribute("data-short", "");
  await expect(surface).toHaveAttribute("data-presentation", "docked");
  const buttons = surface.locator('[data-slot="dialog-footer"] button');
  await expect(buttons).toHaveCount(2);
  await buttons.last().evaluate((el) => {
    el.textContent = "Create customer and send the invoice";
  });
  const [cancel, act] = [
    (await buttons.first().boundingBox())!,
    (await buttons.last().boundingBox())!,
  ];
  expect(act.y).toBeGreaterThanOrEqual(cancel.y + cancel.height);
});

test("on a phone Cancel and the act share a row and fill it, or stand under each other", async ({
  page,
}) => {
  await open(page, storyUrl(PHONE_FOOTER), 1440, 900);
  const footers = page.locator(`${SURFACE} [data-slot="dialog-footer"]`);
  await expect(footers).toHaveCount(6);
  await expect(footers.nth(3)).toHaveAttribute("data-stacked", "");
  const rows = await footers.evaluateAll((all) =>
    all.map((el) => {
      const cs = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const [cancel, act] = [...el.querySelectorAll("button")].map((b) =>
        b.getBoundingClientRect(),
      );
      return {
        start: box.left + parseFloat(cs.paddingLeft),
        end: box.right - parseFloat(cs.paddingRight),
        cancel: { ...cancel!.toJSON() } as DOMRect,
        act: { ...act!.toJSON() } as DOMRect,
      };
    }),
  );
  const [inline, short, narrow, broken, stacked, peers] = rows;
  for (const row of [inline!, short!, narrow!]) {
    expect(row.act.top).toBe(row.cancel.top);
    expect(Math.abs(row.cancel.left - row.start)).toBeLessThanOrEqual(1);
    expect(Math.abs(row.act.right - row.end)).toBeLessThanOrEqual(1);
    // However short its word, the act is never the smaller of the two.
    expect(row.act.width).toBeGreaterThanOrEqual(row.cancel.width - 0.5);
  }
  expect(peers!.act.top).toBe(peers!.cancel.top);
  expect(Math.abs(peers!.act.width - peers!.cancel.width)).toBeLessThanOrEqual(
    1,
  );
  for (const row of [broken!, stacked!]) {
    expect(row.act.top).toBeGreaterThanOrEqual(row.cancel.bottom);
    for (const button of [row.cancel, row.act]) {
      expect(Math.abs(button.left - row.start)).toBeLessThanOrEqual(1);
      expect(Math.abs(button.right - row.end)).toBeLessThanOrEqual(1);
    }
  }
  for (const row of rows)
    for (const button of [row.cancel, row.act])
      expect(button.height).toBeGreaterThanOrEqual(44);
});

test("a grid or a column an app made of the footer keeps its own widths", async ({
  page,
}) => {
  await open(page, storyUrl(PHONE_FOOTER), 1440, 900);
  const footer = page.locator(`${SURFACE} [data-slot="dialog-footer"]`).first();
  await expect(footer).toHaveAttribute("data-row", "");
  for (const style of [
    "display: grid; grid-template-columns: 1fr 1fr",
    "flex-direction: column-reverse",
  ]) {
    await footer.evaluate((el, css) => {
      el.style.cssText = css;
    }, style);
    await expect(footer).not.toHaveAttribute("data-row");
    const [cancel, act] = await footer.evaluate((el) =>
      [...el.querySelectorAll("button")].map(
        (b) => b.getBoundingClientRect().width,
      ),
    );
    expect(Math.abs(cancel! - act!), style).toBeLessThanOrEqual(1);
  }
});

test("an act in a form without a box shares the row, and wraps as any other", async ({
  page,
}) => {
  await open(page, storyUrl(PHONE_FOOTER), 1440, 900);
  const footer = page.locator(`${SURFACE} [data-slot="dialog-footer"]`).first();
  await expect(footer).toHaveAttribute("data-row", "");
  const [before, after] = await footer.evaluate((el) => {
    const boxes = () =>
      [...el.querySelectorAll("button")].map((b) => {
        const { top, width } = b.getBoundingClientRect();
        return { top, width };
      });
    const plain = boxes();
    const act = el.lastElementChild!;
    const form = document.createElement("form");
    form.className = "contents";
    act.replaceWith(form);
    form.append(act);
    return [plain, boxes()];
  });
  expect(after![1]!.top).toBe(after![0]!.top);
  expect(Math.abs(after![1]!.width - before![1]!.width)).toBeLessThanOrEqual(1);
  await footer.evaluate((el) => {
    const act = el.querySelector("form button")!;
    act.append(" and every entry that hangs on it");
  });
  await expect(footer).toHaveAttribute("data-stacked", "");
  await expect(footer).not.toHaveAttribute("data-row");
});

test("under stacked, the row of a short window holds no button back", async ({
  page,
}) => {
  await open(page, storyUrl(PHONE_FOOTER), 1440, 900);
  const footer = page.locator(`${SURFACE} [data-slot="dialog-footer"]`).first();
  await expect(footer).toHaveAttribute("data-row", "");
  const cap = () =>
    footer.evaluate(
      (el) => getComputedStyle(el.querySelector("button")!).maxWidth,
    );
  expect(await cap()).toContain("50%");
  await footer.evaluate((el) => {
    el.closest("[data-overlay-surface]")!.setAttribute("data-short", "");
    el.setAttribute("data-layout", "stacked");
  });
  expect(await cap()).toBe("100%");
});

test("a long dialog fades where its fields go on, or draws a line there", async ({
  page,
}) => {
  await open(page, storyUrl(SCROLL_EDGES), 1440, 900);
  const look = (edge: string) =>
    page.locator(`${SURFACE}[data-scroll-edge="${edge}"]`).evaluate((el) => {
      const body = el.querySelector('[data-slot="dialog-body"]')!;
      const header = el.querySelector('[data-slot="dialog-header"]')!;
      const footer = el.querySelector('[data-slot="dialog-footer"]')!;
      const cs = getComputedStyle(body);
      const clear = "rgba(0, 0, 0, 0)";
      return {
        mask: cs.maskImage !== "none",
        above: cs.getPropertyValue("--_fade-above"),
        below: cs.getPropertyValue("--_fade-below"),
        headLine: getComputedStyle(header, "::after").backgroundColor !== clear,
        footLine: !/^(rgba\(0, 0, 0, 0\)|transparent)/.test(
          getComputedStyle(footer).boxShadow,
        ),
      };
    });
  const body = page.locator(`${SURFACE} [data-slot="dialog-body"]`);
  for (const i of [0, 1, 2]) {
    await expect(body.nth(i)).toHaveAttribute("data-more", "");
    await expect(body.nth(i)).toHaveAttribute("data-more-above", "");
  }
  // The footer's line comes in on a transition.
  await expect
    .poll(() => look("fade"))
    .toMatchObject({
      mask: true,
      above: "calc(1 * min(80px, 1.5rem))",
      below: "calc(1 * min(80px, 2.5rem))",
      headLine: false,
      footLine: false,
    });
  await expect
    .poll(() => look("line"))
    .toMatchObject({
      above: "calc(0 * min(80px, 1.5rem))",
      below: "calc(0 * min(80px, 2.5rem))",
      headLine: true,
      footLine: true,
    });
  await expect
    .poll(() => look("both"))
    .toMatchObject({
      mask: true,
      below: "calc(1 * min(80px, 2.5rem))",
      headLine: true,
      footLine: true,
    });
  const first = body.first();
  // A list's head that is stuck at the top stays whole, the fields below go on fading.
  const mark = (on: boolean) =>
    first.evaluate((el, stuck) => {
      const head = el.firstElementChild!.firstElementChild!;
      head.toggleAttribute("data-pinned-under", stuck);
      head.toggleAttribute("data-stuck", stuck);
    }, on);
  await mark(true);
  expect(await look("fade")).toMatchObject({
    above: "0px",
    below: "calc(1 * min(80px, 2.5rem))",
  });
  await mark(false);
  // At its end nothing is faded below, at its start nothing above.
  await first.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(first).not.toHaveAttribute("data-more");
  expect((await look("fade")).below).toContain("min(0px,");
  await first.evaluate((el) => el.scrollTo(0, 0));
  await expect(first).not.toHaveAttribute("data-more-above");
  expect((await look("fade")).above).toContain("min(0px,");
});

test("a long dialog without a Body fades under its footer, and a line stays a line", async ({
  page,
}) => {
  await open(page, storyUrl(PLAYGROUND), 390, 640);
  await page.getByRole("button", { name: "Create customer" }).click();
  const surface = page.locator(SURFACE);
  const footer = surface.locator('[data-slot="dialog-footer"]');
  await expect(footer).toBeVisible();
  await footer.evaluate((el) => {
    const tall = document.createElement("div");
    tall.style.minHeight = "1200px";
    el.before(tall);
  });
  await expect(footer).toHaveAttribute("data-scrolled", "");
  const ramp = () =>
    footer.evaluate((el) => getComputedStyle(el, "::before").opacity);
  await expect.poll(ramp).toBe("1");
  await surface.evaluate((el) => {
    el.setAttribute("data-scroll-edge", "line");
  });
  await expect.poll(ramp).toBe("0");
  await expect
    .poll(() => footer.evaluate((el) => getComputedStyle(el).boxShadow))
    .not.toMatch(/^(rgba\(0, 0, 0, 0\)|transparent)/);
});

test.describe("Dialog focus not obscured", () => {
  for (const width of [390, 1440]) {
    test(`every LongForm field takes focus fully above the footer at ${width}`, async ({
      page,
    }) => {
      await open(page, storyUrl(LONG_FORM), width, 900);
      await expect(page.locator(SURFACE)).toBeVisible();
      await page.locator("#dialog-long-0").focus();
      for (let i = 0; i < FIELDS; i++) {
        const id = `dialog-long-${i}`;
        for (let n = 0; n < 6; n++) {
          if (
            await page.evaluate(
              (want) => document.activeElement?.id === want,
              id,
            )
          )
            break;
          await page.keyboard.press("Tab");
        }
        await expect(page.locator(`#${id}`)).toBeFocused();
        // The scroll into view is instant; one frame for the layout to land.
        await page.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => r(null))),
        );
        const [field, footer] = await Promise.all([
          page.locator(`#${id}`).boundingBox(),
          page.locator(`${SURFACE} [data-slot="dialog-footer"]`).boundingBox(),
        ]);
        expect(
          field!.y + field!.height,
          `${id} ends above the footer`,
        ).toBeLessThanOrEqual(footer!.y + 0.5);
        const body = (await page
          .locator(`${SURFACE} [data-slot="dialog-body"]`)
          .boundingBox())!;
        expect(
          field!.y,
          `${id} starts inside the scroll region`,
        ).toBeGreaterThanOrEqual(body.y - 0.5);
      }
    });
  }
});

test.describe("Icon tile beside the title", () => {
  /** Every open surface with a leading part, in px from the centre of the title's first line. */
  const leads = (page: Page) =>
    page
      .locator('[data-overlay-surface]:has([data-slot="overlay-head-lead"])')
      .evaluateAll((surfaces) =>
        surfaces.map((surface) => {
          const lineOf = (slot: string) => {
            const el = surface.querySelector(`[data-slot$="-${slot}"]`);
            if (!el) return null;
            const range = document.createRange();
            range.selectNodeContents(el);
            const r = range.getClientRects()[0]!;
            return {
              top: r.top,
              middle: r.top + r.height / 2,
              bottom: r.bottom,
            };
          };
          const middle = (selector: string) => {
            const r = surface.querySelector(selector)!.getBoundingClientRect();
            return r.top + r.height / 2;
          };
          const title = lineOf("title")!;
          const text = lineOf("description");
          const lead = surface
            .querySelector('[data-slot="overlay-head-lead"]')!
            .firstElementChild!.getBoundingClientRect();
          const words = surface
            .querySelector('[data-slot="overlay-head-text"]')!
            .getBoundingClientRect();
          return {
            name: surface.textContent!.trim().slice(0, 40),
            short: surface.hasAttribute("data-short"),
            look: [
              surface.getAttribute("data-side"),
              surface.getAttribute("data-presentation"),
              surface.hasAttribute("data-short") ? "short" : "tall",
              text ? "described" : "alone",
            ]
              .filter(Boolean)
              .join(" "),
            under: surface.getAttribute("data-head-lead") === "under",
            own: !surface.querySelector('[data-slot="overlay-head-tile"]'),
            described: !!text,
            size: lead.height,
            x: middle("[data-overlay-close]") - title.middle,
            tile: lead.top + lead.height / 2 - title.middle,
            gap: Math.max(words.left - lead.right, lead.left - words.right),
            wide: surface.scrollWidth - surface.clientWidth,
          };
        }),
      );

  for (const width of [320, 390, 1440])
    test(`tile, title and X stand on one line at ${width}`, async ({
      page,
    }) => {
      const looks = new Set<string>();
      for (const story of ICON_TILES) {
        await open(page, storyUrl(story), width, 900);
        await expect(
          page.locator('[data-slot="overlay-head-lead"]').first(),
        ).toBeVisible();
        const all = await leads(page);
        expect(all.length).toBeGreaterThanOrEqual(4);
        expect(all.some((l) => l.described)).toBe(true);
        expect(all.some((l) => !l.described)).toBe(true);
        for (const l of all) {
          looks.add(l.look);
          const at = `${story}: ${l.look} ${l.name}`;
          if (!l.own)
            expect(l.size, `${at}: size`).toBeCloseTo(l.short ? 32 : 40, 0);
          expect(l.wide, `${at}: overflow`).toBeLessThanOrEqual(0);
          if (l.under) {
            // Less than 10rem beside the tile: the X keeps to the tile's line.
            expect(width, `${at}: under`).toBe(320);
            expect(Math.abs(l.x - l.tile), `${at}: X`).toBeLessThanOrEqual(1);
            continue;
          }
          expect(Math.abs(l.x), `${at}: X`).toBeLessThanOrEqual(1);
          expect(l.gap, `${at}: gap`).toBeCloseTo(12, 0);
          if (!l.described)
            expect(Math.abs(l.tile), `${at}: tile`).toBeLessThanOrEqual(1);
          // The middle of the title's line, 6px and one line of the description.
          else
            expect(Math.abs(l.tile - 14), `${at}: tile`).toBeLessThanOrEqual(
              1.5,
            );
        }
      }
      expect([...looks]).toEqual(
        expect.arrayContaining([
          "centered tall alone",
          "docked tall alone",
          "docked tall described",
          "docked short alone",
          "docked short described",
          "fullscreen tall alone",
          "fullscreen short alone",
          "bottom docked short described",
          // A frame is narrower than 40rem at every width.
          "start docked tall alone",
          "end docked tall alone",
          "top docked tall alone",
        ]),
      );
    });

  test("at twice the text size the title goes under the tile and keeps the full measure", async ({
    page,
  }) => {
    await open(page, storyUrl(ICON_TILES[0]!), 390, 900);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    const surface = page
      .locator('[data-overlay-surface]:has([data-slot="overlay-head-lead"])')
      .first();
    const lead = (await surface
      .locator('[data-slot="overlay-head-lead"]')
      .boundingBox())!;
    const words = (await surface
      .locator('[data-slot="overlay-head-text"]')
      .boundingBox())!;
    expect(words.y).toBeGreaterThanOrEqual(lead.y + lead.height);
    expect(words.x).toBeCloseTo(lead.x, 0);
    const x = (await surface.locator("[data-overlay-close]").boundingBox())!;
    expect(
      Math.abs(x.y + x.height / 2 - (lead.y + lead.height / 2)),
    ).toBeLessThanOrEqual(1);
  });
});

test.describe("A grabber that only gives way", () => {
  const start = async (
    page: Page,
    reducedMotion: "reduce" | "no-preference" = "no-preference",
  ) => {
    // The suite runs under reduced motion, where the pull is ignored.
    await page.emulateMedia({ reducedMotion });
    await open(page, storyUrl(DRAG_CHOICES), 390, 844);
    await page.getByRole("button", { name: 'dragToDismiss="resist"' }).click();
    const dialog = page.getByRole("dialog", { name: "New customer" }).last();
    await dialog.getByLabel("Name").fill("Kranich Café");
    const rest = async () => (await dialog.boundingBox())!.y;
    await expect
      .poll(async () => {
        const a = await rest();
        await page.waitForTimeout(80);
        return Math.abs((await rest()) - a);
      })
      .toBeLessThan(0.1);
    const grabber = (await dialog
      .locator('[data-slot="dialog-grabber"]')
      .boundingBox())!;
    return { dialog, rest, x: grabber.x + grabber.width / 2, y: grabber.y + 8 };
  };

  test("a long pull moves it by less than 24 px, and it springs back with what was typed", async ({
    page,
  }) => {
    const { dialog, rest, x, y } = await start(page);
    const before = await rest();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 300, { steps: 6 });
    const pulled = (await rest()) - before;
    expect(pulled).toBeGreaterThan(12);
    expect(pulled).toBeLessThan(24);
    await page.mouse.up();
    await expect
      .poll(async () => Math.abs((await rest()) - before))
      .toBeLessThan(0.5);
    await expect(dialog.getByLabel("Name")).toHaveValue("Kranich Café");
  });

  test("under reduced motion a pull moves nothing", async ({ page }) => {
    const { dialog, rest, x, y } = await start(page, "reduce");
    const before = await rest();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 200, { steps: 4 });
    expect(Math.abs((await rest()) - before)).toBeLessThan(0.5);
    await page.mouse.up();
    await expect(dialog).toBeVisible();
  });
});

test.describe("Overlay edges", () => {
  for (const [part, story] of [
    ["dialog", LONG_FORM],
    ["sheet", SHEET_LONG_FORM],
  ] as const) {
    for (const width of [390, 1440]) {
      test(`the ${part}'s Body reaches the header and the footer at ${width}`, async ({
        page,
      }) => {
        await open(page, storyUrl(story), width, 900);
        const box = async (slot: string) =>
          (await page.locator(`[data-slot="${part}-${slot}"]`).boundingBox())!;
        const [header, body, footer] = await Promise.all([
          box("header"),
          box("body"),
          box("footer"),
        ]);
        expect(Math.abs(header.y + header.height - body.y)).toBeLessThanOrEqual(
          0.5,
        );
        expect(Math.abs(body.y + body.height - footer.y)).toBeLessThanOrEqual(
          0.5,
        );
        // Both lines span the surface: the dialog's header draws its own.
        const line =
          part === "sheet"
            ? header.width
            : await page
                .locator('[data-slot="dialog-header"]')
                .evaluate((el) =>
                  parseFloat(getComputedStyle(el, "::after").width),
                );
        expect(Math.abs(line - footer.width)).toBeLessThanOrEqual(0.5);
      });
    }
  }

  for (const width of [390, 1440]) {
    test(`a dialog's Body without a footer reaches the dialog's edge at ${width}`, async ({
      page,
    }) => {
      await open(page, storyUrl(LONG_FORM), width, 900);
      const footer = page.locator('[data-slot="dialog-footer"]');
      await expect(footer).toHaveCount(1);
      await footer.evaluate((el) => el.remove());
      const surface = (await page.locator(SURFACE).boundingBox())!;
      const body = (await page
        .locator('[data-slot="dialog-body"]')
        .boundingBox())!;
      // Centred, the 1px edge painted inside the surface stays uncovered.
      const free = surface.y + surface.height - (body.y + body.height);
      expect(Math.abs(free - (width === 1440 ? 1 : 0))).toBeLessThanOrEqual(
        0.1,
      );
    });
  }

  test("a short dialog keeps its header clear of its Body, and its X in place while it scrolls", async ({
    page,
  }) => {
    await open(page, storyUrl(SHORT_VIEWPORT), 1440, 1000);
    const surfaces = page.locator(SURFACE);
    await expect(surfaces).toHaveCount(3);
    for (const surface of await surfaces.all()) {
      const look = await surface.getAttribute("data-presentation");
      const box = async (slot: string) =>
        (await surface.locator(`[data-slot="${slot}"]`).boundingBox())!;
      // The description is the last thing in the header.
      const text = await box("dialog-description");
      const body = await box("dialog-body");
      expect(
        text.y + text.height,
        `${look}: text over body`,
      ).toBeLessThanOrEqual(body.y + 0.5);
      const x = surface.locator('[data-slot="dialog-close-anchor"] button');
      const before = (await x.boundingBox())!.y;
      const moved = await surface.evaluate((el) => {
        el.scrollTop = 80;
        return el.scrollTop;
      });
      expect(moved, `${look}: scrolls`).toBeGreaterThan(20);
      expect(
        Math.abs((await x.boundingBox())!.y - before),
        `${look}: X stays`,
      ).toBeLessThanOrEqual(0.5);
    }
  });

  /** Per open surface: its side, and how far the X's centre lies from the centre of the title's first line. */
  const offLine = (page: Page, part: "dialog" | "sheet") =>
    page.locator(`[data-slot="${part}-content"]`).evaluateAll((surfaces, p) => {
      return surfaces.map((surface) => {
        const range = document.createRange();
        range.selectNodeContents(
          surface.querySelector(`[data-slot="${p}-title"]`)!,
        );
        const line = range.getClientRects()[0]!;
        const x = surface
          .querySelector(`[data-slot="${p}-close-anchor"] button`)!
          .getBoundingClientRect();
        return {
          side: surface.getAttribute("data-side"),
          look: [
            surface.getAttribute("data-presentation"),
            surface.hasAttribute("data-short") ? "short" : "tall",
          ].join(" "),
          off: Math.abs(x.y + x.height / 2 - (line.y + line.height / 2)),
        };
      });
    }, part);

  for (const width of [390, 1440]) {
    test(`the X sits on the title's line at ${width}, in every presentation of a dialog`, async ({
      page,
    }) => {
      const looks = new Set<string>();
      for (const [story, count] of [
        [LONG_FORM, 1],
        [PRESENTATIONS, 5],
        [SHORT_VIEWPORT, 3],
      ] as const) {
        await open(page, storyUrl(story), width, 900);
        await expect(page.locator(SURFACE)).toHaveCount(count);
        for (const { look, off } of await offLine(page, "dialog")) {
          looks.add(look);
          expect(off, `${story}: ${look}`).toBeLessThanOrEqual(1);
        }
      }
      expect([...looks]).toEqual(
        expect.arrayContaining([
          // At 390 the wide box of the Short viewport story docks.
          width === 390 ? "centered tall" : "centered short",
          "docked short",
          "fullscreen short",
          "fullscreen tall",
        ]),
      );
    });

    test(`the X sits on the title's line at ${width}, on every side of a sheet`, async ({
      page,
    }) => {
      await open(page, storyUrl(SHEET_SIDES), width, 900);
      await expect(page.locator('[data-slot="sheet-content"]')).toHaveCount(4);
      const sheets = await offLine(page, "sheet");
      expect(sheets.map((s) => s.side).sort()).toEqual([
        "bottom",
        "end",
        "start",
        "top",
      ]);
      for (const { side, off } of sheets)
        expect(off, `sheet ${side}`).toBeLessThanOrEqual(1);
    });
  }

  for (const [width, height] of [
    [390, 844],
    [390, 420],
    [1440, 900],
    [1440, 420],
  ] as const) {
    test(`the X of a ConfirmDialog sits on its badge's line at ${width} x ${height}`, async ({
      page,
    }) => {
      await open(page, storyUrl(CONFIRM), width, height);
      await page.getByRole("button", { name: "Delete invoice…" }).click();
      const surface = page.locator(SURFACE);
      if (height < 480) await expect(surface).toHaveAttribute("data-short", "");
      const [badge, x] = [
        (await surface
          .locator('[data-slot="confirm-dialog-badge"]')
          .boundingBox())!,
        (await surface
          .locator('[data-slot="dialog-close-anchor"] button')
          .boundingBox())!,
      ];
      expect(
        Math.abs(x.y + x.height / 2 - (badge.y + badge.height / 2)),
      ).toBeLessThanOrEqual(1);
    });
  }

  test("a surface as tall as the screen keeps its title and its X clear of the status bar", async ({
    page,
  }) => {
    const STATUS_BAR = 59;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", {
      insets: { top: STATUS_BAR, bottom: 34, left: 0, right: 0 },
    });
    for (const [part, story, pick] of [
      ["dialog", PRESENTATIONS, '[data-presentation="fullscreen"]'],
      ["sheet", SHEET_SIDES, '[data-side="start"]'],
      ["sheet", SHEET_SIDES, '[data-side="end"]'],
      ["sheet", SHEET_SIDES, '[data-side="top"]'],
    ] as const) {
      await open(page, storyUrl(story), 390, 900);
      const surface = page.locator(`[data-slot="${part}-content"]${pick}`);
      await expect(surface).toHaveCount(1);
      // The frame stands somewhere on the page: measure from its own top.
      const top = (await surface.boundingBox())!.y;
      const title = (await surface
        .locator(`[data-slot="${part}-title"]`)
        .boundingBox())!;
      const x = (await surface
        .locator(`[data-slot="${part}-close-anchor"] button`)
        .boundingBox())!;
      expect(title.y - top, `${part} ${pick}: title`).toBeGreaterThanOrEqual(
        STATUS_BAR,
      );
      expect(x.y - top, `${part} ${pick}: X`).toBeGreaterThanOrEqual(
        STATUS_BAR - 0.5,
      );
    }
    for (const part of ["dialog", "sheet"] as const) {
      await open(
        page,
        storyUrl(part === "dialog" ? PRESENTATIONS : SHEET_SIDES),
        390,
        900,
      );
      await expect(
        page.locator(`[data-slot="${part}-content"]`).first(),
      ).toBeVisible();
      for (const { side, look, off } of await offLine(page, part))
        expect(off, `${part} ${side ?? look}`).toBeLessThanOrEqual(1);
    }
  });
});

test.describe("Dialog with the software keyboard up", () => {
  test("the docked footer lies inside the visual viewport at 390", async ({
    page,
  }) => {
    const KEYBOARD = 336;
    await openKeyboard(page, KEYBOARD);
    await open(page, storyUrl(PLAYGROUND), 390, 844);
    await page.getByRole("button", { name: "Create customer" }).click();
    const surface = page.locator(SURFACE);
    await expect(surface).toHaveAttribute("data-presentation", "docked");
    await expect(surface).toHaveAttribute("data-keyboard", "");
    // Past the arrival.
    await page.waitForTimeout(600);
    const footer = (await surface
      .locator('[data-slot="dialog-footer"]')
      .boundingBox())!;
    expect(footer.y).toBeGreaterThanOrEqual(0);
    expect(footer.y + footer.height).toBeLessThanOrEqual(844 - KEYBOARD + 0.5);
  });
});

test("a dialog closed while it rises leaves on the exit's timing", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // Every animation runs at a tenth of its speed, so a busy machine that
  // skips frames still meets the dialog on its way in and on its way out.
  // The durations read below stay the ones the stylesheet gives.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.1 });
  await open(page, storyUrl(PLAYGROUND), 1440, 900);
  const surface = page.locator(SURFACE);
  const running = () =>
    surface.evaluateAll((found) =>
      found.flatMap((el) =>
        el.getAnimations().map((a) => ({
          property: (a as CSSTransition).transitionProperty,
          ms: Number(a.effect?.getTiming().duration),
        })),
      ),
    );
  await page.getByRole("button", { name: "Create customer" }).click();
  await expect
    .poll(async () => (await running()).map((a) => a.property))
    .toContain("translate");
  await page.keyboard.press("Escape");
  await expect(surface).toHaveAttribute("data-state", "closed");
  await expect.poll(async () => (await running()).length).toBeGreaterThan(0);
  for (const { property, ms } of await running())
    expect(ms, property).toBeLessThanOrEqual(150);
});

test.describe("Dialog drag to dismiss", () => {
  /** Press the grabber's middle, move `px` down in `steps` moves `pause` ms apart, release. */
  async function pull(page: Page, px: number, steps: number, pause: number) {
    const g = (await page
      .locator('[data-slot="dialog-grabber"]')
      .boundingBox())!;
    const x = g.x + g.width / 2;
    const y = g.y + g.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(x, y + (px * i) / steps);
      if (pause) await page.waitForTimeout(pause);
    }
    await page.mouse.up();
  }

  test("a 40 px pull settles back, a 120 px pull closes with reason drag", async ({
    page,
  }) => {
    await open(page, storyUrl(DRAG), 390, 844);
    await page.getByRole("button", { name: "Filter invoices" }).click();
    const surface = page.locator(SURFACE);
    await expect(surface).toHaveAttribute("data-has-grabber", "");
    await page.waitForTimeout(600);
    const rest = (await surface.boundingBox())!.y;

    // Slowly (0.1 px/ms): below the threshold and no flick.
    await pull(page, 40, 8, 50);
    await page.waitForTimeout(600);
    await expect(surface).toBeVisible();
    expect(
      Math.abs((await surface.boundingBox())!.y - rest),
    ).toBeLessThanOrEqual(1);

    await pull(page, 120, 12, 16);
    await expect(surface).toHaveCount(0);
    await expect(page.locator("[data-drag-dismissals]")).toHaveAttribute(
      "data-drag-dismissals",
      "drag",
    );
  });

  test("the grabber policy none takes the grabber away", async ({ page }) => {
    await open(page, `${storyUrl(DRAG)}&args=grabber:none`, 390, 844);
    await page.getByRole("button", { name: "Filter invoices" }).click();
    await expect(page.locator(SURFACE)).toBeVisible();
    await expect(page.locator('[data-slot="dialog-grabber"]')).toHaveCount(0);
  });
});
