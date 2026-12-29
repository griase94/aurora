/**
 * Status & feedback, measured in the built Handbuch.
 *
 * Each of these was a claim a string test passed over while nothing matched:
 * the undo action's rules targeted a `data-action` attribute svelte-sonner
 * never renders, the toasts painted with sonner's own palette, a skeleton
 * row stood 3px shorter than the row that replaced it, and a count badge
 * read „ 3". So each is read from the rendered page here.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

async function open(page: Page, story: string, args = "") {
  await page.goto(storyUrl(story) + (args && `&args=${args}`), {
    waitUntil: "load",
  });
  await page.locator("#storybook-root").waitFor();
  // Text is measured below: a late Inter leaves the fallback font's line, one
  // pixel off in every row.
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

const ACTION = "[data-sonner-toast] [data-button]:not([data-cancel])";

/** The colour a token resolves to here, read through a probe element. */
function tokenColour(page: Page, value: string): Promise<string> {
  return page.evaluate((v) => {
    const probe = document.createElement("div");
    probe.style.background = v;
    document.body.append(probe);
    const c = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return c;
  }, value);
}

test.describe("Toast: the undo action and the face", () => {
  for (const [face, filled] of [
    ["panel", true],
    ["tint", false],
  ] as const)
    test(`the action is 28 tall, 600, ${filled ? "on a wash of the ink" : "no fill"} (face ${face})`, async ({
      page,
    }) => {
      await open(page, "components-feedback-toast--faces", `face:${face}`);
      const action = page.locator(ACTION).first();
      await expect(action).toBeVisible();
      const m = await action.evaluate((el) => {
        const cs = getComputedStyle(el);
        return {
          h: el.getBoundingClientRect().height,
          weight: cs.fontWeight,
          bg: cs.backgroundColor,
        };
      });
      expect(m.h).toBeCloseTo(28, 0);
      expect(m.weight).toBe("600");
      if (filled) expect(m.bg).not.toBe("rgba(0, 0, 0, 0)");
      else expect(m.bg).toBe("rgba(0, 0, 0, 0)");
    });

  for (const face of ["panel", "tint", "quiet"])
    test(`the glyph is centred in its panel or tile, one hairline inside the toast (face ${face})`, async ({
      page,
    }) => {
      await open(page, "components-feedback-toast--faces", `face:${face}`);
      const toasts = page.locator('[data-sonner-toast][data-type="success"]');
      // Every one of them: a toast of two lines, and one whose text and action
      // share a line. The glyph sits in the middle of its tile in both.
      await expect(toasts.first()).toBeVisible();
      await expect(
        toasts.filter({ hasText: "Lia Bruun removed" }),
      ).toBeVisible();
      await page.waitForTimeout(800);
      const measured = await toasts.evaluateAll((els) =>
        els.map((el) => {
          const t = el.getBoundingClientRect();
          const box = el.querySelector("[data-icon]")!.getBoundingClientRect();
          const glyph = el
            .querySelector("[data-icon] svg")!
            .getBoundingClientRect();
          return {
            dx: glyph.left + glyph.width / 2 - (box.left + box.width / 2),
            dy: glyph.top + glyph.height / 2 - (box.top + box.height / 2),
            glyph: glyph.width,
            box: box.width,
            insets: [box.left - t.left, box.top - t.top, t.bottom - box.bottom],
          };
        }),
      );
      for (const m of measured) {
        expect(Math.abs(m.dx), JSON.stringify(m)).toBeLessThanOrEqual(0.5);
        expect(Math.abs(m.dy), JSON.stringify(m)).toBeLessThanOrEqual(0.5);
        expect([m.box, m.glyph]).toEqual(
          face === "panel" ? [48, 24] : [28, 18],
        );
        if (face === "panel")
          for (const inset of m.insets) expect(inset).toBeCloseTo(1, 0);
      }
    });

  test("keyboard focus draws the 2px ring outline, not sonner's dark shadow", async ({
    page,
  }) => {
    await open(page, "components-feedback-toast--faces");
    await expect(page.locator(ACTION).first()).toBeVisible();
    let hit = false;
    for (let i = 0; i < 40 && !hit; i++) {
      await page.keyboard.press("Tab");
      hit = await page.evaluate(
        (sel) => document.activeElement?.matches(sel) ?? false,
        ACTION,
      );
    }
    expect(hit, "Tab reaches the undo action").toBe(true);
    const o = await page.evaluate(() => {
      const cs = getComputedStyle(document.activeElement as HTMLElement);
      return {
        style: cs.outlineStyle,
        width: parseFloat(cs.outlineWidth),
        shadow: cs.boxShadow,
      };
    });
    expect(o.style).toBe("solid");
    expect(o.width).toBe(2);
    expect(o.shadow).toBe("none");
  });

  test("a focused toast draws the 2px ring outline, not sonner's faint halo", async ({
    page,
  }) => {
    await open(page, "components-feedback-toast--faces");
    await expect(page.locator(ACTION).first()).toBeVisible();
    let hit = false;
    for (let i = 0; i < 40 && !hit; i++) {
      await page.keyboard.press("Tab");
      hit = await page.evaluate(
        () => document.activeElement?.matches("[data-sonner-toast]") ?? false,
      );
    }
    expect(hit, "Tab reaches a toast").toBe(true);
    const o = await page.evaluate(() => {
      const cs = getComputedStyle(document.activeElement as HTMLElement);
      return {
        style: cs.outlineStyle,
        width: parseFloat(cs.outlineWidth),
        offset: parseFloat(cs.outlineOffset),
        shadow: cs.boxShadow,
      };
    });
    expect(o.style).toBe("solid");
    expect(o.width).toBe(2);
    expect(o.offset).toBe(2);
    // sonner's 2px grey halo would fill the ring's offset as a second ring.
    expect(o.shadow).not.toMatch(/0px 0px 0px 2px/);
  });

  test("keyboard focus fans the deck out: a toast reached with Tab is drawn whole, on top", async ({
    page,
  }) => {
    await open(page, "components-feedback-toast--playground");
    for (const name of ["Success", "Critical", "With undo"]) {
      await page.getByRole("button", { name, exact: true }).click();
    }
    await expect(page.locator("[data-sonner-toast]")).toHaveCount(3);
    // Start from the page, then Tab until a toast BEHIND the front one has
    // focus (the deck's covered, scaled cards).
    await page.mouse.move(0, 0);
    await page.locator("body").focus();
    let hit = false;
    for (let i = 0; i < 20 && !hit; i++) {
      await page.keyboard.press("Tab");
      hit = await page.evaluate(
        () =>
          document.activeElement?.matches(
            '[data-sonner-toast][data-front="false"]',
          ) ?? false,
      );
    }
    expect(hit, "Tab reaches a toast behind the front one").toBe(true);
    await page.waitForTimeout(800);
    const m = await page.evaluate(() => {
      const t = document.activeElement as HTMLElement;
      const r = t.getBoundingClientRect();
      const top = document.elementFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2,
      );
      const close = t.querySelector<HTMLElement>("[data-close-button]")!;
      const c = close.getBoundingClientRect();
      return {
        onTop: t.contains(top),
        expanded: t.dataset.expanded,
        closeOpacity: parseFloat(getComputedStyle(close).opacity),
        closeSize: Math.min(c.width, c.height),
      };
    });
    expect(m.expanded).toBe("true");
    expect(m.onTop, "nothing covers the focused toast").toBe(true);
    expect(m.closeOpacity).toBe(1);
    expect(m.closeSize).toBeGreaterThanOrEqual(24);
  });

  test("a typed toast sits on the raised surface, its panel is its tone's tile (face panel)", async ({
    page,
  }) => {
    await open(page, "components-feedback-toast--faces");
    const error = page.locator('[data-sonner-toast][data-type="error"]');
    await expect(error).toBeVisible();
    const bg = (selector?: string) =>
      error.evaluate(
        (el, s) =>
          getComputedStyle(s ? el.querySelector(s)! : el).backgroundColor,
        selector,
      );
    expect(await bg()).toBe(
      await tokenColour(page, "var(--au-surface-overlay)"),
    );
    expect(await bg("[data-icon]")).toBe(
      await tokenColour(page, "var(--sev-critical-tile)"),
    );
  });

  test("every typed toast takes its tone's tint, success as well as error (face tint)", async ({
    page,
  }) => {
    await open(page, "components-feedback-toast--faces", "face:tint");
    const error = page
      .locator('[data-sonner-toast][data-type="error"]')
      .first();
    const success = page
      .locator('[data-sonner-toast][data-type="success"]')
      .first();
    await expect(error).toBeVisible();
    const bg = (l: typeof error) =>
      l.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await bg(error)).toBe(
      await tokenColour(page, "var(--sev-critical-tint)"),
    );
    expect(await bg(success)).toBe(
      await tokenColour(page, "var(--positive-tint)"),
    );
    // Never sonner's own pastel (hsl(359, 100%, 97%) = rgb(255, 240, 240)).
    expect(await bg(error)).not.toBe("rgb(255, 240, 240)");
  });
});

