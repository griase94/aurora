/**
 * The list query's focus paths in a real Chromium. happy-dom fires
 * no `blur` on removal and has no layout, so these four can only be proven
 * here: the Tab out of a facet popover, the sheet's focus on open, the phone
 * search's way out, and the two focus rescues when a focused button goes.
 *
 * Runs in the desktop `chromium` project; phone checks set their viewport.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl, type KitThemeGlobal } from "./_helpers/story-url";

const story = (id: string, theme?: KitThemeGlobal) =>
  storyUrl(`components-data-display-list-query-${id}`, theme);

async function open(page: Page, id: string) {
  await page.goto(story(id), { waitUntil: "load" });
  await page.waitForSelector("#storybook-root > *");
}

/**
 * The popover is visible before it holds the focus: FacetPopover moves focus
 * in once the facet's body chunk has loaded (`focusOnOpen`). A key pressed
 * in between leaves from the trigger, and the popover stays open (app#803).
 */
async function focusedInside(dialog: import("@playwright/test").Locator) {
  await expect(dialog).toBeVisible();
  await expect
    .poll(() => dialog.evaluate((el) => el.contains(document.activeElement)))
    .toBe(true);
}

const active = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    return {
      tag: el?.tagName,
      testid: el?.dataset.testid ?? null,
      slot: el?.dataset.slot ?? null,
    };
  });

test("Tab past a facet popover's last control closes it and walks on in the row", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "queryrow--filtered");
  const trigger = page.getByTestId("list-query-trigger-mitglied");
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByTestId("list-query-popover-mitglied");
  await focusedInside(dialog);
  // Walk forward until focus leaves the popover; it must land in the row.
  // Stop at the press that takes focus out, not when the popover has gone:
  // it fades out first, and a Tab pressed meanwhile walked focus on past the
  // row (app#803).
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    // Read without waiting: once the popover is gone (no fade under reduced
    // motion), a locator call would wait for it until the test times out.
    const inside = await page.evaluate(
      () =>
        document
          .querySelector('[data-testid="list-query-popover-mitglied"]')
          ?.contains(document.activeElement) ?? false,
    );
    if (!inside) break;
  }
  await expect(dialog).toHaveCount(0);
  const at = await active(page);
  expect(at.tag).not.toBe("BODY");
  const inRow = await page.evaluate(
    () => !!document.activeElement?.closest('[data-testid="list-query-row"]'),
  );
  expect(inRow).toBe(true);
});

test("Shift+Tab from the popover's first stop returns to its trigger", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "queryrow--filtered");
  const trigger = page.getByTestId("list-query-trigger-mitglied");
  await trigger.focus();
  await page.keyboard.press("Enter");
  await focusedInside(page.getByTestId("list-query-popover-mitglied"));
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByTestId("list-query-popover-mitglied")).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test.describe("phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("a tapped Filter button opens the sheet with no focus ring inside", async ({
    page,
  }) => {
    await open(page, "queryrow--filtered");
    await page.getByTestId("list-query-filter-button").tap();
    const sheet = page.getByTestId("list-query-sheet");
    await expect(sheet).toBeVisible();
    await page.waitForTimeout(400);
    const ring = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      return {
        role: el.getAttribute("role"),
        visible:
          el.matches(":focus-visible") && el.getAttribute("role") !== "dialog",
      };
    });
    expect(ring.role).toBe("dialog");
    expect(ring.visible).toBe(false);
  });

  test("the sheet's footer stands on the sheet's own surface (Light and Dark)", async ({
    page,
  }) => {
    for (const theme of ["Light", "Dark"] as const) {
      await page.goto(story("queryrow--filtered", theme), {
        waitUntil: "load",
      });
      await page.waitForSelector("#storybook-root > *");
      await page.getByTestId("list-query-filter-button").tap();
      const foot = page.locator('[data-slot="sheet-foot"]');
      await expect(foot).toBeVisible();
      const colours = await foot.evaluate((el) => ({
        foot: getComputedStyle(el).backgroundColor,
        sheet: getComputedStyle(el.closest('[role="dialog"]')!).backgroundColor,
      }));
      // No fill of its own: the sheet's surface shows through.
      expect(colours.foot).toBe("rgba(0, 0, 0, 0)");
      expect(colours.sheet).not.toBe("rgba(0, 0, 0, 0)");
    }
  });

  test("leaving the phone search hands focus back to its button", async ({
    page,
  }) => {
    await open(page, "queryrow--playground");
    await page.getByTestId("list-head-search").tap();
    const input = page.getByTestId("list-head-search-input");
    await expect(input).toBeFocused();
    await input.fill("mue");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("list-head-search")).toBeFocused();
  });
});

