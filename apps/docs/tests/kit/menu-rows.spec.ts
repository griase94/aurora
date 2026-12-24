/**
 * The rows of a DropdownMenu in a browser: one column for the labels, the
 * corner that follows the menu's, both writing directions, long labels on a
 * narrow phone, the height under a finger, and the contrast of every ink on
 * the ground that is painted under it.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { storyUrl } from "./_helpers/story-url";

const ID = "components-overlays-dropdownmenu";
const MENU = '[role="menu"]';
const ROW = "[data-menu-row]";
const part = (name: string) => `[data-slot="dropdown-menu-item-${name}"]`;
const MARK =
  '[data-slot="dropdown-menu-radio-item-indicator"], [data-slot="dropdown-menu-checkbox-item-indicator"]';

async function open(page: Page, story: string, theme?: "Light" | "Dark") {
  await page.goto(storyUrl(`${ID}--${story}`, theme), { waitUntil: "load" });
  await page.locator(MENU).first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  // The menu is placed once its trigger and its font are measured.
  await expect
    .poll(() =>
      page
        .locator(MENU)
        .first()
        .evaluate((el) => el.getAnimations({ subtree: true }).length),
    )
    .toBe(0);
}

/** Where each row's label starts, from the row's own start edge, in the reading direction. */
const labelStarts = (menu: Locator) =>
  menu.locator(ROW).evaluateAll((rows) =>
    rows.map((row) => {
      const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
      let text = walker.nextNode();
      while (text && !text.textContent!.trim()) text = walker.nextNode();
      const range = document.createRange();
      range.selectNodeContents(text!);
      const [first] = [...range.getClientRects()].filter((r) => r.width > 0);
      const box = row.getBoundingClientRect();
      const rtl = getComputedStyle(row).direction === "rtl";
      return Math.round(
        rtl ? box.right - first!.right : first!.left - box.left,
      );
    }),
  );

test("the labels of a menu share one column, and without an icon there is none", async ({
  page,
}) => {
  await open(page, "lead-column");
  const menus = page.locator(MENU);
  await expect(menus).toHaveCount(3);
  // 10px padding, a 16px icon, an 8px gap.
  expect(new Set(await labelStarts(menus.nth(0)))).toEqual(new Set([34]));
  expect(new Set(await labelStarts(menus.nth(1)))).toEqual(new Set([10]));
  // An icon placed as a child, beside a row with none and one with `icon`.
  expect(new Set(await labelStarts(menus.nth(2)))).toEqual(new Set([34]));

  await open(page, "rows");
  expect(new Set(await labelStarts(menus.first()))).toEqual(new Set([34]));
});

test("the highlight's corner is concentric with the menu's, and a line stands at the rows' padding", async ({
  page,
}) => {
  await open(page, "rows");
  const g = await page
    .locator(MENU)
    .first()
    .evaluate((menu) => {
      const m = menu.getBoundingClientRect();
      const row = menu.querySelector("[data-menu-row]")!;
      const line = menu
        .querySelector('[data-slot="dropdown-menu-separator"]')!
        .getBoundingClientRect();
      const r = row.getBoundingClientRect();
      const corners = [...menu.querySelectorAll("[data-menu-row]")].map((el) =>
        Number.parseFloat(getComputedStyle(el).borderRadius),
      );
      return {
        menu: Number.parseFloat(getComputedStyle(menu).borderRadius),
        inset: r.left - m.left,
        corners: [...new Set(corners)],
        line: [line.left - r.left, r.right - line.right],
      };
    });
  expect(g.menu).toBe(14);
  expect(g.inset).toBe(5);
  expect(g.corners).toEqual([g.menu - g.inset]);
  expect(g.line).toEqual([10, 10]);
});

for (const [story, dir] of [
  ["rows", "ltr"],
  ["rtl", "rtl"],
] as const)
  test(`${dir}: icon at the start, shortcut and state at the end of the row`, async ({
    page,
  }) => {
    await open(page, story);
    const menu = page.locator(MENU).first();
    await expect(menu).toHaveAttribute("dir", dir);
    const ends = await menu.evaluate(
      (el, [lead, keys, mark]) => {
        const rtl = getComputedStyle(el).direction === "rtl";
        const edges = (sel: string) =>
          [...el.querySelectorAll(sel)].map((p) => {
            const row = p.closest("[data-menu-row]")!.getBoundingClientRect();
            const b = p.getBoundingClientRect();
            const left = Math.round(b.left - row.left);
            const right = Math.round(row.right - b.right);
            return rtl
              ? { start: right, end: left }
              : { start: left, end: right };
          });
        return { lead: edges(lead!), keys: edges(keys!), mark: edges(mark!) };
      },
      [part("leading"), part("shortcut"), MARK],
    );
    expect(ends.lead.length).toBeGreaterThan(0);
    expect(ends.keys.length).toBeGreaterThan(0);
    expect(ends.mark.length).toBeGreaterThan(1);
    for (const e of ends.lead) expect(e.start).toBe(10);
    for (const e of [...ends.keys, ...ends.mark]) expect(e.end).toBe(10);
  });

