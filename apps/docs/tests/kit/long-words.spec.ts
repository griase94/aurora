/**
 * Long words in feedback and the small overlays: one German word of thirty
 * letters and a button or link of forty characters, on a phone 320 px wide, in
 * both writing directions. Nothing stands outside its box, no text outside its
 * button, and the page does not scroll sideways. Then what each part promises
 * beside that: the confirm field fills its row, the compact callout keeps its
 * sentence, the link arrow points along the text, a skeleton has a width in a
 * parent that shrinks, and a popover ends in the room beside its anchor. At the
 * other end, 3440 px: a callout's words keep a readable line and its actions
 * stay with them.
 */
import { expect, test, type Page } from "@playwright/test";
import { measureClipped, measureOverflow } from "./fit/assert";
import { setDirBeforeLoad } from "./fit/sweep";
import { storyUrl } from "./_helpers/story-url";

const CONFIRM = "patterns-confirm--typed";
const POPOVER = "components-overlays-popover--long-words";
const CALLOUT = "components-feedback-callout--long-words";
const WIDE = "components-feedback-callout--full-width";

/** Each story and the boxes nothing may leave. */
const CASES: [story: string, boxes: string][] = [
  [CALLOUT, '[data-slot="callout"]'],
  ["components-feedback-emptystate--long-words", '[data-slot="empty-state"]'],
  ["components-feedback-checklist--long-words", '[data-slot="checklist"]'],
  [
    "components-feedback-errorsummary--long-words",
    '[data-slot="error-summary"]',
  ],
  ["components-feedback-problemflag--long-words", '[data-slot="status-pill"]'],
  [
    "components-feedback-resultbalance--long-words",
    '[data-testid="result-balance"]',
  ],
  [CONFIRM, '[data-slot="dialog-content"]'],
  [POPOVER, "[data-popover-content]"],
];

async function open(page: Page, story: string, width = 320): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(storyUrl(story), { waitUntil: "load" });
  await page.locator("#storybook-root").waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

/** Elements and lines of text that stand outside their box, or a line outside its button or link. */
const outside = (selector: string): string[] => {
  const out: string[] = [];
  const boxes = [...document.querySelectorAll<HTMLElement>(selector)];
  if (boxes.length === 0) out.push(`no ${selector}`);
  const leaves = (r: DOMRect, box: DOMRect) =>
    r.width > 1 && (r.left < box.left - 1 || r.right > box.right + 1);
  for (const box of boxes) {
    const edge = box.getBoundingClientRect();
    for (const el of box.querySelectorAll<HTMLElement>("*"))
      if (leaves(el.getBoundingClientRect(), edge))
        out.push(
          `${el.dataset["slot"] ?? el.tagName} leaves ${box.dataset["slot"]}`,
        );
    const texts = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const node = texts.currentNode;
      const parent = node.parentElement!;
      // Text for screen readers only is cut to a pixel by design.
      if (!node.textContent?.trim() || parent.closest(".sr-only")) continue;
      const control = parent.closest("button, a")?.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const line of range.getClientRects())
        if (leaves(line, edge) || (control && leaves(line, control)))
          out.push(`"${node.textContent.trim().slice(0, 30)}" is cut`);
    }
  }
  return [...new Set(out)];
};

for (const dir of ["ltr", "rtl"] as const) {
  for (const [story, boxes] of CASES) {
    test(`${story} keeps its words at 320, ${dir}`, async ({ page }) => {
      if (dir === "rtl") await setDirBeforeLoad(page, dir);
      await open(page, story);
      await expect(page.locator(boxes).first()).toBeVisible();
      expect([
        ...(await page.evaluate(outside, boxes)),
        ...(await page.evaluate(measureOverflow)),
        ...(await page.evaluate(measureClipped, { allowClip: [] })),
      ]).toEqual([]);
    });
  }

  test(`the callout's link arrow points along the text, ${dir}`, async ({
    page,
  }) => {
    if (dir === "rtl") await setDirBeforeLoad(page, dir);
    // The config asks for less motion, which stops the travel.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await open(page, CALLOUT);
    const button = page.getByTestId("link").getByRole("button");
    const arrow = () =>
      button.evaluate((el) => {
        const { scale, translate } = getComputedStyle(el, "::before");
        return { flip: parseFloat(scale) || 1, travel: parseFloat(translate) };
      });
    const sign = dir === "rtl" ? -1 : 1;
    expect((await arrow()).flip).toBe(sign);
    await button.hover();
    await expect.poll(async () => (await arrow()).travel).toBe(sign * 2);
  });
}

