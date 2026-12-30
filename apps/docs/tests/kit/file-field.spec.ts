/**
 * FileField in a browser: what a unit test's DOM cannot tell.
 *
 *  - nothing runs over the page or wraps inside the frame, in English and
 *    German, at 320, 390 and 1280, under a finger and a mouse;
 *  - an empty, a busy and a filled field are equally high, per layout and in
 *    either variant, but for a stack: that grows with its words and buttons;
 *  - the layout follows the field's width and the pointer picks the camera;
 *  - every target under a finger has 44 px;
 *  - a file from the picker and a dropped one are what the form posts;
 *  - a name keeps its direction, large text its words, and without JavaScript
 *    the native control shows.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { finishWebAnimations } from "./_helpers/settle";
import { storyUrl, type KitThemeGlobal } from "./_helpers/story-url";

const PAGE = "components-fields-filefield";
const FINGER = { hasTouch: true, isMobile: true };
/** What only a whole page has; a story is a part of one (as in axe-stories). */
const PAGE_SCOPE_RULES = [
  "landmark-one-main",
  "page-has-heading-one",
  "region",
];
const PDF = {
  name: "receipt-march.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.from("%PDF-1.7"),
};

async function open(
  page: Page,
  story: string,
  theme?: KitThemeGlobal,
  args = "",
) {
  await page.goto(`${storyUrl(`${PAGE}--${story}`, theme)}${args}`, {
    waitUntil: "load",
  });
  await page.locator('[data-slot="file-field"]').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** The playground in the frame of every field. */
const QUIET = "&args=variant:quiet";

/** The input itself: around a file its frame is a group of the same name. */
const inputOf = (page: Page, id: string) =>
  page.locator(`input[type="file"][id$="-${id}"]`);

/** The empty width between a cut name's ellipsis and its ending, at most: one would read as a space. */
const gaps = (page: Page) =>
  page.locator('[data-slot="file-field-name-start"]').evaluateAll((starts) =>
    (starts as HTMLElement[]).flatMap((start) => {
      // The ellipsis alone, where not one letter fits.
      if ("cut" in start.dataset) return [];
      const room = start.getBoundingClientRect().width;
      if (start.scrollWidth <= Math.ceil(room)) return [];
      const pen = document.createElement("canvas").getContext("2d")!;
      const style = getComputedStyle(start);
      pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const range = document.createRange();
      range.setStart(start.firstChild!, 0);
      let shown = 0;
      for (let i = 1; i <= start.textContent!.length; i += 1) {
        range.setEnd(start.firstChild!, i);
        const width =
          range.getBoundingClientRect().width + pen.measureText("…").width;
        if (width <= room) shown = width;
      }
      return room - shown > 1.5
        ? [`${start.textContent}: ${(room - shown).toFixed(1)} px`]
        : [];
    }),
  );

/** Parts that stand on two lines, or reach out of their frame, or lie on one another. */
const broken = (page: Page) =>
  page.locator('[data-slot="file-field-frame"]').evaluateAll((frames) =>
    frames.flatMap((frame) => {
      const out: string[] = [];
      const box = frame.getBoundingClientRect();
      const label =
        frame.closest('[data-slot="field-group"]')?.querySelector("label")
          ?.textContent ?? "";
      const seen = [
        ...frame.querySelectorAll<HTMLElement>(
          "[data-say], [data-slot=file-field-or], [data-slot=file-field-name-line] > span, [data-slot=file-field-facts], button, button > span, [data-slot=file-field-choose-button] > span",
        ),
      ].filter((el) => el.getClientRects().length);
      for (const el of seen) {
        const r = el.getBoundingClientRect();
        const name = `${label} at ${Math.round(box.width)}: "${el.textContent?.trim() || el.ariaLabel}"`;
        if (r.left < box.left - 0.5 || r.right > box.right + 0.5)
          out.push(`${name} reaches out`);
        const range = document.createRange();
        range.selectNodeContents(el);
        const tops = new Set(
          [...range.getClientRects()]
            .filter((c) => c.width > 1 && c.height > 10 && c.height < 30)
            .map((c) => Math.round(c.top / 12)),
        );
        if (!el.querySelector("svg") && tops.size > 1)
          out.push(`${name} wraps`);
        const own = el.dataset;
        if (own["say"] && el.scrollWidth > el.clientWidth + 1 && el.clientWidth)
          out.push(`${name} is cut`);
        // The start of a name may be cut, its ending never.
        if (
          el.matches("[data-slot=file-field-name-line] > span:last-child") &&
          el.previousElementSibling &&
          el.scrollWidth > el.clientWidth + 1
        )
          out.push(`${name} has lost its ending`);
      }
      const words = frame
        .querySelector('[data-slot="file-field-words"]')!
        .getBoundingClientRect();
      for (const act of frame.querySelectorAll(
        "[data-slot=file-field-actions], [data-slot=file-field-mark], [data-slot=file-field-photo], [data-slot=file-field-photo-button], [data-slot=file-field-choose-button]",
      )) {
        const a = act.getBoundingClientRect();
        if (
          a.width &&
          a.left < words.right - 0.5 &&
          a.right > words.left + 0.5 &&
          a.top < words.bottom - 0.5 &&
          a.bottom > words.top + 0.5
        )
          out.push(
            `${label}: ${(act as HTMLElement).dataset["slot"]} on words`,
          );
      }
      const mark = frame
        .querySelector("[data-slot=file-field-mark] svg")
        ?.getBoundingClientRect();
      for (const el of mark
        ? frame.querySelectorAll(
            "button, [data-slot=file-field-choose-button] > span",
          )
        : []) {
        const b = el.getBoundingClientRect();
        if (
          b.width &&
          mark!.left < b.right &&
          mark!.right > b.left &&
          mark!.top < b.bottom &&
          mark!.bottom > b.top
        )
          out.push(`${label}: the mark on "${el.textContent?.trim()}"`);
      }
      return out;
    }),
  );

const pageOverflow = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

for (const [width, finger] of [
  [320, true],
  [390, true],
  [390, false],
  [1280, false],
  [1280, true],
] as const) {
  const pointer = finger ? "finger" : "mouse";
  test.describe(`FileField at ${width} under a ${pointer}`, () => {
    test.use({
      viewport: { width, height: 900 },
      ...(finger ? FINGER : {}),
    });

    for (const story of [
      "widths",
      "states",
      "variants",
      "layouts",
      "in-a-form",
    ])
      test(`${story}: nothing runs out, wraps or is cut`, async ({ page }) => {
        await open(page, story);
        expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
        expect(await broken(page)).toEqual([]);
        await expect.poll(() => gaps(page)).toEqual([]);
      });

    test("equally high empty, busy and filled; read-only is one line", async ({
      page,
    }) => {
      await open(page, "layouts");
      for (const [layout, height] of [
        ["row", 64],
        ["split", 96],
        ["stage", 200],
      ] as const) {
        const heights = await page
          .locator(
            `[data-layout-frame="${layout}"] [data-slot="file-field-frame"]`,
          )
          .evaluateAll((els) =>
            els.map((el) => el.getBoundingClientRect().height),
          );
        expect(heights, layout).toEqual([...Array(5).fill(height), 64]);
      }
      const stack = await page
        .locator('[data-layout-frame="stack"] [data-slot="file-field-frame"]')
        .evaluateAll((els) =>
          els.map((el) => el.getBoundingClientRect().height),
        );
      // Busy and filled; the two empty ones hold their words and buttons.
      expect([stack[1], stack[2], stack[3], stack[5]]).toEqual([
        96, 96, 96, 64,
      ]);
      expect(Math.min(...stack.slice(0, 5))).toBe(96);
    });

    test("a drop zone's buttons fill it, and it names a drop only where one can be made", async ({
      page,
    }) => {
      await open(page, "variants");
      const zone = page.locator(fieldOf("-dropzone-e"));
      const at = await zone.evaluate((el) => {
        const box = (e: Element) => e.getBoundingClientRect();
        const frame = el.querySelector('[data-slot="file-field-frame"]')!;
        const style = getComputedStyle(frame);
        const buttons = [
          ...el.querySelectorAll(
            '[data-slot="file-field-photo-button"] button, [data-slot="file-field-choose-button"] > span',
          ),
        ]
          .map(box)
          .filter((b) => b.width);
        const lines = new Map<number, DOMRect[]>();
        for (const b of buttons)
          lines.set(b.top, [...(lines.get(b.top) ?? []), b]);
        return {
          count: buttons.length,
          heights: buttons.map((b) => b.height),
          uneven: [...lines.values()].map((line) =>
            Math.abs(line[0]!.width - line.at(-1)!.width),
          ),
          // From the frame to the first button of a line, and from the last one to it.
          ends: [...lines.values()].map((line) => [
            Math.round(line[0]!.left - box(frame).left),
            Math.round(box(frame).right - line.at(-1)!.right),
          ]),
          edge: style.borderTopStyle,
          ground: style.backgroundColor,
        };
      });
      expect(at.count).toBe(finger ? 2 : 1);
      expect(Math.min(...at.heights)).toBeGreaterThanOrEqual(finger ? 44 : 40);
      for (const ends of at.ends) expect(ends).toEqual([17, 17]);
      for (const by of at.uneven) expect(by).toBeLessThanOrEqual(0.5);
      expect([at.edge, at.ground]).toEqual(["dashed", "rgba(0, 0, 0, 0)"]);
      await expect(zone.getByText("Drop a file here")).toBeVisible({
        visible: !finger,
      });
      await expect(
        zone.getByText("Image or PDF, up to 10 MB").first(),
      ).toBeVisible();
      // With a file it is a field among fields.
      const filled = page.locator(
        `${fieldOf("-dropzone-f")} [data-slot="file-field-frame"]`,
      );
      await expect(filled).toHaveCSS("border-top-style", "solid");
      // An upright picture stays in its square.
      const [place, picture] = await filled.evaluate((el) =>
        ['[data-slot="file-field-place"]', "img"].map((s) => {
          const r = el.querySelector(s)!.getBoundingClientRect();
          return [r.top, r.width, r.height];
        }),
      );
      expect(picture).toEqual(place);
    });

    if (finger)
      test("every target has 44 px", async ({ page }) => {
        await open(page, "states");
        const small = await page
          .locator(
            '[data-slot="file-field"] :is(button, a, [data-view="empty"] input)',
          )
          .evaluateAll((els) =>
            els.flatMap((el) => {
              if (!el.getClientRects().length) return [];
              // A link's target is its row's start, drawn by its ::after.
              const host = el.matches("a")
                ? el.closest('[data-slot="file-field-main"]')!
                : el;
              const r = host.getBoundingClientRect();
              return r.width < 44 || r.height < 44
                ? [`${el.ariaLabel} ${r.width}×${r.height}`]
                : [];
            }),
          );
        expect(small).toEqual([]);
      });
  });
}

test.describe("the look answers to the field's width and the pointer", () => {
  const parts = async (page: Page) => {
    const field = page.locator('[data-slot="file-field"]').first();
    const flow = await field
      .locator('[data-slot="file-field-main"]')
      .evaluate((el) => getComputedStyle(el).flexDirection);
    return { flow, photo: field.getByRole("button", { name: "Take a photo" }) };
  };

  test.describe("a quiet field on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 }, ...FINGER });
    test("two equal halves: the camera and the picker", async ({ page }) => {
      await open(page, "playground", undefined, QUIET);
      const { flow, photo } = await parts(page);
      expect(flow).toBe("column");
      const half = (await photo.boundingBox())!;
      const other = (await page
        .locator('[data-slot="file-field-main"]')
        .boundingBox())!;
      expect(Math.abs(half.width - other.width)).toBeLessThanOrEqual(1);
      expect(half.height).toBeGreaterThanOrEqual(88);
      await expect(page.getByText("or drop it here")).toBeHidden();
      await expect(page.getByText("Drop a file here")).toBeHidden();
    });

    test("the halves open the camera and the picker", async ({ page }) => {
      await open(page, "playground", undefined, QUIET);
      const input = page.locator('input[type="file"]');
      await input.evaluate((el: HTMLInputElement) => {
        const w = window as unknown as { asked: (string | null)[] };
        w.asked = [];
        el.addEventListener("click", (e) => {
          e.preventDefault();
          w.asked.push(el.getAttribute("capture"));
        });
      });
      await page.getByRole("button", { name: "Take a photo" }).tap();
      const box = (await page
        .locator('[data-slot="file-field-main"]')
        .boundingBox())!;
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      expect(
        await page.evaluate(
          () => (window as unknown as { asked: unknown[] }).asked,
        ),
      ).toEqual(["environment", null]);
    });
  });

  test.describe("a quiet field in a narrow column under a mouse", () => {
    test.use({ viewport: { width: 390, height: 844 } });
    test("says what fits, in the height it has with a file", async ({
      page,
    }) => {
      await open(page, "playground", undefined, QUIET);
      const { flow, photo } = await parts(page);
      expect(flow).toBe("column");
      await expect(photo).toBeHidden();
      await expect(
        page.getByText("Image or PDF, up to 10 MB").first(),
      ).toBeVisible();
      await expect(page.getByText("or drop it here")).toBeHidden();
      await expect(
        page.locator('[data-slot="file-field-frame"]').first(),
      ).toHaveCSS("height", "96px");
    });
  });

  test.describe("a quiet field in a wide column under a mouse", () => {
    test.use({ viewport: { width: 1280, height: 900 } });
    test("one line, no camera", async ({ page }) => {
      await open(page, "playground", undefined, QUIET);
      const { flow, photo } = await parts(page);
      expect(flow).toBe("row");
      await expect(photo).toBeHidden();
    });
  });
});

