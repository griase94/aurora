/**
 * BottomNav layout and keyboard: the centre action sits exactly on the bar's
 * centre, Tab walks the cells in order with the action in the middle, More
 * toggles aria-expanded through onMore, and under 19rem every label is hidden
 * together.
 */
import { expect, test } from "@playwright/test";
import { apart, column } from "./_helpers/pixels";
import { storyUrl } from "./_helpers/story-url";

const CENTRING = "components-page-frames-bottomnav--centring";
const LOOKS = "components-page-frames-bottomnav--action-looks";
const PLAYGROUND = "components-page-frames-bottomnav--playground";
const MARKS = "components-page-frames-bottomnav--nav-marks";
const RTL = "components-page-frames-bottomnav--rtl";
const STATES = "components-page-frames-bottomnav--states";
const ZOOM = "components-page-frames-bottomnav--zoom";

for (const width of [320, 390]) {
  test(`the action's centre is the bar's centre at ${width} px`, async ({
    page,
  }) => {
    await page.goto(storyUrl(CENTRING), { waitUntil: "load" });
    const frame = page.locator(`[data-bar-frame="centring-${width}"]`);
    const nav = frame.locator('[data-slot="bottom-nav"]');
    const action = frame.locator('[data-slot="bottom-nav-action"]');
    await expect(action).toBeVisible();
    const bar = (await nav.boundingBox())!;
    const box = (await action.boundingBox())!;
    expect(bar.width).toBeCloseTo(width, 0);
    expect(
      Math.abs(box.x + box.width / 2 - (bar.x + bar.width / 2)),
    ).toBeLessThanOrEqual(0.5);
    // The four cells share what is left equally.
    const widths = await frame
      .locator('[data-slot="bottom-nav-cell"]')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
    expect(widths).toHaveLength(4);
    for (const w of widths) {
      expect(Math.abs(w - widths[0])).toBeLessThanOrEqual(0.5);
      expect(w).toBeGreaterThanOrEqual(48);
    }
  });
}

test("the raised action stands 20 px above the bar, centred, whole and at least 44 px", async ({
  page,
}) => {
  await page.goto(storyUrl(LOOKS), { waitUntil: "load" });
  const frame = page.locator('[data-bar-frame="look-raised"]');
  const nav = frame.locator('[data-slot="bottom-nav"]');
  const row = frame.locator('[data-slot="bottom-nav-row"]');
  const button = frame.locator('[data-slot="bottom-nav-action"] > button');
  await expect(button).toBeVisible();
  const bar = (await nav.boundingBox())!;
  const cells = (await row.boundingBox())!;
  const box = (await button.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(
    Math.abs(box.x + box.width / 2 - (bar.x + bar.width / 2)),
  ).toBeLessThanOrEqual(0.5);
  expect(cells.y - box.y).toBeCloseTo(20, 0);
  // Not into the safe area: its bottom edge stays inside the row.
  expect(box.y + box.height).toBeLessThanOrEqual(cells.y + cells.height);
  // Not clipped: its top and bottom edges are the button's own pixels.
  const hits = await page.evaluate(
    ([x, top, bottom]) =>
      [top, bottom].map(
        (y) =>
          !!document
            .elementFromPoint(x!, y!)
            ?.closest('[data-slot="bottom-nav-action"]'),
      ),
    [box.x + box.width / 2, box.y + 2, box.y + box.height - 2],
  );
  expect(hits).toEqual([true, true]);
});

test("every action look dresses the kit's Button, and the hooks win over it", async ({
  page,
}) => {
  await page.goto(storyUrl(LOOKS), { waitUntil: "load" });
  const read = async (look: string) => {
    const frame = page.locator(`[data-bar-frame="look-${look}"]`);
    const button = frame.locator('[data-slot="bottom-nav-action"] > button');
    await expect(button).toBeVisible();
    const row = (await frame
      .locator('[data-slot="bottom-nav-row"]')
      .boundingBox())!;
    const box = (await button.boundingBox())!;
    const style = await button.evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        radius: parseFloat(cs.borderTopLeftRadius),
        image: cs.backgroundImage,
        shadow: cs.boxShadow,
      };
    });
    return { ...style, box, above: row.y - box.y };
  };
  const raised = await read("raised");
  expect([raised.box.width, raised.box.height]).toEqual([56, 56]);
  expect(raised.radius).toBeGreaterThanOrEqual(28);
  expect(raised.image).toContain("gradient");
  // Ring last: the drop falls on it.
  expect(raised.shadow).toMatch(/0px 0px 0px 4px$/);

  const seated = await read("seated");
  expect([seated.box.width, seated.box.height]).toEqual([56, 40]);
  expect(seated.above).toBeCloseTo(-8, 0);
  expect(seated.image).toBe(raised.image);

  const tint = await read("tint");
  expect([tint.box.width, tint.box.height]).toEqual([52, 52]);
  // Its icon stands on the line of the other icons (below), so the button clears the bar a little.
  expect(tint.above).toBeCloseTo(6, 0);
  expect(tint.image).toBe("none");

  const custom = await read("custom");
  expect([custom.box.width, custom.box.height]).toEqual([44, 44]);
  expect(custom.shadow).toBe("none");
  expect(custom.radius).toBeLessThan(22);
});