for (const width of [320, 390]) {
  test(`the confirm's field fills its row at ${width}`, async ({ page }) => {
    await open(page, CONFIRM, width);
    const field = page.locator('[data-slot="input"]');
    await expect(field).toBeVisible();
    const [mine, row] = await field.evaluate((el) => [
      el.getBoundingClientRect().width,
      el.parentElement!.getBoundingClientRect().width,
    ]);
    expect(mine).toBeCloseTo(row!, 0);
    // The row itself is as wide as the dialog's content.
    const inside = await page
      .locator('[data-slot="dialog-content"]')
      .evaluate((el) => {
        const { paddingLeft, paddingRight } = getComputedStyle(el);
        return (
          el.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight)
        );
      });
    expect(mine).toBeCloseTo(inside, 0);
  });

  test(`a compact callout keeps 10rem for its sentence at ${width}`, async ({
    page,
  }) => {
    await open(page, CALLOUT, width);
    for (const id of ["compact", "compact-two", "compact-one"]) {
      const { text, sameLine } = await page.getByTestId(id).evaluate((el) => {
        const icon = el.querySelector('[data-slot="callout-icon"]')!;
        const p = el.querySelector("p")!.getBoundingClientRect();
        const i = icon.getBoundingClientRect();
        return {
          text: p.width,
          sameLine: i.top < p.bottom && p.top < i.bottom,
        };
      });
      expect(text, id).toBeGreaterThanOrEqual(160);
      expect(sameLine, `${id}: the icon stands beside its sentence`).toBe(true);
    }
  });
}

test("one short action stays on the compact callout's line at 390", async ({
  page,
}) => {
  await open(page, CALLOUT, 390);
  const one = page.getByTestId("compact-one");
  const text = (await one.locator("p").boundingBox())!;
  const act = (await one.getByRole("button").boundingBox())!;
  expect(act.x).toBeGreaterThanOrEqual(text.x + text.width);
  expect(act.y).toBeLessThan(text.y + text.height);
  // The indent that wrapped actions carry costs nothing here.
  expect(act.x - text.x - text.width).toBeLessThanOrEqual(12);
});

test("in a wide box a compact callout's actions follow the measure of its sentence, not the box's end", async ({
  page,
}) => {
  await open(page, WIDE, 1440);
  const lefts: number[] = [];
  for (const id of ["wide-compact", "wide-compact-two"]) {
    const text = (await page.getByTestId(id).locator("p").boundingBox())!;
    const act = (await page
      .getByTestId(id)
      .getByRole("button")
      .first()
      .boundingBox())!;
    expect(act.y, `${id}: one line`).toBeLessThan(text.y + text.height);
    const gap = act.x - text.x - text.width;
    expect(gap, id).toBeGreaterThanOrEqual(8);
    expect(gap, id).toBeLessThanOrEqual(12);
    lefts.push(act.x);
  }
  expect(lefts[1], "one edge").toBeCloseTo(lefts[0]!, 0);
});

test("two actions of a compact callout that wrap have one width at 320", async ({
  page,
}) => {
  await open(page, CALLOUT, 320);
  const [first, second] = await page
    .getByTestId("compact-two")
    .getByRole("button")
    .evaluateAll((all) => all.map((el) => el.getBoundingClientRect().toJSON()));
  expect(second.top, "they wrap").toBeGreaterThanOrEqual(first.bottom);
  expect(second.left).toBeCloseTo(first.left, 0);
  expect(second.width).toBeCloseTo(first.width, 0);
  const text = (await page
    .getByTestId("compact-two")
    .locator("p")
    .boundingBox())!;
  expect(first.left, "they start with the sentence").toBeCloseTo(text.x, 0);
});