for (const [width, split, stage] of [
  [390, 72, 174],
  [320, 44, 128],
] as const)
  test.describe(`the place at ${width}`, () => {
    test.use({ viewport: { width, height: 900 }, ...FINGER });
    test("fills the height of its layout", async ({ page }) => {
      await open(page, "layouts");
      for (const [layout, side] of [
        ["stack", split],
        ["row", 44],
        ["split", split],
        ["stage", stage],
      ] as const) {
        const places = page.locator(
          `[data-layout="${layout}"]:not([data-view="empty"], [data-readonly]) [data-slot="file-field-place"]`,
        );
        expect(
          await places.evaluateAll((els) =>
            els.map((el) => {
              const r = el.getBoundingClientRect();
              return [r.width, r.height];
            }),
          ),
          layout,
        ).toEqual(Array(3).fill([side, side]));
      }
    });

    test("an empty stack or split carries its mark in the top corner", async ({
      page,
    }) => {
      await open(page, "layouts");
      for (const layout of ["stack", "split", "stage"]) {
        const at = await page
          .locator(
            `[data-layout="${layout}"][data-invalid] [data-slot="file-field-frame"]`,
          )
          .evaluate((frame) => {
            const box = frame.getBoundingClientRect();
            const mark = frame
              .querySelector('[data-slot="file-field-mark"] svg')!
              .getBoundingClientRect();
            return [mark.width, mark.top - box.top, box.right - mark.right];
          });
        // 12 px inside the frame's 1 px edge; in a stack on the buttons' edge, in the middle of the first line.
        expect(at, layout).toEqual(
          layout === "stack" ? [16, 17, 17] : [16, 13, 13],
        );
      }
    });
  });