test.describe("Toast: keyboard focus holds the corner", () => {
  /** Fire toasts from the Playground's buttons, by name, in order. */
  async function fire(page: Page, ...names: string[]) {
    await open(page, "components-feedback-toast--playground");
    for (const name of names) {
      await page.getByRole("button", { name, exact: true }).click();
    }
    await expect(page.locator("[data-sonner-toast]")).toHaveCount(names.length);
    await page.mouse.move(0, 0);
  }

  /** Tab backwards from the page until `selector` has focus. */
  async function tabTo(page: Page, selector: string) {
    let hit = false;
    for (let i = 0; i < 20 && !hit; i++) {
      await page.keyboard.press("Shift+Tab");
      hit = await page.evaluate(
        (sel) => document.activeElement?.matches(sel) ?? false,
        selector,
      );
    }
    expect(hit, `keyboard reaches ${selector}`).toBe(true);
  }

  const frontExpanded = (page: Page) =>
    page
      .locator('[data-sonner-toast][data-front="true"]')
      .getAttribute("data-expanded");

  test("an undo toast stays while its „Rückgängig“ has keyboard focus, past its 8 s", async ({
    page,
  }) => {
    await fire(page, "With undo");
    await tabTo(page, ACTION);
    await page.waitForTimeout(9500);
    await expect(page.locator("[data-sonner-toast]")).toHaveCount(1);
    expect(
      await page.evaluate(
        (sel) => document.activeElement?.matches(sel) ?? false,
        ACTION,
      ),
    ).toBe(true);
  });

  test("Escape lets go: the deck collapses with focus still inside", async ({
    page,
  }) => {
    await fire(page, "Success", "Critical");
    await tabTo(page, "[data-sonner-toast]");
    await expect.poll(() => frontExpanded(page)).toBe("true");
    await page.keyboard.press("Escape");
    await expect.poll(() => frontExpanded(page)).toBe("false");
  });

  test("a click on a toast holds nothing: the deck collapses when the pointer leaves", async ({
    page,
  }) => {
    await fire(page, "Success", "Critical");
    const front = page.locator('[data-sonner-toast][data-front="true"]');
    const box = (await front.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.move(0, 0);
    await expect.poll(() => frontExpanded(page)).toBe("false");
  });

  test("when the focused toast goes, focus moves on instead of falling to the page", async ({
    page,
  }) => {
    await fire(page, "Success", "With undo");
    await tabTo(page, ACTION);
    await page.keyboard.press("Enter");
    await expect
      .poll(() =>
        page.evaluate(() => {
          const a = document.activeElement;
          return a && a !== document.body
            ? (a.closest("[data-sonner-toast]")?.getAttribute("data-removed") ??
                "outside")
            : "body";
        }),
      )
      .toMatch(/^(false|outside)$/);
  });
});

for (const face of ["panel", "tint", "quiet"])
  test(`a toast of one line: text, action and close X share it, in the page's typeface (face ${face})`, async ({
    page,
  }) => {
    await open(page, "components-feedback-toast--faces", `face:${face}`);
    const toast = page.locator("[data-toast-specimen] [data-sonner-toast]", {
      hasText: "Lia Bruun removed",
    });
    await expect(toast).toBeVisible();
    await page.waitForTimeout(800);
    const m = await toast.evaluate((el) => {
      const middle = (selector: string) => {
        const r = el.querySelector(selector)!.getBoundingClientRect();
        return r.top + r.height / 2;
      };
      const title = middle("[data-title]");
      return {
        close: middle("[data-close-button]") - title,
        action: middle("[data-button]") - title,
        icon: middle("[data-icon] svg") - title,
        height: el.getBoundingClientRect().height,
        // The line, 16px above and below it, and the edge of a face that has one.
        line:
          parseFloat(
            getComputedStyle(el.querySelector("[data-title]")!).lineHeight,
          ) +
          32 +
          2 * parseFloat(getComputedStyle(el).borderTopWidth),
        font: getComputedStyle(el.querySelector("[data-title]")!).fontFamily,
        page: getComputedStyle(document.body).fontFamily,
      };
    });
    for (const off of [m.close, m.action, m.icon])
      expect(Math.abs(off), JSON.stringify(m)).toBeLessThanOrEqual(1);
    expect(Math.abs(m.height - m.line), JSON.stringify(m)).toBeLessThan(1);
    expect(m.font).toBe(m.page);
  });

/** Both parts' inline start, seen from the toast, and whether the action dropped. */
for (const [width, story] of [
  [320, "faces"],
  [390, "faces"],
  [390, "rtl"],
  [1440, "faces"],
] as const)
  test(`an action under a toned toast's text starts where the text starts (${story}, ${width})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, `components-feedback-toast--${story}`, "face:panel");
    const error = page.locator(
      '[data-toast-specimen] [data-sonner-toast][data-type="error"]',
    );
    await expect(error.locator("[data-button]")).toBeVisible();
    await page.waitForTimeout(800);
    const m = await error.evaluate((toast) => {
      const text = toast.querySelector("[data-content]")!;
      const from = text.getBoundingClientRect();
      const action = toast
        .querySelector("[data-button]")!
        .getBoundingClientRect();
      const rtl = getComputedStyle(toast).direction === "rtl";
      return {
        below: action.top >= from.bottom,
        off: rtl ? action.right - from.right : action.left - from.left,
      };
    });
    expect(m.below, JSON.stringify(m)).toBe(true);
    expect(Math.abs(m.off), JSON.stringify(m)).toBeLessThanOrEqual(0.5);
  });

test.describe("Toast at 320", () => {
  test.use({ viewport: { width: 320, height: 800 } });

  test("a short text shares its line with the action, a longer one takes the width and the action drops under it", async ({
    page,
  }) => {
    await open(page, "components-feedback-toast--faces");
    const measure = async (text: string) => {
      const toast = page.locator("[data-toast-specimen] [data-sonner-toast]", {
        hasText: text,
      });
      await expect(toast).toHaveCount(1);
      return toast.evaluate((t) => {
        const box = (part: string) =>
          t.querySelector(part)!.getBoundingClientRect();
        const [title, desc] = [box("[data-title]"), box("[data-description]")];
        const [act, close] = [box("[data-button]"), box("[data-close-button]")];
        const line = parseFloat(getComputedStyle(t).fontSize) * 1.6;
        return {
          oneLine: title.height <= line && desc.height <= line,
          below: act.top >= desc.bottom,
          beside: act.left >= Math.max(title.right, desc.right),
          clear: act.right <= close.left || act.top >= close.bottom,
        };
      });
    };
    await page.waitForTimeout(800);
    expect(await measure("Expense deleted")).toEqual({
      oneLine: true,
      below: false,
      beside: true,
      clear: true,
    });
    expect(await measure("The IBAN is missing")).toEqual({
      oneLine: false,
      below: true,
      beside: false,
      clear: true,
    });
  });
});

test.describe("Toast on a touch screen", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("the action's tap target is 44px (the hit-area ::after)", async ({
    page,
  }) => {
    await open(page, "components-feedback-toast--faces");
    const action = page.locator(ACTION).first();
    await expect(action).toBeVisible();
    const after = await action.evaluate((el) => {
      const cs = getComputedStyle(el, "::after");
      return {
        content: cs.content,
        h: parseFloat(cs.height),
        w: parseFloat(cs.width),
      };
    });
    expect(after.content).not.toBe("none");
    expect(after.h).toBeGreaterThanOrEqual(44);
    expect(after.w).toBeGreaterThanOrEqual(44);
  });

  test("the close button's tap target is 44px", async ({ page }) => {
    await open(page, "components-feedback-toast--faces");
    const close = page
      .locator("[data-toast-specimen] [data-close-button]")
      .first();
    await expect(close).toBeVisible();
    const after = await close.evaluate((el) => {
      const cs = getComputedStyle(el, "::after");
      return {
        content: cs.content,
        h: parseFloat(cs.height),
        w: parseFloat(cs.width),
      };
    });
    expect(after.content).not.toBe("none");
    expect(after.h).toBeGreaterThanOrEqual(44);
    expect(after.w).toBeGreaterThanOrEqual(44);
  });
});

/** The Toaster's list gap (TOAST_GAP in components/ui/toast/Toaster.svelte). */
const TOAST_GAP = 14;

test.describe("Toast: stack, lifetime and labels", () => {
  test("the specimen's toasts sit an equal gap apart, inside their frame", async ({
    page,
  }) => {
    await open(page, "components-feedback-toast--faces");
    await expect(
      page.locator("[data-toast-specimen] [data-sonner-toast]"),
    ).toHaveCount(7);
    await page.waitForTimeout(1500);
    const m = await page.evaluate(() => {
      const frame = document
        .querySelector("[data-toast-specimen]")!
        .getBoundingClientRect();
      const boxes = [
        ...document.querySelectorAll(
          "[data-toast-specimen] [data-sonner-toast]",
        ),
      ]
        .map((e) => e.getBoundingClientRect())
        .sort((a, b) => a.top - b.top);
      const list = document.querySelector(
        "[data-toast-specimen] ol[data-sonner-toaster]",
      )!;
      return {
        gaps: boxes.slice(1).map((b, i) => b.top - boxes[i]!.bottom),
        token: getComputedStyle(list).getPropertyValue("--gap").trim(),
        inside:
          boxes[0]!.top >= frame.top && boxes.at(-1)!.bottom <= frame.bottom,
      };
    });
    // The gap is the Toaster's TOAST_GAP (14px), which it hands the list as
    // --gap. Each gap is that within a pixel: a toast's height can be
    // fractional (its two lines).
    expect(m.token).toBe(`${TOAST_GAP}px`);
    for (const gap of m.gaps)
      expect(
        Math.abs(gap - TOAST_GAP),
        `gaps ${m.gaps.join(", ")}`,
      ).toBeLessThanOrEqual(1);
    expect(m.inside).toBe(true);
  });

  test("at 320 every specimen toast and its close button sit inside the frame", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await open(page, "components-feedback-toast--faces");
    await expect(
      page.locator("[data-toast-specimen] [data-sonner-toast]"),
    ).toHaveCount(7);
    await page.waitForTimeout(1500);
    const m = await page.evaluate(() => {
      const frame = document
        .querySelector("[data-toast-specimen]")!
        .getBoundingClientRect();
      const parts = [
        ...document.querySelectorAll(
          "[data-toast-specimen] [data-sonner-toast], [data-toast-specimen] [data-close-button]",
        ),
      ].map((e) => e.getBoundingClientRect());
      return {
        top: Math.min(...parts.map((r) => r.top - frame.top)),
        left: Math.min(...parts.map((r) => r.left - frame.left)),
      };
    });
    expect(m.top, "inset from the frame top").toBeGreaterThanOrEqual(8);
    expect(m.left, "inset from the frame's left edge").toBeGreaterThanOrEqual(
      12,
    );
  });

  test("a critical toast is still up after 5 s and carries a named close button", async ({
    page,
  }) => {
    await open(page, "components-feedback-toast--playground");
    await page.getByRole("button", { name: "Critical" }).first().click();
    await page.waitForTimeout(5200);
    const toast = page.locator('[data-sonner-toast][data-type="error"]');
    await expect(toast).toHaveCount(1);
    await expect(toast.locator("[data-close-button]")).toHaveAttribute(
      "aria-label",
      "Close",
    );
    // sonner appends its hotkey to the name; the toast family's label ends on it.
    await expect(
      page
        .locator("section[aria-label='Notifications, pause with alt+T']")
        .first(),
    ).toBeAttached();
  });
});

for (const width of [390, 1440]) {
  test(`a skeleton row is exactly as tall as the EntityRow that replaces it at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, "components-feedback-skeleton--states");
    // StatesRow draws the specimen once per state; the first pair is enough.
    const h = (id: string) =>
      page
        .getByTestId(id)
        .first()
        .evaluate((el) => el.getBoundingClientRect().height);
    const loading = await h("skeleton-loading");
    const loaded = await h("skeleton-loaded");
    expect(Math.abs(loading - loaded), `${loading} vs ${loaded}`).toBeLessThan(
      0.5,
    );
  });
}