for (const id of ["wide-default", "wide-slim", "wide-compact-two"])
  test(`${id}: two actions fill their lines at 320 and stand at their own width at 820`, async ({
    page,
  }) => {
    const boxes = async (width: number) => {
      await open(page, WIDE, width);
      return page
        .getByTestId(id)
        .getByRole("button")
        .evaluateAll((all) =>
          all.map((el) => el.getBoundingClientRect().toJSON()),
        );
    };
    const [one, two] = await boxes(320);
    expect(two.top, "they wrap").toBeGreaterThanOrEqual(one.bottom);
    expect(two.left).toBeCloseTo(one.left, 0);
    expect(two.width).toBeCloseTo(one.width, 0);
    const [first, second] = await boxes(820);
    expect(second.top, "one line").toBeCloseTo(first.top, 0);
    expect(first.width).toBeLessThan(one.width);
    expect(second.width).toBeLessThan(first.width);
  });

test("an action that leaves a compact callout's sentence too little room stands under it, on its edge", async ({
  page,
}) => {
  await open(page, WIDE, 390);
  const one = page.getByTestId("wide-compact");
  const text = (await one.locator("p").boundingBox())!;
  const act = (await one.getByRole("button").boundingBox())!;
  expect(act.y).toBeGreaterThanOrEqual(text.y + text.height);
  expect(act.x).toBeCloseTo(text.x, 0);
});

test("a word of eleven letters stays whole before a full stop, from 260 to 460 px", async ({
  page,
}) => {
  await open(page, CALLOUT, 820);
  // Chromium counts the full stop: "eingegangen." has twelve characters.
  const broken = await page.getByTestId("default").evaluate((box) => {
    const word = "eingegangen.";
    const text = [...box.querySelectorAll("p, div")]
      .flatMap((el) => [...el.childNodes])
      .find((node) => node.nodeType === 3 && node.textContent!.includes(word))!;
    const range = document.createRange();
    const at = text.textContent!.indexOf(word);
    range.setStart(text, at);
    range.setEnd(text, at + word.length);
    const widths: number[] = [];
    for (let width = 260; width <= 460; width += 4) {
      box.style.width = `${width}px`;
      const tops = [...range.getClientRects()].map((r) => Math.round(r.top));
      if (new Set(tops).size !== 1) widths.push(width);
    }
    return widths;
  });
  expect(broken).toEqual([]);
});

test("a callout hyphenates in every density, and a wrapped link label starts on the text's edge", async ({
  page,
}) => {
  await open(page, CALLOUT);
  for (const id of ["default", "slim", "compact"]) {
    const words = page
      .getByTestId(id)
      .getByText("Zuwendungsbestätigungsformular", { exact: false })
      .first();
    expect(await words.evaluate((el) => getComputedStyle(el).hyphens), id).toBe(
      "auto",
    );
  }
  const label = page.getByTestId("link").getByRole("button");
  const lines = await label.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const rects = [...range.getClientRects()].filter((r) => r.width > 1);
    return rects.map((r) => r.left - el.getBoundingClientRect().left);
  });
  expect(lines.length).toBeGreaterThan(1);
  for (const left of lines) expect(left).toBeLessThanOrEqual(2);
});

test("a skeleton has a width in a parent that shrinks to its content", async ({
  page,
}) => {
  await open(page, "components-feedback-skeleton--shrinking-parents");
  const width = async (id: string) => {
    const frame = page.getByTestId(id).locator('[data-slot="skeleton"]');
    return frame.evaluate((el) => el.getBoundingClientRect().width);
  };
  const row = (await page.getByTestId("flex-item").boundingBox())!.width;
  expect(await width("flex-item")).toBeCloseTo(row, 0);
  expect(await width("inline-flex")).toBeCloseTo(64, 0);
  // The caller's margin and size count.
  expect(await width("margin")).toBeCloseTo(row - 32, 0);
  expect(await width("sized")).toBeCloseTo(96, 0);
});