/** From the mark to what follows it: the first button, else the frame's edge; and off the middle. */
const markAt = (page: Page, field: string) =>
  page.locator(field).evaluate((el) => {
    const box = (e: Element) => e.getBoundingClientRect();
    const body = el.querySelector('[data-slot="file-field-body"]')!;
    const mark = box(el.querySelector('[data-slot="file-field-mark"] svg')!);
    const next = [
      ...body.querySelectorAll(
        '[data-slot="file-field-actions"] button, [data-slot="file-field-photo-button"] button, [data-slot="file-field-choose-button"] > span',
      ),
    ].find((e) => box(e).width);
    const middle = (r: DOMRect) => (r.top + r.bottom) / 2;
    return {
      before: next ? "button" : "edge",
      gap: Math.round((next ? box(next).left : box(body).right) - mark.right),
      off: Math.round(middle(mark) - middle(next ? box(next) : box(body))),
    };
  });
const fieldOf = (id: string) =>
  `[data-slot="file-field"]:has([id$="${id}"][type="file"])`;

for (const [width, gap] of [
  [320, 0],
  [390, 4],
] as const)
  test.describe(`the mark of a line at ${width}`, () => {
    test.use({ viewport: { width, height: 900 }, ...FINGER });
    test("stands at the end, or before the buttons", async ({ page }) => {
      await open(page, "layouts");
      expect(await markAt(page, fieldOf("-row-n"))).toEqual({
        before: "edge",
        gap: 12,
        off: 0,
      });
      await open(page, "states");
      expect(await markAt(page, fieldOf("-kept"))).toEqual({
        before: "button",
        gap,
        off: 0,
      });
    });
  });