test("the tint's icon stands on the line of the icons beside it, in the middle of its button", async ({
  page,
}) => {
  await page.goto(storyUrl(LOOKS), { waitUntil: "load" });
  const frame = page.locator('[data-bar-frame="look-tint"]');
  const middle = async (selector: string) => {
    const box = (await frame.locator(selector).first().boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height / 2] as const;
  };
  const button = '[data-slot="bottom-nav-action"] > button';
  const onTheLine = async (what: string) => {
    const [bx, by] = await middle(button);
    const [ix, iy] = await middle(`${button} svg`);
    const [, neighbour] = await middle('[data-slot="bottom-nav-row"] a svg');
    expect(Math.abs(ix - bx), what).toBeLessThanOrEqual(0.5);
    expect(Math.abs(iy - by), what).toBeLessThanOrEqual(0.5);
    expect(Math.abs(iy - neighbour), what).toBeLessThanOrEqual(0.5);
  };
  await onTheLine("as it comes");
  await frame.evaluate((el) =>
    el.style.setProperty("--au-bottom-nav-height", "4.5rem"),
  );
  await onTheLine("in a taller bar");
  // Under 19rem every label leaves and the icons stand in the middle of the row.
  await frame.evaluate((el) => {
    el.style.removeProperty("--au-bottom-nav-height");
    el.style.width = "290px";
  });
  await onTheLine("without labels");
});

test("a hairline parts the bar from the page, and --au-bottom-nav-edge takes it away", async ({
  page,
}) => {
  await page.goto(storyUrl(LOOKS), { waitUntil: "load" });
  const row = page.locator(
    '[data-bar-frame="look-tint"] [data-slot="bottom-nav-row"]',
  );
  await row.scrollIntoViewIfNeeded();
  const box = (await row.boundingBox())!;
  /** How much the bar's first pixels differ from the bar just below, over the first cell. */
  const line = async () => {
    const seen = await column(page, box.x + 24, box.y, 6);
    return Math.max(...seen.slice(0, 3).map((rgb) => apart([rgb], [seen[5]!])));
  };
  expect(await line()).toBeGreaterThan(4);
  await page.addStyleTag({
    content: ":root { --au-bottom-nav-edge: transparent; }",
  });
  expect(await line()).toBeLessThanOrEqual(1);
});

test("Tab walks the cells from the start, the action in the middle", async ({
  page,
}) => {
  await page.goto(storyUrl(PLAYGROUND), { waitUntil: "load" });
  const nav = page.locator('[data-slot="bottom-nav"]');
  await nav.locator("a[href]").first().focus();
  const seen: string[] = [];
  for (let i = 0; i < 5; i++) {
    seen.push(
      await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        return (
          el.getAttribute("data-cell") ??
          (el.closest('[data-slot="bottom-nav-action"]') ? "action" : "?")
        );
      }),
    );
    await page.keyboard.press("Tab");
  }
  expect(seen).toEqual(["dashboard", "jobs", "action", "schedule", "more"]);
});