test("a popover without parts ends in the room beside its anchor and scrolls", async ({
  page,
}) => {
  await open(page, POPOVER);
  const surface = page
    .getByTestId("loose")
    .locator('[data-slot="popover-content"]');
  await surface.scrollIntoViewIfNeeded();
  await expect(surface).toBeVisible();
  const { bottom, end, scrolls } = await surface.evaluate((el) => ({
    bottom: el.getBoundingClientRect().bottom,
    end: el.closest("[data-overlay-scope]")!.getBoundingClientRect().bottom,
    scrolls: el.scrollHeight > el.clientHeight,
  }));
  expect(bottom).toBeLessThanOrEqual(end + 1);
  expect(scrolls).toBe(true);
  // Nothing in it takes focus, so a keyboard scrolls the surface itself.
  await expect(surface).toHaveAttribute("tabindex", "0");
});

test("the fix links of one checklist all stand under their texts, or all beside", async ({
  page,
}) => {
  await open(page, "components-feedback-checklist--states", 1440);
  // The list with two gaps, whose links differ in length.
  const list = page.locator('[data-slot="checklist"]').last();
  const at = (style: string) =>
    list.evaluate((el, css) => {
      const parent = el.parentElement!;
      parent.style.cssText = `max-width: none; ${css}`;
      const below = [...el.querySelectorAll(".ck-fix")].map(
        (a) =>
          a.getBoundingClientRect().top >=
          a.parentElement!.querySelector(".ck-body")!.getBoundingClientRect()
            .bottom,
      );
      return { below, width: el.getBoundingClientRect().width };
    }, style);
  for (const width of [288, 358, 408])
    expect((await at(`width: ${width}px`)).below, `${width}px`).toEqual([
      true,
      true,
    ]);
  for (const width of [450, 600, 640])
    expect((await at(`width: ${width}px`)).below, `${width}px`).toEqual([
      false,
      false,
    ]);
  // As wide as its content: no collapse, no blow-up, still one layout.
  for (const display of ["inline-flex", "table-cell"]) {
    const { below, width } = await at(`display: ${display}`);
    expect(new Set(below).size, display).toBe(1);
    expect(width, display).toBeGreaterThan(200);
    expect(width, display).toBeLessThan(700);
  }
});

test("a long word hyphenates in a flag and in a balance, an email address does not", async ({
  page,
}) => {
  const hyphens = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((el) => getComputedStyle(el).hyphens);
  await open(page, "components-feedback-problemflag--long-words");
  for (const id of ["link-two", "text-two"])
    expect(
      await hyphens(`[data-testid="${id}"] [data-slot="status-pill-label"]`),
      id,
    ).toBe("auto");
  await open(page, "components-feedback-resultbalance--long-words");
  expect(await hyphens('[data-testid="result-balance"] h2')).toBe("auto");
  expect(await hyphens('[data-testid="result-balance"] dt')).toBe("auto");
  expect(await hyphens('[data-testid="result-balance-subtitle"]')).toBe(
    "manual",
  );
});