test("the mark of a wide line stands before its button", async ({ page }) => {
  await open(page, "variants");
  expect(await markAt(page, fieldOf("-quiet-n"))).toEqual({
    before: "button",
    gap: 12,
    off: 0,
  });
  await open(page, "in-a-form");
  const ticket = fieldOf("-ticket");
  await inputOf(page, "ticket").setInputFiles(PDF);
  await expect(page.locator(ticket)).toHaveAttribute("data-state", "filled");
  expect(await markAt(page, ticket)).toEqual({
    before: "button",
    gap: 4,
    off: 0,
  });
});

for (const [width, word] of [
  [390, false],
  [1280, true],
] as const)
  test.describe(`replacing at ${width}`, () => {
    test.use({ viewport: { width, height: 900 } });
    test(word ? "says the word" : "is a glyph", async ({ page }) => {
      await open(page, "playground");
      await page.locator('input[type="file"]').setInputFiles(PDF);
      const replace = page.getByRole("button", {
        name: "Replace receipt-march.pdf",
      });
      await expect(replace).toBeVisible();
      await expect(replace.getByText("Replace")).toBeVisible({ visible: word });
      await expect(replace.locator("svg")).toBeVisible({ visible: !word });
      const [a, b] = [
        (await replace.boundingBox())!,
        (await page.getByRole("button", { name: /^Remove/ }).boundingBox())!,
      ];
      expect(a.height).toBe(b.height);
    });
  });

