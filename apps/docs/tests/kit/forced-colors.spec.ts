/**
 * Forced colours (Windows high contrast): focus must stand out from rest.
 *
 * An earlier version shipped an unscoped `outline-hidden` on the Button base and the
 * Tabs trigger. Tailwind writes it as a transparent 2px outline, and forced
 * colours paint every outline in a system colour, so every resting button and
 * tab wore the same frame as the focused one. A string test cannot see that;
 * this reads the computed outline under `forcedColors: "active"`.
 *
 * Focus is reached with the keyboard (Tab), never with `.focus()`, so the
 * browser's own :focus-visible heuristic decides, as it does for a user.
 */
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { storyUrl } from "./_helpers/story-url";

type Outline = { style: string; width: number };

async function open(page: Page, story: string) {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto(storyUrl(story), {
    waitUntil: "load",
  });
  await page.locator("#storybook-root").waitFor();
}

function outlineOf(page: Page, selector: string, index = 0): Promise<Outline> {
  return page
    .locator(selector)
    .nth(index)
    .evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        style: cs.outlineStyle,
        width: Number.parseFloat(cs.outlineWidth),
      };
    });
}

/** Press Tab until the active element matches `selector`; fails after 30. */
async function tabTo(page: Page, selector: string) {
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    const hit = await page.evaluate(
      (sel) => document.activeElement?.matches(sel) ?? false,
      selector,
    );
    if (hit) return;
  }
  throw new Error(`Tab never reached ${selector}`);
}

/** The outline of whatever has keyboard focus right now. */
function activeOutline(page: Page): Promise<Outline> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const cs = getComputedStyle(el);
    return {
      style: cs.outlineStyle,
      width: Number.parseFloat(cs.outlineWidth),
    };
  });
}

test("forced colours: a resting button has no outline, a focused one has a solid one", async ({
  page,
}) => {
  await open(page, "components-actions-button--all-variants");
  const button = '[data-slot="button"]';
  // Style, not width: Chromium reports the initial `medium` (3px) width for
  // an outline whose style is none.
  expect((await outlineOf(page, button)).style).toBe("none");

  await tabTo(page, button);
  const focused = await activeOutline(page);
  expect(focused.style).toBe("solid");
  expect(focused.width).toBeGreaterThanOrEqual(2);
  // The next button, not focused, stays bare: focus is the only frame.
  const rest = await page.evaluate((sel) => {
    const all = [...document.querySelectorAll<HTMLElement>(sel)];
    const other = all.find((el) => el !== document.activeElement);
    return other ? getComputedStyle(other).outlineStyle : "missing";
  }, button);
  expect(rest).toBe("none");
});

test("forced colours: only the focused tab is framed", async ({ page }) => {
  await open(page, "components-choice-tabs--all-variants");
  const tab = '[role="tab"]';
  await tabTo(page, tab);
  const focused = await activeOutline(page);
  expect(focused.style).toBe("solid");
  expect(focused.width).toBeGreaterThanOrEqual(2);

  const framedAtRest = await page.evaluate((sel) => {
    return [...document.querySelectorAll<HTMLElement>(sel)]
      .filter((el) => el !== document.activeElement)
      .filter((el) => getComputedStyle(el).outlineStyle !== "none").length;
  }, tab);
  expect(framedAtRest).toBe(0);

  // The selected tab still reads as selected once focus moves on: forced
  // colours drop the white pill and the pink underline, so both opt out of
  // the forcing and paint the system Highlight colour. Chromium reports the
  // author colour from getComputedStyle even where it paints the forced one,
  // so the opt-out itself is what this can measure.
  const adjust = await page.evaluate(() => {
    const pill = document.querySelector('[data-variant="segmented"]')!;
    const tabs = [...pill.querySelectorAll<HTMLElement>('[role="tab"]')];
    const sel = tabs.find((t) => t.getAttribute("aria-selected") === "true")!;
    const other = tabs.find((t) => t !== sel)!;
    const bar = document.querySelector<HTMLElement>(
      '[data-variant="underline"] [aria-selected="true"] > span[aria-hidden="true"]',
    );
    return {
      selected: getComputedStyle(sel).forcedColorAdjust,
      other: getComputedStyle(other).forcedColorAdjust,
      bar: bar ? getComputedStyle(bar).forcedColorAdjust : "missing",
    };
  });
  expect(adjust).toEqual({ selected: "none", other: "auto", bar: "none" });
});