test("with a mouse a row is 36px, and icon and state stand on the label's first line", async ({
  page,
}) => {
  await open(page, "rows");
  const menu = page.locator(MENU).first();
  const edit = menu.locator(ROW).first();
  expect((await edit.boundingBox())!.height).toBe(36);
  await expect(edit.locator(part("shortcut"))).toBeVisible();

  await open(page, "long-labels");
  const rows = await page
    .locator(MENU)
    .first()
    .evaluate(
      (el, sel) =>
        [...el.querySelectorAll("[data-menu-row]")].flatMap((row) => {
          const label = row.querySelector(
            '[data-slot="dropdown-menu-item-label"]',
          );
          if (!label) return [];
          const top = label.getBoundingClientRect().top + 10;
          return [...row.querySelectorAll(sel)].map((p) => {
            const b = p.getBoundingClientRect();
            return Math.abs(b.top + b.height / 2 - top);
          });
        }),
      `${part("leading")}, ${part("shortcut")}, [data-slot="dropdown-menu-checkbox-item-indicator"]`,
    );
  expect(rows.length).toBeGreaterThan(2);
  for (const off of rows) expect(off).toBeLessThanOrEqual(1);
});

test.describe("under a finger", () => {
  test.use({
    viewport: { width: 320, height: 800 },
    hasTouch: true,
    isMobile: true,
  });

  test("long labels wrap inside the menu at 320px, rows are 44px, no shortcut is drawn", async ({
    page,
  }) => {
    await open(page, "long-labels");
    const menu = page.locator(MENU).first();
    const box = (await menu.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
    const rows = await menu.evaluate((el) =>
      [...el.querySelectorAll("[data-menu-row]")].map((row) => {
        const r = row.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(row);
        const lines = [...range.getClientRects()].filter((l) => l.width > 0);
        return {
          height: r.height,
          inside: lines.every(
            (l) => l.left >= r.left && l.right <= r.right + 0.5,
          ),
          cut: row.scrollWidth > row.clientWidth,
        };
      }),
    );
    for (const row of rows) {
      expect(row.height).toBeGreaterThanOrEqual(44);
      expect(row.inside).toBe(true);
      expect(row.cut).toBe(false);
    }
    expect(Math.max(...rows.map((r) => r.height))).toBeGreaterThan(44);
    await expect(menu.locator(part("shortcut"))).toBeHidden();
    // Said all the same: a keyboard may be connected.
    await expect(menu.locator(ROW).first()).toHaveAttribute(
      "aria-keyshortcuts",
      /\+Shift\+M$/,
    );
  });
});

// ── Contrast, on the painted ground ─────────────────────────────────────────
type Rgb = [number, number, number];
const luminance = (c: Rgb) => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: Rgb, b: Rgb) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

/** The pixel in the row's side padding: its fill over the menu, as painted. */
async function ground(page: Page, row: Locator): Promise<Rgb> {
  const b = (await row.boundingBox())!;
  const png = await page.screenshot({
    clip: {
      x: Math.round(b.x + 5),
      y: Math.round(b.y + b.height / 2),
      width: 1,
      height: 1,
    },
  });
  const { data } = await sharp(png)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return [data[0]!, data[1]!, data[2]!];
}

/** The colours of a row's inks and of its box's edge, laid over `under`. */
const inks = (row: Locator, under: Rgb) =>
  row.evaluate((el, ground) => {
    const ctx = document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true })!;
    const paint = (color: string) => {
      ctx.fillStyle = `rgb(${ground.join(" ")})`;
      ctx.fillRect(0, 0, 1, 1);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3) as [
        number,
        number,
        number,
      ];
    };
    const text: Record<string, [number, number, number]> = {};
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode())
      if (n.textContent!.trim())
        text[n.textContent!.trim()] = paint(
          getComputedStyle(n.parentElement!).color,
        );
    const marks: Record<string, [number, number, number]> = {};
    const lead = el.querySelector('[data-slot="dropdown-menu-item-leading"]');
    if (lead) marks["icon"] = paint(getComputedStyle(lead).color);
    const box = el.querySelector(
      '[data-slot="dropdown-menu-checkbox-item-indicator"]',
    );
    if (box?.getAttribute("data-state") === "unchecked")
      marks["empty box"] = paint(getComputedStyle(box).borderTopColor);
    return { text, marks };
  }, under);