test("More toggles aria-expanded through onMore", async ({ page }) => {
  await page.goto(storyUrl(PLAYGROUND), { waitUntil: "load" });
  const more = page.locator('[data-slot="bottom-nav"] [data-cell="more"]');
  await expect(more).toHaveAttribute("aria-haspopup", "dialog");
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "false");
});

test("under 19rem every label is hidden together; at 320 px all show", async ({
  page,
}) => {
  await page.goto(storyUrl(STATES), { waitUntil: "load" });
  const labels = (key: string) =>
    page.locator(`[data-bar-frame="${key}"] [data-slot="bottom-nav-label"]`);
  // The story renders after `load`; evaluateAll does not wait for it.
  await expect(labels("narrow").first()).toBeAttached();
  const sizes = async (key: string) =>
    labels(key).evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect().width),
    );
  const narrow = await sizes("narrow");
  expect(narrow.length).toBeGreaterThan(0);
  for (const w of narrow) expect(w).toBeLessThanOrEqual(1);
  const wide = await sizes("edges");
  expect(wide.length).toBeGreaterThan(0);
  for (const w of wide) expect(w).toBeGreaterThan(1);
});

for (const width of [160, 195, 240, 280]) {
  test(`a narrow bar, ${width} px on a zoomed phone: no icon, count or action covers another`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 600, height: 400 });
    await page.goto(storyUrl(ZOOM), { waitUntil: "load" });
    const nav = page.locator('[data-slot="bottom-nav"]');
    await expect(nav.locator('[data-slot="bottom-nav-action"]')).toBeVisible();
    await page
      .locator('[data-bar-frame="zoom"]')
      .evaluate((el, w) => (el.style.inlineSize = `${w}px`), width);
    const seen = await nav.evaluate((el) => {
      const zoom = el.getBoundingClientRect().width / el.clientWidth;
      const span = (part: Element) => {
        const r = part.getBoundingClientRect();
        return { start: r.left / zoom, end: r.right / zoom };
      };
      const button = el.querySelector('[data-slot="bottom-nav-action"] > *')!;
      const pill = el.querySelector(
        '[data-slot="bottom-nav-cell"][data-current] [data-slot="bottom-nav-icon"]',
      )!;
      const p = pill.getBoundingClientRect();
      const dot = pill
        .querySelector('[data-slot="bottom-nav-badge"]')!
        .getBoundingClientRect();
      const radius = Math.min(p.width, p.height) / 2;
      return {
        width: el.clientWidth,
        // The ring that cuts the action out of the bar: the widest outer shadow without a blur.
        ring: Math.max(
          0,
          ...[
            ...getComputedStyle(button).boxShadow.matchAll(
              /0px 0px 0px ([\d.]+)px(?! inset)/g,
            ),
          ].map((m) => Number(m[1])),
        ),
        pill: span(pill),
        button: span(button),
        // How far the dot reaches out of the pill's round end; below 0 it stands inside.
        dotOut:
          (Math.hypot(
            dot.x + dot.width / 2 - (p.right - radius),
            dot.y + dot.height / 2 - (p.y + radius),
          ) +
            dot.width / 2 -
            radius) /
          zoom,
        bar: span(el),
        action: el
          .querySelector('[data-slot="bottom-nav-action"] > *')!
          .getBoundingClientRect(),
        // One entry per cell: its icon and its count or dot together.
        parts: [
          ...el.querySelectorAll(
            '[data-slot="bottom-nav-icon"], [data-slot="bottom-nav-action"]',
          ),
        ].map((part) => {
          const inside =
            part.getAttribute("data-slot") === "bottom-nav-action"
              ? [part.firstElementChild!]
              : [
                  part.querySelector("svg")!,
                  ...part.querySelectorAll('[data-slot="bottom-nav-badge"]'),
                ];
          const all = inside.map(span);
          return {
            start: Math.min(...all.map((s) => s.start)),
            end: Math.max(...all.map((s) => s.end)),
          };
        }),
      };
    });
    expect(seen.width).toBeCloseTo(width, 0);
    expect(seen.action.width / 2).toBeGreaterThanOrEqual(43.5);
    // The ring ends before the current pill, and the dot stands in it.
    expect(seen.ring).toBeGreaterThan(0);
    expect(seen.pill.end).toBeLessThanOrEqual(
      seen.button.start - seen.ring + 0.05,
    );
    if (width < 240) expect(seen.dotOut).toBeLessThanOrEqual(0.05);
    expect(seen.parts).toHaveLength(5);
    const row = seen.parts.toSorted((a, b) => a.start - b.start);
    expect(row[0]!.start).toBeGreaterThanOrEqual(seen.bar.start);
    expect(row.at(-1)!.end).toBeLessThanOrEqual(seen.bar.end + 0.5);
    for (const [i, part] of row.entries())
      if (i > 0) expect(part.start).toBeGreaterThanOrEqual(row[i - 1]!.end);
  });
}