test("a count badge's text is the count alone, no stray whitespace", async ({
  page,
}) => {
  await open(page, "components-status-identity-countbadge--all-variants");
  const texts = await page
    .locator('[data-slot="count-badge"]')
    .evaluateAll((els) => els.map((el) => el.textContent ?? ""));
  expect(texts.length).toBeGreaterThan(0);
  for (const t of texts) expect(t, JSON.stringify(t)).toBe(t.trim());
});

test("every open status chip wears the dashed ring; no neutral one does", async ({
  page,
}) => {
  await open(page, "components-status-identity-statuspill--all-variants");
  const open_ = page.locator(
    '[data-slot="status-pill"][data-intent="status"][data-tone="open"]',
  );
  const n = await open_.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    const pill = open_.nth(i);
    const hasIcon =
      (await pill.locator(':scope > span[aria-hidden="true"] svg').count()) > 0;
    const ring = await pill.locator('[data-shape="ring"]').count();
    expect(ring + (hasIcon ? 1 : 0), `open pill ${i}`).toBeGreaterThan(0);
  }
  expect(
    await page
      .locator(
        '[data-slot="status-pill"][data-tone="neutral"] [data-shape="ring"]',
      )
      .count(),
  ).toBe(0);
});

test.describe("200 % text on a phone (WCAG 1.4.4, 1.4.10)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const story of [
    "components-feedback-emptystate--all-variants",
    "components-feedback-callout--all-variants",
  ]) {
    test(`${story} reflows without a sideways scroll`, async ({ page }) => {
      await open(page, story);
      await page.addStyleTag({
        content: "html { font-size: 200% !important; }",
      });
      await page.waitForTimeout(300);
      const over = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(over).toBeLessThanOrEqual(0);
    });
  }
});