test("read-only wears the look of every read-only field, `plain` too", async ({
  page,
}) => {
  await open(page, "layouts");
  const look = () =>
    page
      .locator('[data-layout="stage"][data-readonly]')
      .evaluate((field: HTMLElement) => {
        const frame = field.querySelector<HTMLElement>(
          '[data-slot="file-field-frame"]',
        )!;
        const probe = document.createElement("i");
        probe.style.cssText =
          "border: 1px solid var(--au-field-edge-readonly); background: var(--au-field-readonly-ground)";
        frame.append(probe);
        const own = getComputedStyle(frame);
        const family = getComputedStyle(probe);
        const out = {
          edge: own.borderTopColor === family.borderTopColor,
          ground: own.backgroundColor === family.backgroundColor,
          line: own.borderTopWidth,
          lock: frame.querySelector("svg.lucide-lock")!.getBoundingClientRect()
            .width,
        };
        probe.remove();
        return out;
      });
  expect(await look()).toEqual({
    edge: true,
    ground: true,
    line: "1px",
    lock: 14,
  });
  await page
    .locator('[data-layout-frame="stage"]')
    .evaluate((el) => el.setAttribute("data-aurora-readonly", "plain"));
  await expect
    .poll(look)
    .toEqual({ edge: true, ground: true, line: "0px", lock: 0 });
});