test("forced colours: a focused select keeps a visible outline", async ({
  page,
}) => {
  await open(page, "components-fields-select--playground");
  await tabTo(page, "select");
  const focused = await activeOutline(page);
  expect(focused.style).toBe("solid");
  expect(focused.width).toBeGreaterThanOrEqual(2);
});

/**
 * The system colour `keyword` resolves to on this page, read off a probe that
 * opts out of the forcing (so the computed value is the keyword's own rgb).
 */
function systemColour(page: Page, keyword: string): Promise<string> {
  return page.evaluate((kw) => {
    const probe = document.createElement("span");
    probe.style.color = kw;
    probe.style.forcedColorAdjust = "none";
    document.body.append(probe);
    const rgb = getComputedStyle(probe).color;
    probe.remove();
    return rgb;
  }, keyword);
}

/**
 * The outline colour of whatever has keyboard focus, once it settles:
 * `transition-colors` animates outline-color from the resting --ring, so a
 * read right after Tab catches the pink start of the fade.
 */
async function activeOutlineColour(page: Page): Promise<string> {
  await page.waitForFunction(
    () => document.activeElement?.getAnimations().length === 0,
  );
  return page.evaluate(
    () => getComputedStyle(document.activeElement as HTMLElement).outlineColor,
  );
}

test("forced colours: the focused selected pill tab outlines in HighlightText, not the pink ring", async ({
  page,
}) => {
  // The selected pill tab opts out of the forcing to paint the Highlight
  // fill; the forced focus outline is CanvasText by default, which can fall
  // under 2:1 on Highlight, so the tab names HighlightText (--focus-forced).
  // Tab lands on the selected tab (roving tabindex), so this is the focus
  // every keyboard user meets.
  await open(page, "components-choice-tabs--all-variants");
  await tabTo(
    page,
    '[data-variant="segmented"] [role="tab"][aria-selected="true"]',
  );
  expect(await activeOutlineColour(page)).toBe(
    await systemColour(page, "HighlightText"),
  );
  expect((await activeOutline(page)).style).toBe("solid");
});

/**
 * The selected state itself survives forced colours.
 *
 * A selected segment painted HighlightText on a transparent background (the
 * indicator variants outranked the forced-colours fill, and the indicator was
 * hidden), so „2026" was white on white; a checked Checkbox painted a Canvas
 * tick on a Canvas box. Each control here opts out of the forcing on its
 * selected part, so getComputedStyle reports the colours it really paints,
 * and the test reads them against the system colours of this page.
 */
test("forced colours: a selected segment paints the Highlight pair, the indicator hides", async ({
  page,
}) => {
  await open(page, "components-choice-segmentedcontrol--all-variants");
  const highlight = await systemColour(page, "Highlight");
  const highlightText = await systemColour(page, "HighlightText");
  const probe = await page.evaluate(() => {
    const on = document.querySelector<HTMLElement>(
      '[data-slot="segmented-control"] [data-state="on"]',
    )!;
    const track = on.closest<HTMLElement>('[data-slot="segmented-control"]')!;
    const indicator = track.querySelector<HTMLElement>(
      '[data-slot="segment-indicator"]',
    )!;
    const cs = getComputedStyle(on);
    return {
      bg: cs.backgroundColor,
      color: cs.color,
      ready: track.dataset.indicator ?? "",
      indicator: getComputedStyle(indicator).display,
    };
  });
  expect(probe.ready).toBe("ready");
  expect(probe.bg).toBe(highlight);
  expect(probe.color).toBe(highlightText);
  expect(probe.indicator).toBe("none");
});