test("the last „Weitere“ step hands focus to the end line, not the page", async ({
  page,
}) => {
  await open(page, "listcontinuation--last-step");
  const more = page.getByTestId("list-query-more");
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("list-query-end")).toBeFocused();
});

test("on a query list one box owns „all“, and clearing keeps focus on it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "queryrow--selection-all");
  // No second control with the same result beside the box.
  await expect(page.getByTestId("list-query-select-clear")).toHaveCount(0);
  await expect(page.getByTestId("list-query-select-all-matching")).toHaveCount(
    0,
  );
  const box = page.getByTestId("members-bulk-all-open");
  await expect(box).toBeChecked();
  await expect(box.locator("xpath=ancestor::label")).toContainText(
    /All [\d,]+ results/,
  );
  const barH = () =>
    page
      .getByTestId("selection-bar")
      .evaluate((b) => Math.round(b.getBoundingClientRect().height));
  const before = await barH();
  await box.focus();
  await page.keyboard.press("Space");
  await expect(box).not.toBeChecked();
  await expect(box).toBeFocused();
  // The status-form announcer never joins the bar's flow: the bar keeps
  // its height on the press.
  expect(await barH()).toBe(before);
  await page.keyboard.press("Space");
  await expect(box).toBeChecked();
  expect(await barH()).toBe(before);
  // Everything selected: the bar says the sum, the ResultLine does not
  // say it again a line below.
  await expect(page.getByTestId("members-bulk-count")).toContainText("€");
  await expect(page.getByTestId("list-query-sum")).toHaveCount(0);
});

test("the error callout's „Nochmal versuchen“ reloads and the list comes back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "queryrow--error-state");
  const retry = page.getByTestId("list-query-retry");
  await expect(retry).toBeVisible();
  // Press and read the busy state in one page task: the demo answers after
  // 900 ms, and a loaded CI runner can spend longer than that between a
  // Playwright click and the next poll, so a separate assertion found the
  // button already gone. A 0 ms timer runs before the 900 ms one.
  const busy = await retry.evaluate(async (button: HTMLElement) => {
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    return button.getAttribute("aria-busy");
  });
  expect(busy).toBe("true");
  await expect(page.getByTestId("list-query-error")).toHaveCount(0);
});

test("result-line C keeps its count in the field on every phone at normal text, and moves it out at large text", async ({
  page,
}) => {
  const where = async () =>
    page.evaluate(() => {
      const frame = document.querySelector('[data-state-frame="count"]')!;
      const shown = (sel: string) => {
        const el = frame.querySelector<HTMLElement>(sel);
        return !!el && el.getBoundingClientRect().width > 0;
      };
      return {
        inBox: shown('[data-testid="list-query-field-count"]'),
        below: shown('[data-testid="list-query-field-count-below"]'),
      };
    });
  for (const width of [320, 360, 375, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(
      storyUrl("components-data-display-list-query-searchfield--states"),
      { waitUntil: "load" },
    );
    await page.waitForSelector('[data-state-frame="count"]');
    expect(await where(), `${width} at 100 %`).toEqual({
      inBox: true,
      below: false,
    });
  }
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  await page.waitForTimeout(300);
  expect(await where(), "390 at 200 %").toEqual({ inBox: false, below: true });
});

test("a row's checkbox stands still when it is ticked", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "queryrow--selection");
  const topOf = () =>
    page
      .locator('[data-testid="demo-list"] [data-slot="checkbox-box"]')
      .first()
      .evaluate((b) => ({
        top: Math.round(b.getBoundingClientRect().top * 10) / 10,
        state: (b as HTMLElement).dataset.state,
      }));
  const checked = await topOf();
  expect(checked.state).toBe("checked");
  const box = page.getByTestId("members-bulk-all-open");
  await box.focus();
  await page.keyboard.press("Space"); // every match
  await page.keyboard.press("Space"); // none
  const unchecked = await topOf();
  expect(unchecked.state).toBe("unchecked");
  expect(unchecked.top).toBe(checked.top);
});

test("forced colours keep the ledger's edge and its rules", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await open(page, "queryrow--filtered");
    const out = await page.evaluate(() => {
      const list = document.querySelector<HTMLElement>(
        '[data-testid="demo-list"]',
      )!;
      const rule = getComputedStyle(
        list.querySelectorAll('[data-slot="entity-row-title"]')[1]!,
        "::before",
      );
      return {
        edge: getComputedStyle(list).borderTopWidth,
        rule: rule.backgroundColor,
      };
    });
    expect(out.edge, `${width}`).toBe("1px");
    expect(out.rule, `${width}`).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  }
});