test("a chosen file and a dropped one are what the form posts", async ({
  page,
}) => {
  await open(page, "in-a-form");
  const posted = () =>
    page.locator("form").evaluate((form: HTMLFormElement) => {
      const data = new FormData(form);
      return ["receipt", "ticket"].map((k) => (data.get(k) as File).name);
    });
  const receipt = inputOf(page, "receipt");
  await receipt.setInputFiles(PDF);
  await expect(
    page.getByRole("button", { name: "Remove receipt-march.pdf" }),
  ).toBeVisible();

  const drag = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(
      new File(["jpg"], "ferry-ticket.jpg", { type: "image/jpeg" }),
    );
    return data;
  });
  const field = page.locator('[data-slot="file-field"]').nth(1);
  const frame = field.locator('[data-slot="file-field-frame"]');
  await frame.dispatchEvent("dragenter", { dataTransfer: drag });
  await expect(field).toHaveAttribute("data-state", "over");
  await frame.dispatchEvent("drop", { dataTransfer: drag });
  await expect(field).toHaveAttribute("data-state", "filled");
  expect(await posted()).toEqual(["receipt-march.pdf", "ferry-ticket.jpg"]);

  // Refused: the file that was there stays, and the group says why.
  await receipt.setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("x"),
  });
  await expect(
    page.getByText("notes.txt is of another type.", { exact: false }).first(),
  ).toBeVisible();
  expect((await posted())[0]).toBe("receipt-march.pdf");

  await page.getByRole("button", { name: "Remove receipt-march.pdf" }).click();
  await expect(receipt).toBeFocused();
  expect((await posted())[0]).toBe("");
});

test("the browser's own validation focuses the field", async ({ page }) => {
  await open(page, "in-a-form");
  const valid = await page
    .locator("form")
    .evaluate((form: HTMLFormElement) => form.reportValidity());
  expect(valid).toBe(false);
  await expect(inputOf(page, "receipt")).toBeFocused();
});

test("a file name keeps its own direction, in either page", async ({
  page,
}) => {
  await open(page, "direction");
  for (const dir of ["ltr", "rtl"])
    for (const name of ["latin", "hebrew"]) {
      const at = await page
        .locator(
          `[data-direction="${dir}"] [data-slot="file-field"]:has([id$="-${dir}-${name}"][type="file"]) [data-slot="file-field-name"]`,
        )
        .evaluate((el) => {
          const box = (e: Element) => e.getBoundingClientRect();
          const line = el.firstElementChild!;
          const [start, end] = [...line.children].map(box);
          return {
            reads:
              start!.right <= end!.left + 1
                ? "from the left"
                : start!.left >= end!.right - 1
                  ? "from the right"
                  : "on itself",
            left: Math.abs(box(line).left - box(el).left) < 1,
            right: Math.abs(box(line).right - box(el).right) < 1,
          };
        });
      const which = `${name} in ${dir}`;
      expect(at.reads, which).toBe(
        name === "latin" ? "from the left" : "from the right",
      );
      expect(dir === "ltr" ? at.left : at.right, which).toBe(true);
    }
});

test("a name is cut the same in a dialog that is still growing", async ({
  page,
}) => {
  const cuts = () =>
    page
      .locator('[data-slot="file-field-name-start"]')
      .evaluateAll((starts) =>
        (starts as HTMLElement[]).map((start) => [
          Math.round(parseFloat(start.style.maxInlineSize) || 0),
          "cut" in start.dataset,
        ]),
      );
  await open(page, "states");
  const still = await cuts();
  expect(still.length).toBeGreaterThan(0);
  await page.addInitScript(() =>
    document.addEventListener("DOMContentLoaded", () => {
      document.getElementById("storybook-root")!.style.transform = "scale(.9)";
    }),
  );
  await open(page, "states");
  await expect.poll(cuts).toEqual(still);
});

test("the ground is every field's, in Dark too, and a disabled tile stands out", async ({
  page,
}) => {
  const ground = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((el) => {
        const { backgroundColor, backgroundClip } = getComputedStyle(el);
        return { backgroundColor, backgroundClip };
      });
  await open(page, "in-a-form", "Dark");
  expect(
    await ground(`${fieldOf("-agreement")} [data-slot="file-field-frame"]`),
  ).toEqual(await ground('[data-slot="input"]'));
  await open(page, "states", "Dark");
  const tile = (id: string) =>
    ground(`${fieldOf(id)} [data-slot="file-field-place"]`);
  expect((await tile("-disabled-filled")).backgroundColor).not.toBe(
    (await tile("-filled")).backgroundColor,
  );
});