for (const width of [390, 1440]) {
  test(`Timeline and Checklist row labels share their item's first line at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const story of [
      "components-data-display-timeline--all-variants",
      "components-feedback-checklist--all-variants",
    ]) {
      await open(page, story);
      await expect(page.locator("tbody tr:visible").first()).toBeVisible();
      const offsets = await page.evaluate(() =>
        [...document.querySelectorAll("tbody tr")].flatMap((tr) => {
          const label = tr.querySelector("th code");
          const cell = tr.querySelector("td");
          if (!label || !cell || tr.getBoundingClientRect().height === 0)
            return [];
          // The first VISIBLE line of the item (Checklist's verdict is sr-only).
          const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT, {
            acceptNode: (n) =>
              n.textContent!.trim() && !n.parentElement!.closest(".sr-only")
                ? NodeFilter.FILTER_ACCEPT
                : NodeFilter.FILTER_SKIP,
          });
          const text = walker.nextNode();
          if (!text) return [];
          const range = document.createRange();
          range.selectNodeContents(text);
          const line = range.getClientRects()[0]!;
          const l = label.getBoundingClientRect();
          return [
            Math.abs(l.top + l.height / 2 - (line.top + line.height / 2)),
          ];
        }),
      );
      expect(offsets.length, story).toBeGreaterThan(0);
      expect(
        Math.max(...offsets),
        `${story}: ${offsets.join(", ")}`,
      ).toBeLessThanOrEqual(1);
    }
  });
}

/** What of a pill's mark can be seen, per tone in the scope: each part's opacity, and whether the shape is filled. */
const marksUnder = (page: Page, scope: string) =>
  page.locator(scope).evaluate((el) =>
    Object.fromEntries(
      ["success", "critical", "info", "warn"].flatMap((tone) => {
        const svg = el.querySelector(
          `svg[data-glyph="status-sign"][data-tone="${tone}"]`,
        );
        if (!svg) return [];
        const parts = [...svg.querySelectorAll<SVGElement>("[data-part]")];
        const shown = parts
          .filter((p) => Number(getComputedStyle(p).opacity) > 0)
          .map((p) => p.dataset.part);
        const frame = getComputedStyle(parts[0]!);
        const filled = Number(frame.fillOpacity) === 1;
        return [[tone, `${shown.join("+")}${filled ? ", filled" : ""}`]];
      }),
    ),
  );

test("each preset of data-aurora-marks shows its parts of the mark, a filled one always its shape", async ({
  page,
}) => {
  await open(page, "components-status-identity-statuspill--marks");
  const SCOPE = (name: string) => `section[data-aurora-marks="${name}"]`;
  const plain = {
    success: "bare",
    critical: "bare",
    info: "frame+sign",
    warn: "frame+sign",
  };
  const solid = {
    success: "frame+bare, filled",
    critical: "frame+bare, filled",
    info: "frame+sign, filled",
    warn: "frame+sign, filled",
  };
  expect(await marksUnder(page, SCOPE("plain"))).toEqual(plain);
  expect(await marksUnder(page, SCOPE("outline"))).toEqual({
    success: "frame+sign",
    critical: "frame+sign",
    info: "frame+sign",
    warn: "frame+sign",
  });
  expect(await marksUnder(page, SCOPE("solid"))).toEqual(solid);

  // The fill knob alone brings the shape it cuts the sign out of.
  await page.evaluate(() => {
    const outline = document.querySelector<HTMLElement>(
      'section[data-aurora-marks="outline"]',
    )!;
    outline.dataset.auroraMarks = "custom";
    outline.style.setProperty("--au-marks-fill", "1");
  });
  expect(await marksUnder(page, SCOPE("custom"))).toEqual(solid);

  // The choice of a part of the page beats the root's.
  const root = (look: string | null) =>
    page.evaluate((v) => {
      if (v) document.documentElement.setAttribute("data-aurora-marks", v);
      else document.documentElement.removeAttribute("data-aurora-marks");
    }, look);
  await root("solid");
  expect(await marksUnder(page, SCOPE("plain"))).toEqual(plain);

  // Where nobody chose, a pill draws `plain`.
  await root(null);
  await page
    .locator(SCOPE("plain"))
    .evaluate((el) => el.setAttribute("data-unset", ""));
  await page
    .locator("[data-unset]")
    .evaluate((el) => el.removeAttribute("data-aurora-marks"));
  expect(await marksUnder(page, "[data-unset]")).toEqual(plain);
});

test("a ProblemFlag shows its octagon in every preset, filled under solid", async ({
  page,
}) => {
  await open(page, "components-feedback-problemflag--states");
  const under = async (look: string | null) => {
    await page.evaluate((v) => {
      if (v) document.documentElement.setAttribute("data-aurora-marks", v);
      else document.documentElement.removeAttribute("data-aurora-marks");
    }, look);
    return (await marksUnder(page, "body"))["critical"];
  };
  expect(await under(null)).toBe("frame+sign");
  expect(await under("outline")).toBe("frame+sign");
  // The sign inside the octagon is its exclamation mark, never the cross.
  expect(await under("solid")).toBe("frame+sign, filled");
});

/** The opacity of the edge each status pill of a scope draws, one entry per distinct value. */
const edgesUnder = (page: Page, scope: string) =>
  page.locator(`${scope} [data-slot="status-pill"]`).evaluateAll((pills) => {
    const ctx = document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true })!;
    const alpha = (color: string) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      return Math.round((ctx.getImageData(0, 0, 1, 1).data[3]! / 255) * 100);
    };
    return [
      ...new Set(pills.map((p) => alpha(getComputedStyle(p).borderTopColor))),
    ];
  });

test("a status pill has no edge, draws one under edged and for more contrast, and keeps its size", async ({
  page,
}) => {
  const PLAIN = 'section[data-aurora-status="plain"]';
  const EDGED = 'section[data-aurora-status="edged"]';
  await open(page, "components-status-identity-statuspill--edge");
  expect(await edgesUnder(page, PLAIN)).toEqual([0]);
  expect(await edgesUnder(page, EDGED)).toEqual([100]);
  const height = (scope: string) =>
    page
      .locator(`${scope} [data-slot="status-pill"]`)
      .first()
      .evaluate((el) => el.getBoundingClientRect().height);
  expect(await height(PLAIN)).toBe(await height(EDGED));

  // Where nobody chose, a pill has none; `custom` takes the share it is given.
  const set = (scope: string, look: string | null, share = "") =>
    page.locator(scope).evaluate(
      (el, [v, s]) => {
        el.setAttribute("data-part", "edge");
        if (v) el.setAttribute("data-aurora-status", v);
        else el.removeAttribute("data-aurora-status");
        (el as HTMLElement).style.setProperty("--au-status-edge", s || null);
      },
      [look, share] as const,
    );
  const PART = 'section[data-part="edge"]';
  await set(PLAIN, null);
  expect(await edgesUnder(page, PART)).toEqual([0]);
  await set(PART, "custom", "50%");
  expect(await edgesUnder(page, PART)).toEqual([50]);

  // More contrast draws it over every choice, a custom one too.
  await page.emulateMedia({ contrast: "more" });
  expect(await edgesUnder(page, PART)).toEqual([100]);
  await set(PART, "plain");
  expect(await edgesUnder(page, PLAIN)).toEqual([100]);

  // In forced colours the system paints the border that is there in both.
  await page.emulateMedia({
    contrast: "no-preference",
    forcedColors: "active",
  });
  expect(await edgesUnder(page, PLAIN)).toEqual([100]);
});

test("a callout's icon stands by its text's first two lines at 320px, however long the text, compact too", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await open(page, "components-feedback-callout--tall-notice");
  const boxes = await page
    .locator("#storybook-root [data-slot=callout-head]")
    .evaluateAll((heads) =>
      heads.map((head) => {
        const icon = head
          .querySelector("[data-slot=callout-icon]")!
          .getBoundingClientRect();
        const text = head.lastElementChild!;
        const box = text.getBoundingClientRect();
        const line = parseFloat(getComputedStyle(text).lineHeight);
        const lines = Math.round(box.height / line);
        return {
          compact: !!head.closest("[data-compact]"),
          lines,
          // From the middle of the first two lines (or of the one there is).
          off:
            icon.top +
            icon.height / 2 -
            box.top -
            (Math.min(lines, 2) * line) / 2,
        };
      }),
    );
  for (const compact of [false, true])
    expect(
      boxes.some((b) => b.compact === compact && b.lines > 3),
      `a long ${compact ? "compact " : ""}notice among ${JSON.stringify(boxes)}`,
    ).toBe(true);
  // A pixel for the gap between a title and its text.
  for (const b of boxes)
    expect(Math.abs(b.off), JSON.stringify(b)).toBeLessThanOrEqual(1.5);
});