/** The focused control's centre is the control itself, not chrome over it (WCAG 2.4.11). */
const focusIsClear = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return { ok: false, why: "no focus" };
    const target = el.closest("label") ?? el;
    const r = target.getBoundingClientRect();
    const hit = document.elementFromPoint(
      r.left + r.width / 2,
      r.top + r.height / 2,
    );
    return {
      ok: !!hit && (target.contains(hit) || hit.contains(target)),
      why: `${el.dataset.testid ?? el.tagName} under ${(hit as HTMLElement | null)?.dataset?.testid ?? hit?.tagName}`,
    };
  });

test.describe("phone selection: chrome never covers the focus", () => {
  test.use({ viewport: { width: 390, height: 800 }, hasTouch: true });

  test("Shift+Tab up to the selection head lands clear of the sticky title bar", async ({
    page,
  }) => {
    // A phone selection freezes its scope: the views, the
    // Filter line and the quick rows step aside, so the ring runs from the
    // rows straight up to the selection's own head (its „Alle …" box, its ×).
    await open(page, "queryrow--selection-all");
    await page.evaluate(() => window.scrollTo(0, 300));
    const firstRow = page
      .locator('[data-testid="demo-list"] input[type="checkbox"]')
      .first();
    await firstRow.focus();
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press("Shift+Tab");
      const id = await page.evaluate(
        () =>
          (document.activeElement as HTMLElement | null)?.dataset.testid ?? "",
      );
      const clear = await focusIsClear(page);
      expect(clear, clear.why).toMatchObject({ ok: true });
      expect(
        id,
        "a view tab is reachable during a phone selection",
      ).not.toMatch(/^list-query-view-/);
      if (id === "selection-all-open" || id === "selection-exit") return;
    }
    throw new Error("Shift+Tab never reached the selection head");
  });

  test("the last row's box scrolls clear of the foot", async ({ page }) => {
    await open(page, "queryrow--selection");
    const boxes = page.locator(
      '[data-testid="demo-list"] input[type="checkbox"]',
    );
    await boxes.last().focus();
    const clear = await focusIsClear(page);
    expect(clear, clear.why).toMatchObject({ ok: true });
    // At the end of the page the foot covers no row: the list reserved its height.
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    );
    const gap = await page.evaluate(() => {
      const foot = document.querySelector<HTMLElement>(
        '[data-slot="sticky-action-bar"]',
      )!;
      const rows = [
        ...document.querySelectorAll<HTMLElement>(
          '[data-testid="demo-list"] [role="listitem"]',
        ),
      ];
      return (
        foot.getBoundingClientRect().top -
        rows.at(-1)!.getBoundingClientRect().bottom
      );
    });
    expect(gap).toBeGreaterThanOrEqual(0);
  });

  test("on a narrow phone the all-box wraps onto the title's edge, never floating right", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await open(page, "queryrow--selection-all");
    const pos = await page.evaluate(() => {
      const count = document
        .querySelector('[data-testid="selection-count"]')!
        .getBoundingClientRect();
      const box = document
        .querySelector('[data-testid="selection-all-open"]')!
        .closest("label")!
        .getBoundingClientRect();
      return {
        countX: count.left,
        boxX: box.left,
        wrapped: box.top >= count.bottom - 1,
      };
    });
    expect(pos.wrapped).toBe(true);
    expect(Math.abs(pos.boxX - pos.countX)).toBeLessThanOrEqual(4);
  });

  test("the foot sits on the viewport's bottom edge where no tab bar exists", async ({
    page,
  }) => {
    await open(page, "queryrow--selection");
    const bottom = await page.evaluate(() => {
      const foot = document.querySelector<HTMLElement>(
        '[data-slot="sticky-action-bar"]',
      )!;
      return Math.round(
        window.innerHeight - foot.getBoundingClientRect().bottom,
      );
    });
    expect(bottom).toBe(0);
  });
});