test("the button of a disabled field lies flat", async ({ page }) => {
  await open(page, "states");
  const button = page.locator(
    '[data-disabled][data-view="empty"] [data-slot="file-field-choose-button"] > span',
  );
  await expect(button.first()).toHaveCSS("background-image", "none");
  const shadow = await button
    .first()
    .evaluate((el) => getComputedStyle(el).boxShadow);
  expect(
    shadow.replace(/rgba\(0, 0, 0, 0\) 0px 0px 0px 0px(, )?/g, ""),
  ).toMatch(/^(none)?$/);
});

test("a read-only field takes the focus and shows it", async ({ page }) => {
  await open(page, "states");
  await inputOf(page, "readonly-empty").focus();
  await expect(
    page.locator(
      `${fieldOf("-readonly-empty")} [data-slot="file-field-frame"]`,
    ),
  ).toHaveCSS("outline-style", "solid");
});

test("a native disabled fieldset closes it for a drop too", async ({
  page,
}) => {
  await open(page, "playground");
  const field = page.locator('[data-slot="file-field"]');
  await field.evaluate((el) => {
    const set = document.createElement("fieldset");
    set.disabled = true;
    const group = el.closest('[data-slot="field-group"]')!;
    group.replaceWith(set);
    set.append(group);
  });
  const dataTransfer = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(
      new File(["%PDF"], "receipt.pdf", { type: "application/pdf" }),
    );
    return data;
  });
  const frame = field.locator('[data-slot="file-field-frame"]');
  for (const type of ["dragenter", "drop"]) {
    await frame.dispatchEvent(type, { dataTransfer });
    await expect(field).toHaveAttribute("data-state", "empty");
  }
});

for (const width of [320, 390])
  test.describe(`text at 200 % at ${width}`, () => {
    test.use({ viewport: { width, height: 900 }, ...FINGER });
    test("no word of a stack, a split or a stage is cut", async ({ page }) => {
      for (const story of ["widths", "variants", "layouts"]) {
        await open(page, story);
        await page.addStyleTag({
          content: "html { font-size: 200% !important; }",
        });
        const cut = await page
          .locator(
            '[data-slot="file-field"][data-view="empty"]:not([data-layout="row"]) :is([data-slot="file-field-prompt"], [data-slot="file-field-photo"]), [data-layout="stack"][data-view="empty"] :is([data-slot="file-field-allowed"], button, [data-slot="file-field-choose-button"] > span)',
          )
          .evaluateAll((els) =>
            els.flatMap((el) =>
              el.clientWidth &&
              (el.scrollWidth > el.clientWidth + 1 ||
                el.scrollHeight > el.clientHeight + 1)
                ? [`${el.textContent?.trim()} at ${el.clientWidth}`]
                : [],
            ),
          );
        expect(cut, story).toEqual([]);
        // The frame clips what is wider than it: a button has to stay inside.
        const out = await page
          .locator(
            '[data-layout="stack"][data-view="empty"] :is(button, [data-slot="file-field-choose-button"] > span)',
          )
          .evaluateAll((els) =>
            els.flatMap((el) => {
              const r = el.getBoundingClientRect();
              const f = el
                .closest('[data-slot="file-field-frame"]')!
                .getBoundingClientRect();
              return r.width && (r.left < f.left || r.right > f.right)
                ? [`${el.textContent?.trim()} ${r.width} in ${f.width}`]
                : [];
            }),
          );
        expect(out, story).toEqual([]);
      }
    });
  });