test("forced colours: the selected segmented tab paints the Highlight fill", async ({
  page,
}) => {
  await open(page, "components-choice-tabs--all-variants");
  const highlight = await systemColour(page, "Highlight");
  const bg = await page.evaluate(() => {
    const sel = document.querySelector<HTMLElement>(
      '[data-variant="segmented"] [role="tab"][aria-selected="true"]',
    )!;
    return getComputedStyle(sel).backgroundColor;
  });
  expect(bg).toBe(highlight);
});

test("forced colours: a checked checkbox differs from an unchecked one", async ({
  page,
}) => {
  // States: the first row is at rest (enabled), with one box of each.
  await open(page, "components-choice-checkbox--states");
  const highlight = await systemColour(page, "Highlight");
  const boxes = await page.evaluate(() => {
    const read = (state: string) => {
      const box = document.querySelector<HTMLElement>(
        `[data-slot="checkbox-box"][data-state="${state}"]`,
      );
      return box ? getComputedStyle(box).backgroundColor : "missing";
    };
    return { on: read("checked"), off: read("unchecked") };
  });
  expect(boxes.on).toBe(highlight);
  expect(boxes.off).not.toBe(highlight);
  expect(boxes.off).not.toBe("missing");
});

test("forced colours: the chosen OptionGrid radio is filled and shows its core", async ({
  page,
}) => {
  await open(page, "components-choice-optiongrid--all-variants");
  const highlight = await systemColour(page, "Highlight");
  const highlightText = await systemColour(page, "HighlightText");
  const mark = await page.evaluate(() => {
    const input = document.querySelector<HTMLInputElement>(
      'input[type="radio"]:checked',
    )!;
    const circle = input
      .closest("label")!
      .querySelector<HTMLElement>('[data-slot="option-radio"]')!;
    const core = getComputedStyle(circle, "::after");
    return {
      fill: getComputedStyle(circle).backgroundColor,
      opacity: core.opacity,
      core: core.backgroundColor,
    };
  });
  expect(mark.fill).toBe(highlight);
  expect(mark.opacity).toBe("1");
  expect(mark.core).toBe(highlightText);
});

test("forced colours: the Combobox's active option and its list keep a cue", async ({
  page,
}) => {
  // The listbox is driven by aria-activedescendant, so the active row is the
  // only focus cue a keyboard user has; forced colours repainted bg-muted as
  // Canvas and dropped the popover's shadow, its only edge.
  await open(page, "components-fields-combobox--playground");
  await tabTo(page, '[data-slot="combobox-trigger"]');
  await page.keyboard.press("Enter");
  await page.locator('[data-slot="combobox-content"]').waitFor();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  const result = await page.evaluate(() => {
    const active = document.querySelector<HTMLElement>(
      '[data-slot="combobox-item"][data-active]',
    )!;
    const other = document.querySelector<HTMLElement>(
      '[data-slot="combobox-item"]:not([data-active])',
    )!;
    return {
      activeAdjust: getComputedStyle(active).forcedColorAdjust,
      activeBg: getComputedStyle(active).backgroundColor,
      otherBg: getComputedStyle(other).backgroundColor,
    };
  });
  expect(result.activeAdjust).toBe("none");
  expect(result.activeBg).not.toBe(result.otherBg);
  const list = await outlineOf(page, '[data-slot="combobox-content"]');
  expect(list.style).toBe("solid");
  expect(list.width).toBeGreaterThanOrEqual(1);
});