test("the current cell keeps its box with every mark, and only bar draws a line", async ({
  page,
}) => {
  await page.goto(storyUrl(MARKS), { waitUntil: "load" });
  const boxes: number[][] = [];
  for (const mark of ["tint", "ink", "bar"]) {
    const nav = page.locator(
      `[data-bar-frame="mark-${mark}"] [data-slot="bottom-nav"]`,
    );
    await expect(nav).toHaveAttribute("data-nav-mark", mark);
    await expect(nav.locator('[data-slot="bottom-nav-indicator"]')).toHaveCount(
      mark === "bar" ? 1 : 0,
    );
    boxes.push(
      await nav
        .locator('[data-slot="bottom-nav-cell"]')
        .evaluateAll((cells) =>
          cells.map((cell) => cell.getBoundingClientRect().width),
        ),
    );
  }
  expect(boxes[1]).toEqual(boxes[0]);
  expect(boxes[2]).toEqual(boxes[0]);
});

test("under dir=rtl the indicator sits under the current cell", async ({
  page,
}) => {
  await page.goto(`${storyUrl(RTL)}&args=navMark:bar`, { waitUntil: "load" });
  const nav = page.locator('[data-bar-frame="rtl"] [data-slot="bottom-nav"]');
  const indicator = nav.locator('[data-slot="bottom-nav-indicator"]');
  await expect(indicator).toBeVisible();
  const current = (await nav
    .locator('[data-slot="bottom-nav-cell"][data-current]')
    .boundingBox())!;
  // The indicator slides in; wait until it rests under the cell.
  await expect
    .poll(async () => {
      const box = (await indicator.boundingBox())!;
      return Math.abs(box.x + box.width / 2 - (current.x + current.width / 2));
    })
    .toBeLessThanOrEqual(2);
});

// dir="rtl" on the bar itself (not on an ancestor) mirrors the indicator too.
test("with dir=rtl on the bar itself the indicator sits under the current cell", async ({
  page,
}) => {
  await page.goto(`${storyUrl(RTL)}&args=navMark:bar`, { waitUntil: "load" });
  const nav = page.locator('[data-bar-frame="rtl"] [data-slot="bottom-nav"]');
  const indicator = nav.locator('[data-slot="bottom-nav-indicator"]');
  await expect(indicator).toBeVisible();
  await nav.evaluate((el) => {
    el.setAttribute("dir", "rtl");
    el.closest('div[dir="rtl"]:not([data-slot])')?.removeAttribute("dir");
  });
  expect(
    await nav.evaluate((el) => el.parentElement!.closest('[dir="rtl"]')),
  ).toBeNull();
  const current = (await nav
    .locator('[data-slot="bottom-nav-cell"][data-current]')
    .boundingBox())!;
  await expect
    .poll(async () => {
      const box = (await indicator.boundingBox())!;
      return Math.abs(box.x + box.width / 2 - (current.x + current.width / 2));
    })
    .toBeLessThanOrEqual(2);
});