for (const deviceScaleFactor of [1, 2])
  test.describe(`a drop zone on a screen of ${deviceScaleFactor}`, () => {
    test.use({ viewport: { width: 390, height: 900 }, deviceScaleFactor });
    test("has the height of its layout, and an edge that is seen", async ({
      page,
    }) => {
      await open(page, "layouts");
      for (const [layout, height] of [
        ["row", 64],
        ["split", 96],
        ["stage", 200],
      ] as const) {
        const empty = page.locator(
          `[data-layout-frame="${layout}"] [data-slot="file-field"][data-view="empty"]`,
        );
        const heights = await empty.evaluateAll((els) =>
          els.map((el) => {
            (el as HTMLElement).dataset["variant"] = "dropzone";
            return el.firstElementChild!.getBoundingClientRect().height;
          }),
        );
        expect(heights, layout).toEqual([height, height]);
      }
      // As firm as the edge of a checkbox, which holds 3:1 in every setting.
      const [edge, checkbox] = await page
        .locator('[data-layout-frame="split"] [data-slot="file-field-frame"]')
        .first()
        .evaluate((frame) => {
          const probe = document.createElement("i");
          probe.style.border = "1px solid var(--au-control-edge)";
          frame.append(probe);
          frame.getAnimations().forEach((a) => a.finish());
          const both = [frame, probe].map(
            (el) => getComputedStyle(el).borderTopColor,
          );
          probe.remove();
          return both;
        });
      expect(edge).toBe(checkbox);
    });
  });

test("in High Contrast a drop zone keeps its dashed edge", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "variants");
  const [edge, ground] = await page
    .locator(`${fieldOf("-dropzone-e")} [data-slot="file-field-frame"]`)
    .evaluate((el) => {
      const style = getComputedStyle(el);
      return [
        `${style.borderTopStyle} ${style.borderTopColor}`,
        getComputedStyle(document.body).backgroundColor,
      ];
    });
  expect(edge).toContain("dashed");
  expect(edge).not.toContain(ground!);
});

test("a button in the head keeps its size when a file is there", async ({
  page,
}) => {
  await open(page, "variants");
  const size = await page.locator(fieldOf("-dropzone-e")).evaluate((el) => {
    const read = (at: Element) => {
      const probe = document.createElement("i");
      probe.style.cssText = "display: block; height: var(--au-control-h-sm)";
      at.append(probe);
      const { height } = probe.getBoundingClientRect();
      probe.remove();
      return height;
    };
    return [
      read(el.querySelector('[data-slot="file-field-frame"]')!),
      read(document.body),
    ];
  });
  expect(size[0]).toBe(size[1]);
});

test("without JavaScript the native control shows, and no dead button", async ({
  page,
  browser,
}) => {
  await open(page, "in-a-form");
  // The story needs script to render: take its page along as plain HTML.
  const html = await page.evaluate(() => {
    const css = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText))
      .join("\n");
    const copy = document.documentElement.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("script, link, style").forEach((el) => el.remove());
    const style = document.createElement("style");
    style.textContent = css;
    copy.querySelector("head")!.append(style);
    return `<!doctype html>${copy.outerHTML}`;
  });
  const context = await browser.newContext({ javaScriptEnabled: false });
  const plain = await context.newPage();
  await plain.setContent(html);
  for (const id of ["receipt", "agreement"]) {
    const input = inputOf(plain, id);
    await expect(input).toHaveCSS("opacity", "1");
    expect((await input.boundingBox())!.height).toBeGreaterThan(16);
  }
  for (const part of ["actions", "choose-button", "photo", "photo-button"])
    for (const el of await plain
      .locator(`[data-slot="file-field-${part}"]`)
      .all())
      await expect(el).toBeHidden();
  await context.close();
});

for (const theme of ["Light", "Dark"] as const)
  for (const story of [
    "states",
    "variants",
    "layouts",
    "direction",
    "in-a-form",
  ])
    test(`${story} passes axe in ${theme}`, async ({ page }) => {
      await open(page, story, theme);
      // A field's error fades in: half-way there its colour is not its own.
      await finishWebAnimations(page, false);
      const results = await new AxeBuilder({ page })
        .disableRules(PAGE_SCOPE_RULES)
        .analyze();
      expect(
        results.violations.map(
          (v) =>
            `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
        ),
      ).toEqual([]);
    });