// 200 % text on a phone (WCAG 1.4.4 / 1.4.10): the selection
// head wraps instead of running off, and the foot keeps every control inside.
// The error callout's retry, the NoResults reset and the phone
// search's clear joined the probe.
for (const id of [
  "queryrow--selection",
  "queryrow--selection-all",
  "queryrow--error-state",
  "queryrow--no-results-state",
  "queryrow--searched",
]) {
  for (const width of [390, 320]) {
    test(`${id} holds 200 % text at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await open(page, id);
      await page.evaluate(() => (document.documentElement.lang = "de"));
      await page.addStyleTag({
        content: "html { font-size: 200% !important; }",
      });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      if (id.startsWith("queryrow--selection")) {
        // A head this tall (about a third of the phone) scrolls with the
        // page instead of sticking over the list.
        const position = await page
          .getByTestId("list-head")
          .evaluate((b) => getComputedStyle(b).position);
        expect(position).not.toBe("sticky");
      }
      const out = await page.evaluate(() => {
        const issues: string[] = [];
        const d = document.documentElement;
        if (d.scrollWidth > d.clientWidth + 1)
          issues.push(`page ${d.scrollWidth} > ${d.clientWidth}`);
        for (const sel of [
          '[data-slot="sticky-action-bar"]',
          '[data-testid="list-head"]',
          '[data-slot="result-line"]',
          '[data-testid="list-query-no-results"]',
          '[data-testid="list-head-search-bar"]',
        ]) {
          for (const box of document.querySelectorAll<HTMLElement>(sel)) {
            const b = box.getBoundingClientRect();
            if (b.width === 0) continue;
            if (b.right > d.clientWidth + 1)
              issues.push(`${sel} ends at ${Math.round(b.right)}`);
            for (const el of box.querySelectorAll<HTMLElement>(
              "button, a, input, label",
            )) {
              const r = el.getBoundingClientRect();
              if (r.width === 0) continue;
              if (r.right > d.clientWidth + 1)
                issues.push(
                  `„${el.textContent?.trim().slice(0, 30)}“ ends at ${Math.round(r.right)}`,
                );
            }
          }
        }
        return issues;
      });
      expect(out).toEqual([]);
    });
  }
}

test("an offer that brings rows back hands its focus on", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "queryrow--no-results-state");
  const offer = page
    .getByTestId("list-query-no-results")
    .getByRole("button")
    .first();
  await offer.focus();
  await page.keyboard.press("Enter");
  // The offer goes with the whole answer; focus lands in the rows it brought.
  await expect(page.getByTestId("list-query-no-results")).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        () => !!document.activeElement?.closest('[data-testid="demo-list"]'),
      ),
    )
    .toBe(true);
});

test("drilling into a facet of the sheet and back keeps focus in it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "filtersheet--playground");
  const row = page.locator("[data-drill]").first();
  await row.focus();
  await page.keyboard.press("Enter");
  const back = page.getByTestId("list-query-sheet-back");
  await expect(back).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(row).toBeFocused();
});

test("components-data-display-list-query-facettrigger--long-values: a range of large amounts stands whole at 320", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(
    storyUrl("components-data-display-list-query-facettrigger--long-values"),
    { waitUntil: "load" },
  );
  const value = page
    .getByTestId("list-query-trigger-betrag")
    .locator('[data-slot="facet-trigger-value"]');
  await expect(value).toBeVisible();
  const m = await value.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { cut: el.scrollWidth - el.clientWidth, right: r.right };
  });
  expect(m.cut).toBeLessThanOrEqual(0);
  expect(m.right).toBeLessThanOrEqual(320);
});

test("a filter picked by keyboard from the add menu keeps focus in the popover, there and back", async ({
  page,
}) => {
  // Several facets are left for the menu at this width.
  await page.setViewportSize({ width: 1024, height: 900 });
  await open(page, "queryrow--many");
  await page.getByTestId("list-query-add-filter").focus();
  await page.keyboard.press("Enter");
  const menu = page.getByTestId("list-query-menu");
  await focusedInside(menu);
  await expect(menu.locator("[data-facet]").first()).toBeFocused();
  await page.keyboard.press("Tab");
  const facet = menu.locator("[data-facet]").nth(1);
  await expect(facet).toBeFocused();
  await page.keyboard.press("Enter");
  // The row that was pressed is gone: its way back has the focus.
  await expect(facet).toHaveCount(0);
  await expect(menu.getByRole("button").first()).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(facet).toBeFocused();
});

test("saving a view from the narrow menu puts focus in its name field", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await open(page, "viewtabs--overflow");
  await page.getByTestId("list-query-view-dirty-menu").first().focus();
  await page.keyboard.press("Enter");
  const add = page.getByTestId("list-query-view-add-menu");
  // The first focus has come in, so none of it is still on its way.
  await focusedInside(page.getByRole("dialog").filter({ has: add }));
  await add.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("list-query-view-name")).toBeFocused();
});