test("forced colours: the calendar tells the selected day and today from the rest", async ({
  page,
}) => {
  // Forced colours replace fills and edges, and a transparent border is still
  // painted: every day became the same outlined box, the selected one and
  // today included, and the popover lost its only edge.
  await open(page, "components-fields-datefield--playground");
  await page.getByTestId("date-field-trigger").click();
  await page.getByTestId("date-field-popover").waitFor();
  await page
    .locator('[data-testid^="date-calendar-day-"][data-selected]')
    .waitFor();
  const result = await page.evaluate(() => {
    const days = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-testid^="date-calendar-day-"]:not([data-outside-month])',
      ),
    ];
    const selected = days.find((d) => d.hasAttribute("data-selected"))!;
    const plain = days.find(
      (d) =>
        !d.hasAttribute("data-selected") && !d.hasAttribute("data-cal-today"),
    )!;
    const today = days.find(
      (d) =>
        d.hasAttribute("data-cal-today") && !d.hasAttribute("data-selected"),
    );
    const cs = (el: HTMLElement) => getComputedStyle(el);
    return {
      selectedBg: cs(selected).backgroundColor,
      plainBg: cs(plain).backgroundColor,
      plainBorder: cs(plain).borderTopColor,
      todayBorder: today ? cs(today).borderTopColor : null,
    };
  });
  expect(result.selectedBg).not.toBe(result.plainBg);
  // A resting day's edge is the ground it sits on, so no box is drawn.
  expect(result.plainBorder).toBe(result.plainBg);
  if (result.todayBorder)
    expect(result.todayBorder).not.toBe(result.plainBorder);
  const popover = await outlineOf(page, '[data-testid="date-field-popover"]');
  expect(popover.style).toBe("solid");
  expect(popover.width).toBeGreaterThanOrEqual(1);
});

// The shadow that draws a tooltip's edge is dropped there.
test("forced colours: an open tooltip keeps an edge", async ({ page }) => {
  await open(page, "components-overlays-tooltip--states");
  const bubble = '[data-slot="tooltip-content"]';
  await page.locator(bubble).first().waitFor();
  const edge = await outlineOf(page, bubble);
  expect(edge.style).toBe("solid");
  expect(edge.width).toBeGreaterThanOrEqual(1);
});

// Forced colours paint every --ink-500 as CanvasText, so a
// disabled menu item read as enabled. Both item slots that can be disabled
// (the plain item and the radio item of a sort or filter menu) take GrayText.
test("forced colours: disabled menu items, plain and radio, read GrayText", async ({
  page,
}) => {
  await open(page, "components-overlays-dropdownmenu--states");
  const item = page.locator('[data-slot="dropdown-menu-item"][data-locked]');
  await item.first().waitFor();
  const colours = await page.evaluate(() => {
    const plain = document.querySelector<HTMLElement>(
      '[data-slot="dropdown-menu-item"][data-locked]',
    )!;
    const radio = plain.cloneNode(true) as HTMLElement;
    radio.setAttribute("data-slot", "dropdown-menu-radio-item");
    plain.after(radio);
    const enabled = document.querySelector<HTMLElement>(
      '[data-slot="dropdown-menu-item"]:not([data-locked])',
    )!;
    const c = (el: Element) => getComputedStyle(el).color;
    return {
      plain: c(plain),
      reason: c(plain.querySelector(".text-meta")!),
      radio: c(radio),
      enabled: c(enabled),
    };
  });
  const gray = await systemColour(page, "GrayText");
  expect(colours.plain).toBe(gray);
  expect(colours.reason).toBe(gray);
  expect(colours.radio).toBe(gray);
  expect(colours.enabled).not.toBe(gray);
});