for (const dir of ["ltr", "rtl"] as const)
  test(`a linked ProblemFlag ends in a chevron, and two lines get a card's corner, ${dir}`, async ({
    page,
  }) => {
    if (dir === "rtl") await setDirBeforeLoad(page, dir);
    await open(page, "components-feedback-problemflag--long-words");
    const pill = (id: string) =>
      page.getByTestId(id).evaluate((el) => {
        const box = el.matches('[data-slot="status-pill"]')
          ? el
          : el.querySelector('[data-slot="status-pill"]')!;
        const r = box.getBoundingClientRect();
        const mark = box.querySelector(".lucide-chevron-right");
        const m = mark?.getBoundingClientRect();
        return {
          height: r.height,
          radius: parseFloat(getComputedStyle(box).borderTopLeftRadius),
          mark: mark && {
            width: m!.width,
            toEnd: Math.min(m!.left - r.left, r.right - m!.right),
            atRight: m!.left - r.left > r.right - m!.right,
            flip: parseFloat(getComputedStyle(mark).scale) || 1,
          },
        };
      });
    for (const id of ["link-one", "text-one"])
      expect((await pill(id)).height, id).toBeCloseTo(28, 0);
    for (const id of ["link-two", "text-two"]) {
      const { height, radius } = await pill(id);
      expect(height, id).toBeGreaterThan(40);
      expect(radius, id).toBeCloseTo(14, 0);
    }
    for (const id of ["text-one", "text-two"])
      expect((await pill(id)).mark, id).toBeNull();
    for (const id of ["link-one", "link-two"]) {
      const mark = (await pill(id)).mark!;
      expect(mark.width, id).toBeCloseTo(14, 0);
      expect(mark.toEnd, id).toBeLessThan(12);
      expect(mark.atRight, id).toBe(dir === "ltr");
      expect(mark.flip, id).toBe(dir === "ltr" ? 1 : -1);
    }
  });

for (const width of [390, 3440])
  test(`a callout without a width keeps its words and actions together at ${width}`, async ({
    page,
  }) => {
    await open(page, WIDE, width);
    const at = (id: string) =>
      page.getByTestId(id).evaluate((el) => {
        const box = el.querySelector('[data-slot="callout"]')!;
        const words =
          box.querySelector('[data-slot="callout-head"] > :last-child') ??
          box.querySelector("p")!;
        const act = box.querySelector('[data-slot="button"]');
        const range = document.createRange();
        if (act) range.selectNodeContents(act);
        const w = words.getBoundingClientRect();
        return {
          box: box.getBoundingClientRect().width,
          room: el.getBoundingClientRect().width,
          words: { left: w.left, right: w.right, width: w.width },
          act: act?.getBoundingClientRect().left ?? 0,
          label: act ? range.getBoundingClientRect().left : 0,
        };
      });
    for (const id of [
      "wide-default",
      "wide-ghost",
      "wide-slim",
      "wide-compact",
      "wide-compact-two",
    ]) {
      const m = await at(id);
      expect(m.box, id).toBeCloseTo(m.room, 0);
      expect(m.words.width, id).toBeLessThan(620);
    }
    const plain = await at("wide-default");
    expect(plain.act).toBeCloseTo(plain.words.left, 0);
    // The label, not its invisible well, stands on the text's edge.
    const ghost = await at("wide-ghost");
    expect(Math.abs(ghost.label - ghost.words.left)).toBeLessThanOrEqual(1);
    if (width > 768) {
      for (const id of ["wide-compact", "wide-compact-two"]) {
        const compact = await at(id);
        expect(compact.act, id).toBeGreaterThanOrEqual(compact.words.right);
        expect(compact.act - compact.words.right, id).toBeLessThan(120);
        // The actions take no room from the sentence.
        expect(compact.words.width, id).toBeCloseTo(plain.words.width, 0);
      }
    }
  });

test.describe("under a finger", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("ErrorSummary's rows are 44 px with a hairline between two of them", async ({
    page,
  }) => {
    await open(page, "components-feedback-errorsummary--playground", 390);
    const rows = await page
      .locator('[data-slot="error-summary"] li')
      .evaluateAll((items) =>
        items.map((li) => ({
          line: parseFloat(getComputedStyle(li).borderTopWidth),
          height: li.querySelector("a")!.getBoundingClientRect().height,
        })),
      );
    expect(rows.map((r) => r.line)).toEqual([0, 1, 1]);
    for (const row of rows) expect(row.height).toBeGreaterThanOrEqual(44);
  });
});