for (const theme of ["Light", "Dark"] as const)
  test(`${theme}: every ink reads on the menu, the highlight and the press`, async ({
    page,
  }) => {
    test.slow();
    await open(page, "rows", theme);
    const rows = page.locator(`${MENU} ${ROW}`);
    const measure = async (row: Locator, state: string) => {
      const under = await ground(page, row);
      const { text, marks } = await inks(row, under);
      for (const [what, ink] of Object.entries(text))
        expect
          .soft(ratio(ink, under), `${state}: ${what}`)
          .toBeGreaterThanOrEqual(4.5);
      for (const [what, ink] of Object.entries(marks))
        expect
          .soft(ratio(ink, under), `${state}: ${what}`)
          .toBeGreaterThanOrEqual(3);
      return under;
    };
    for (let i = 0; i < (await rows.count()); i++) {
      const row = rows.nth(i);
      await page.mouse.move(0, 0);
      const rest = await measure(row, "rest");
      await row.hover();
      await expect(row).toHaveAttribute("data-highlighted", "");
      const lit = await measure(row, "highlight");
      await page.mouse.down();
      const pressed = await measure(row, "press");
      expect(lit).not.toEqual(rest);
      // A locked row takes the highlight and no press.
      if ((await row.getAttribute("data-locked")) === null)
        expect(pressed).not.toEqual(lit);
      else expect(pressed).toEqual(lit);
      // Released elsewhere: a press that is not finished does nothing.
      await page.mouse.move(0, 0);
      await page.mouse.up();
    }
  });

test("in a low window the rows dissolve at the edge they go on under", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 240 });
  await page.goto(storyUrl(`${ID}--playground`), { waitUntil: "load" });
  await page.getByRole("button", { name: "Aktionen" }).focus();
  await page.keyboard.press("Enter");
  const menu = page.locator(MENU);
  await expect(menu).toHaveAttribute("data-more", "");
  /** The strips that are there, as "how high / how far from the edge they belong to". */
  const strips = () =>
    menu.evaluate((el) =>
      (["::before", "::after"] as const).map((side) => {
        const style = getComputedStyle(el, side);
        return style.content === "none"
          ? null
          : { height: parseFloat(style.height), ground: style.backgroundColor };
      }),
    );
  const ground = await menu.evaluate(
    (el) => getComputedStyle(el).backgroundColor,
  );
  const [above, below] = await strips();
  expect(above).toBeNull();
  expect(below!.height).toBeGreaterThan(1);
  expect(below!.height).toBeLessThanOrEqual(32);
  expect(below!.ground).toBe(ground);
  const tall = await menu.evaluate((el) => el.scrollHeight);

  await page.keyboard.press("End");
  await expect(menu).not.toHaveAttribute("data-more");
  await expect(menu).toHaveAttribute("data-more-above", "");
  const [top, foot] = await strips();
  expect(top!.height).toBeGreaterThan(1);
  expect(foot).toBeNull();
  // The strips take no room, so nothing moves when one comes or goes.
  expect(await menu.evaluate((el) => el.scrollHeight)).toBe(tall);
});

test("Dark: the fade of a low menu has the menu's own colour", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 240 });
  await page.goto(storyUrl(`${ID}--playground`, "Dark"), { waitUntil: "load" });
  await page.getByRole("button", { name: "Aktionen" }).click();
  const menu = page.locator(MENU);
  await expect(menu).toHaveAttribute("data-more", "");
  await page.mouse.move(700, 100);
  await expect
    .poll(() =>
      menu.evaluate((el) => el.getAnimations({ subtree: true }).length),
    )
    .toBe(0);
  // Beside the rows is the bare menu, on them the strip: one colour, at the edge.
  const box = (await menu.boundingBox())!;
  const png = await page.screenshot({
    clip: {
      x: box.x + 2,
      y: box.y + box.height - 3,
      width: box.width - 4,
      height: 1,
    },
  });
  const { data, info } = await sharp(png)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const at = (x: number) => [
    ...data.subarray(x * info.channels).subarray(0, 3),
  ];
  const bare = at(0);
  const strip = at(Math.round(info.width / 2));
  for (const i of [0, 1, 2])
    expect(Math.abs(bare[i]! - strip[i]!), `${bare} ${strip}`).toBeLessThan(4);
});