// Reflow in forced colours (WCAG 1.4.10): Storybook's ArgTypes table lost
// its clip, and the controls it positions absolutely inside it (an sr-only
// input and legend, the expander chevron) pushed 48 docs pages to 624px at
// 390. docs-390.spec.ts sweeps every page at 390; these are the tables with
// the most rows, at the 320 floor as well.
for (const id of [
  "components-actions-button--docs",
  "components-choice-tabs--docs",
  "components-feedback-toast--docs",
  "components-fields-label--docs",
]) {
  for (const width of [320, 390]) {
    test(`forced colours: ${id} reflows at ${width}`, async ({ page }) => {
      await page.emulateMedia({ forcedColors: "active" });
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/iframe.html?viewMode=docs&id=${id}`, {
        waitUntil: "load",
      });
      await page.waitForSelector("#storybook-docs .docblock-argstable", {
        timeout: 15_000,
      });
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    });
  }
}

test("forced colours: an open dialog keeps an edge, and its footer draws no line at rest", async ({
  page,
}) => {
  // Shadows are dropped in forced colours, so the dialog's edge is its
  // transparent outline, which the system paints (the
  // dialog had no edge at all, and the footer's transparent border became a
  // permanent line).
  await open(page, "components-overlays-confirmdialog--states");
  await page.locator('[data-slot="dialog-content"]').first().waitFor();
  const dialog = await outlineOf(page, '[data-slot="dialog-content"]');
  expect(dialog.style).toBe("solid");
  expect(dialog.width).toBeGreaterThanOrEqual(1);
  const footerBorder = await page
    .locator('[data-slot="dialog-footer"]')
    .first()
    .evaluate((el) => Number.parseFloat(getComputedStyle(el).borderTopWidth));
  expect(footerBorder).toBe(0);
});

test("forced colours: the Dialog story's open surface keeps an edge", async ({
  page,
}) => {
  await open(page, "components-overlays-dialog--playground");
  await page.getByRole("button", { name: "Create customer" }).click();
  await page.locator('[data-slot="dialog-content"]').first().waitFor();
  const dialog = await outlineOf(page, '[data-slot="dialog-content"]');
  expect(dialog.style).toBe("solid");
  expect(dialog.width).toBeGreaterThanOrEqual(1);
});

/**
 * The edge must run unbroken past the sticky footer: the
 * inset outline painted under the footer's ground, so the sides stopped where
 * the footer began. Sample the 1px column just outside the dialog's left edge
 * (the outline sits outside the box now) through the footer's height: every
 * pixel is the system's CanvasText, none is the Canvas behind.
 */
for (const id of [
  "components-overlays-confirmdialog--states",
  "components-overlays-sheet--states",
]) {
  test(`forced colours: ${id} keeps its side edge through the footer`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await open(page, id);
    const surfaceSel = id.includes("sheet")
      ? '[data-slot="sheet-content"][data-side="start"]'
      : '[data-slot="dialog-content"]';
    const surface = page.locator(surfaceSel).first();
    await surface.waitFor();
    await page.waitForTimeout(400);
    const footerSel = id.includes("sheet")
      ? '[data-slot="sheet-footer"]'
      : '[data-slot="dialog-footer"]';
    const box = await surface.evaluate((el, footerSel) => {
      const s = el.getBoundingClientRect();
      const f = el.querySelector(footerSel)!.getBoundingClientRect();
      // The edge facing the page: a start sheet's right side (the page is
      // left to right), a dialog's left.
      const right = el.getAttribute("data-side") === "start";
      // Stop above the bottom corner, where the outline follows the radius.
      const cs = getComputedStyle(el);
      const radius =
        Number.parseFloat(
          right ? cs.borderBottomRightRadius : cs.borderBottomLeftRadius,
        ) || 0;
      return {
        x: right ? s.right : s.left - 1,
        top: f.top + 2,
        height: f.height - radius - 4,
      };
    }, footerSel);
    const png = await page.screenshot({
      clip: {
        x: Math.round(box.x),
        y: Math.round(box.top),
        width: 1,
        height: Math.round(box.height),
      },
    });
    const { data, info } = await sharp(png)
      .raw()
      .toBuffer({ resolveWithObject: true });
    const text = await systemColour(page, "CanvasText");
    const [tr, tg, tb] = text.match(/\d+/g)!.map(Number);
    let off = 0;
    for (let i = 0; i < data.length; i += info.channels) {
      const d =
        Math.abs(data[i]! - tr!) +
        Math.abs(data[i + 1]! - tg!) +
        Math.abs(data[i + 2]! - tb!);
      if (d > 60) off++;
    }
    expect(
      off,
      `${off} of ${info.height} px of the edge are not CanvasText`,
    ).toBe(0);
  });
}

test("forced colours: a disabled menu item paints GrayText, not the enabled ink", async ({
  page,
}) => {
  await open(page, "components-overlays-dropdownmenu--states");
  const item = page
    .locator('[data-slot="dropdown-menu-item"][data-locked]')
    .first();
  await item.waitFor();
  expect(await item.evaluate((el) => getComputedStyle(el).color)).toBe(
    await systemColour(page, "GrayText"),
  );
});

// Every fill becomes the same system outline, so the act kept
// only its order and label to tell it from Abbrechen. The filled acts keep a
// 2px edge there; ghost and secondary keep 1px.
test("forced colours: the act keeps a heavier edge than Abbrechen", async ({
  page,
}) => {
  await open(page, "components-actions-button--all-variants");
  const widths = await page.evaluate(() => {
    const out: Record<string, string> = {};
    for (const v of ["primary", "critical", "success", "ghost", "secondary"]) {
      const el = document.querySelector<HTMLElement>(
        `[data-slot="button"][data-look="${v}"]:not(:disabled):not([aria-disabled="true"])`,
      );
      if (el) out[v] = getComputedStyle(el).borderTopWidth;
    }
    return out;
  });
  expect(widths.primary).toBe("2px");
  expect(widths.critical).toBe("2px");
  expect(widths.success).toBe("2px");
  expect(widths.ghost).toBe("1px");
  expect(widths.secondary).toBe("1px");
});

// The shell draws the one focus outline of a smart
// field. The input's own forced outline (app.css, important in the base
// layer) drew a second box inside it, cutting off the status mark.
test("forced colours: a focused smart input draws no box of its own; its shell does", async ({
  page,
}) => {
  await open(page, "components-fields-smartfield--playground");
  await tabTo(page, ".smart-input");
  expect((await activeOutline(page)).style).toBe("none");
  const shell = await page.evaluate(() => {
    const el = document.activeElement!.closest<HTMLElement>(
      "[data-slot=smart-shell]",
    )!;
    return getComputedStyle(el).outlineStyle;
  });
  expect(shell).toBe("solid");
});

// A chip's boundary is a 6 % ink fill, which forced colours
// strip; the chips and the × keep a system edge there.
test("forced colours: a smart field's chips and × keep a button edge", async ({
  page,
}) => {
  await open(page, "components-fields-emailfield--moments");
  const chip = page.locator(".smart-chip").first();
  await chip.waitFor();
  const edges = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".smart-chip, .smart-chip-x")]
      .slice(0, 6)
      .map(
        (el) =>
          `${getComputedStyle(el).borderTopStyle} ${getComputedStyle(el).borderTopWidth}`,
      ),
  );
  expect(edges.length).toBeGreaterThan(0);
  for (const e of edges) expect(e).toBe("solid 1px");
});

// Forced-color-adjust is inherited, so the check's bloom
// fill survived on Canvas and swallowed its tick.
test("forced colours: the check of a paired date is a CanvasText tick on Canvas", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "components-fields-datefield--pair-fit");
  const first = page.locator("[data-status-at=badge] input").first();
  await first.click();
  await first.press("ControlOrMeta+a");
  await page.keyboard.type("1.10.2026", { delay: 30 });
  const check = page
    .locator("[data-status-at=badge] .smart-status[data-s=check] .smart-check")
    .first();
  await expect(check).toBeVisible();
  const look = await check.evaluate((el) => {
    const cs = getComputedStyle(el);
    const probe = document.createElement("span");
    probe.style.cssText = "background: Canvas; color: CanvasText";
    document.body.append(probe);
    const sys = getComputedStyle(probe);
    const want = { bg: sys.backgroundColor, ink: sys.color };
    probe.remove();
    return { bg: cs.backgroundColor, ink: cs.color, want };
  });
  expect(look.bg).toBe(look.want.bg);
  expect(look.ink).toBe(look.want.ink);
});

// The AppShell's bars are opaque and edgeless; forced colours drop that
// fill, so each keeps a CanvasText edge toward the page.
test("forced colours: the AppShell top bar and the BottomNav bar keep an edge", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "components-page-frames-appshell--overview");
  await page.locator('[data-slot="bottom-nav"]').waitFor();
  const edges = await page.evaluate(() => {
    const cs = (sel: string) => getComputedStyle(document.querySelector(sel)!);
    const top = cs('[data-slot="app-shell-topbar"]');
    const bar = cs('[data-slot="bottom-nav"]');
    return {
      top: `${top.borderBottomStyle} ${top.borderBottomWidth}`,
      bar: `${bar.borderTopStyle} ${bar.borderTopWidth}`,
    };
  });
  expect(edges).toEqual({ top: "solid 1px", bar: "solid 1px" });
});
