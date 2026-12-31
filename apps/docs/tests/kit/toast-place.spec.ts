/**
 * Where a toast stands: in the top end corner of a very wide window that the
 * page leaves free, in the bottom end corner otherwise, above a docked
 * SelectionBar or a bar pinned at the foot, and clear of an open modal's act.
 * Measured, because the unit tests have no layout.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const WIDE = "components-feedback-toast--beside-the-page";

async function raise(page: Page, story: string, args = "") {
  await page.goto(`${storyUrl(story)}${args && `&args=${args}`}`, {
    waitUntil: "load",
  });
  await page.getByRole("button", { name: "Remove Lia Bruun" }).click();
  const toast = page.locator("[data-sonner-toast]");
  await expect(toast).toBeVisible();
  const column = (await page
    .locator('[data-slot="page-shell-column"]')
    .boundingBox())!;
  return { toast, end: column.x + column.width };
}

/** The window without a scrollbar or the room kept for one. */
const innerRoom = (page: Page) =>
  page.evaluate(() => document.documentElement.getBoundingClientRect().width);

/** The corner the toast rests in, and what it leaves free there. */
async function corner(page: Page, toast: Locator) {
  const { height } = page.viewportSize()!;
  const width = await innerRoom(page);
  const box = (await toast.boundingBox())!;
  const top = box.y < height / 2;
  return {
    corner: `${top ? "top" : "bottom"} ${box.x > width / 2 ? "right" : "left"}`,
    end: Math.round(width - (box.x + box.width)),
    edge: Math.round(top ? box.y : height - (box.y + box.height)),
  };
}
/** Under AppShell's top bar, 4.25rem high over a sheet. */
const TOP = { corner: "top right", end: 24, edge: 68 + 24 };
/** Above the ground AppShell leaves under its sheet. */
const BOTTOM = { corner: "bottom right", end: 24, edge: 12 + 16 };

for (const [width, args, place] of [
  [1440, "", BOTTOM],
  [2239, "", BOTTOM],
  [2240, "", TOP],
  [3440, "", TOP],
  // A page that runs on into the corner has its main button there.
  [2560, "width:full", BOTTOM],
  [3440, "width:full", TOP],
  [3440, "inMain:!true", TOP],
  [3440, "position:bottom-end", BOTTOM],
  [1440, "position:top-end", TOP],
] as const)
  test(`at ${width}${args && ` with ${args}`} the toast stands at the ${place.corner}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1200 });
    const { toast } = await raise(page, WIDE, args);
    await expect.poll(() => corner(page, toast)).toEqual(place);
    if (args.startsWith("position")) return;
    // Nothing to press lies under it.
    const covered = await toast.evaluate((el) => {
      const t = el.getBoundingClientRect();
      return [
        ...document.querySelectorAll(
          "button:not([data-sonner-toaster] *), a[href]",
        ),
      ]
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return (
            r.right > t.left &&
            r.left < t.right &&
            r.bottom > t.top &&
            r.top < t.bottom
          );
        })
        .map((b) => b.textContent);
    });
    expect(covered).toEqual([]);
  });

test("a toast arrives at the top of a very wide window, it does not travel there", async ({
  page,
}) => {
  await page.setViewportSize({ width: 3440, height: 1440 });
  await page.goto(storyUrl(WIDE), { waitUntil: "load" });
  await page.evaluate(() => {
    const seen = ((window as unknown as { seen: string[] }).seen =
      []) as string[];
    new MutationObserver(() => {
      const y = document.querySelector<HTMLElement>("[data-sonner-toast]")
        ?.dataset.yPosition;
      if (y && seen.at(-1) !== y) seen.push(y);
    }).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
    });
  });
  await page.getByRole("button", { name: "Remove Lia Bruun" }).click();
  const toast = page.locator("[data-sonner-toast]");
  await expect.poll(() => corner(page, toast)).toEqual(TOP);
  expect(
    await page.evaluate(() => (window as unknown as { seen: string[] }).seen),
  ).toEqual(["top"]);
});

test("the stack stands beside a menu that opens in its corner, and goes back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 2560, height: 1200 });
  const { toast } = await raise(page, WIDE);
  await expect.poll(() => corner(page, toast)).toEqual(TOP);
  await page.getByRole("button", { name: "Account" }).click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await expect
    .poll(async () => {
      const [t, m] = [
        (await toast.boundingBox())!,
        (await menu.boundingBox())!,
      ];
      return Math.round(m.x - (t.x + t.width));
    })
    .toBe(16);
  await page.keyboard.press("Escape");
  await expect.poll(() => corner(page, toast)).toEqual(TOP);
});

test("an open toast goes to the bottom with a window that gets narrower", async ({
  page,
}) => {
  await page.setViewportSize({ width: 3440, height: 1200 });
  const { toast } = await raise(page, WIDE);
  await expect.poll(() => corner(page, toast)).toEqual(TOP);
  await page.setViewportSize({ width: 1440, height: 1200 });
  await expect.poll(() => corner(page, toast)).toEqual(BOTTOM);
});

test.describe("the deprecated anchor, on a 3440px window", () => {
  test.use({ viewport: { width: 3440, height: 1440 } });

  test("the toast starts where the page column ends", async ({ page }) => {
    const { toast, end } = await raise(page, WIDE, "anchor:page");
    await expect
      .poll(async () => Math.abs((await toast.boundingBox())!.x - end))
      .toBeLessThanOrEqual(1);
    // It leaves from there, too: its place is read in the moment it goes.
    const from = (await toast.boundingBox())!.x;
    await toast.evaluate((el) => {
      const seen = window as unknown as { leftAt?: number };
      new MutationObserver((_, observer) => {
        if (el.getAttribute("data-removed") !== "true") return;
        observer.disconnect();
        seen.leftAt = el.getBoundingClientRect().x;
      }).observe(el, { attributes: true, attributeFilter: ["data-removed"] });
    });
    await page.getByRole("button", { name: "Undo" }).click();
    await expect
      .poll(() =>
        page.evaluate(() => (window as unknown as { leftAt?: number }).leftAt),
      )
      .toBeDefined();
    const left = await page.evaluate(
      () => (window as unknown as { leftAt: number }).leftAt,
    );
    expect(Math.abs(left - from)).toBeLessThanOrEqual(1);
  });

  test("the stack follows a column that moves without changing its width", async ({
    page,
  }) => {
    const { toast, end } = await raise(page, WIDE, "anchor:page");
    await expect
      .poll(async () => Math.abs((await toast.boundingBox())!.x - end))
      .toBeLessThanOrEqual(1);
    // What a sidebar does when it opens: the box around the page gives up room
    // at its start, and the frame, which fills it, gets narrower.
    await page.locator("[data-page-shell]").evaluate((el) => {
      el.parentElement!.style.paddingInlineStart = "300px";
    });
    const column = page.locator('[data-slot="page-shell-column"]');
    await expect
      .poll(async () => {
        const box = (await column.boundingBox())!;
        const now = box.x + box.width;
        const x = (await toast.boundingBox())!.x;
        return now - end > 50 && Math.abs(x - now) <= 1;
      })
      .toBe(true);
  });

  test("anchor=window keeps the corner", async ({ page }) => {
    const { toast } = await raise(page, WIDE, "anchor:window");
    const box = (await toast.boundingBox())!;
    expect((await innerRoom(page)) - (box.x + box.width)).toBeCloseTo(24, 0);
  });

  test("the stack follows the window while a toast shows", async ({ page }) => {
    const { toast } = await raise(page, WIDE, "anchor:page");
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect
      .poll(async () => {
        const box = (await toast.boundingBox())!;
        return Math.round((await innerRoom(page)) - (box.x + box.width));
      })
      .toBe(24);
  });
});

test("open toasts keep their gap when the window gets another width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 1000 });
  await page.goto(storyUrl("components-feedback-toast--faces"), {
    waitUntil: "load",
  });
  const toasts = page.locator("[data-sonner-toast]");
  await expect(toasts.nth(3)).toBeVisible();
  const gaps = () =>
    toasts.evaluateAll((all) => {
      const boxes = all
        .map((el) => el.getBoundingClientRect())
        .sort((a, b) => a.top - b.top);
      return boxes
        .slice(1)
        .map((box, i) => Math.round(box.top - boxes[i]!.bottom));
    });
  // A toast's height has fractions, its place has not: a gap rounds either way.
  const even = async () => {
    const all = await gaps();
    return Math.max(...all) - Math.min(...all) <= 1;
  };
  await expect.poll(even).toBe(true);
  const gap = (await gaps())[0];
  for (const width of [600, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect.poll(even, `at ${width}: ${await gaps()}`).toBe(true);
    expect(Math.abs((await gaps())[0]! - gap!)).toBeLessThanOrEqual(1);
  }
});

test("at 320 a short text without an icon shares its line with the action", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(storyUrl("components-feedback-toast--playground"), {
    waitUntil: "load",
  });
  await page.getByRole("button", { name: "With undo" }).click();
  const raised = page.locator("[data-sonner-toast]");
  await expect(raised).toBeVisible();
  const [text, action] = await raised.evaluate((el) =>
    ["[data-content]", '[data-slot="toast-action"]'].map((part) => {
      const box = el.querySelector(part)!.getBoundingClientRect();
      return { top: box.top, bottom: box.bottom, left: box.left };
    }),
  );
  expect(action!.top).toBeLessThan(text!.bottom);
  expect(action!.left).toBeGreaterThan(text!.left + 60);
});

test("the Toaster takes no room in the row it stands in", async ({ page }) => {
  await page.goto(storyUrl("components-feedback-toast--playground"), {
    waitUntil: "load",
  });
  const section = page.locator('[data-slot="toaster"] > section');
  await expect(section).toHaveCSS("position", "absolute");
});

test("a docked selection bar lifts the stack by its height", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { toast } = await raise(page, WIDE);
  const bottom = async () => {
    const box = (await toast.boundingBox())!;
    return Math.round(800 - (box.y + box.height));
  };
  await expect.poll(bottom).toBe(28);
  // What a docked SelectionBar publishes on the document root.
  await page.evaluate(() =>
    document.documentElement.style.setProperty(
      "--au-selection-bar-dock-h",
      "72px",
    ),
  );
  await expect.poll(bottom).toBe(88);
});

test.describe("while a modal is open", () => {
  const OVER_MODAL = "components-feedback-toast--over-modal";

  async function openWithToast(
    page: Page,
    surface: "dialog" | "sheet",
    width: number,
  ) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(`${storyUrl(OVER_MODAL)}&args=surface:${surface}`, {
      waitUntil: "load",
    });
    await page.getByRole("button", { name: "Edit member" }).click();
    const toast = page.locator("[data-sonner-toast]");
    await expect(toast).toBeVisible();
    return { toast, modal: page.locator(`[data-slot="${surface}-content"]`) };
  }
  test("the toast stands on a docked dialog and drops back when it closes", async ({
    page,
  }) => {
    const { toast, modal } = await openWithToast(page, "dialog", 390);
    await expect
      .poll(async () => {
        const [t, m] = [
          (await toast.boundingBox())!,
          (await modal.boundingBox())!,
        ];
        return Math.round(m.y - (t.y + t.height));
      })
      .toBe(16);
    await page.getByRole("button", { name: "Done" }).click();
    await expect(modal).toHaveCount(0);
    await expect
      .poll(async () => {
        const t = (await toast.boundingBox())!;
        return Math.round(844 - (t.y + t.height));
      })
      .toBe(16);
  });

  test("on a phone the toast stands above a side sheet's footer", async ({
    page,
  }) => {
    const { toast, modal } = await openWithToast(page, "sheet", 390);
    const footer = modal.locator('[data-slot="sheet-footer"]');
    await expect
      .poll(async () => {
        const [t, f] = [
          (await toast.boundingBox())!,
          (await footer.boundingBox())!,
        ];
        return Math.round(f.y - (t.y + t.height));
      })
      .toBe(16);
  });

  test("on a very wide window the toast stands beside a side sheet, at the top", async ({
    page,
  }) => {
    const { toast, modal } = await openWithToast(page, "sheet", 3440);
    await expect
      .poll(async () => {
        const [t, m] = [
          (await toast.boundingBox())!,
          (await modal.boundingBox())!,
        ];
        return [Math.round(m.x - (t.x + t.width)), Math.round(t.y)];
      })
      .toEqual([16, 24]);
  });

  test("on a desktop the toast stands beside a side sheet", async ({
    page,
  }) => {
    const { toast, modal } = await openWithToast(page, "sheet", 1440);
    await expect
      .poll(async () => {
        const [t, m] = [
          (await toast.boundingBox())!,
          (await modal.boundingBox())!,
        ];
        return Math.round(m.x - (t.x + t.width));
      })
      .toBe(16);
  });
});

for (const [bar, slot] of [
  ["action bar", '[data-slot="sticky-action-bar"]'],
  ["form footer", "[data-sticky-footer]"],
] as const)
  test(`at 390 the toast stands above a pinned ${bar}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(
      `${storyUrl("components-feedback-toast--pinned-bar")}&args=bar:${bar.replace(" ", "+")}`,
      { waitUntil: "load" },
    );
    const pinned = page.locator(slot);
    await expect(pinned).toBeVisible();
    await page.getByRole("button", { name: "Send the invoice" }).click();
    const toast = page.locator("[data-sonner-toast]");
    await expect(toast).toBeVisible();
    const gap = async () => {
      const [t, b] = [
        (await toast.boundingBox())!,
        (await pinned.boundingBox())!,
      ];
      return Math.round(b.y - (t.y + t.height));
    };
    await expect.poll(gap).toBe(16);
    // The bar goes with its page: the stack drops to the window's edge.
    await pinned.evaluate((el) => {
      el.style.display = "none";
    });
    await expect
      .poll(async () => {
        const t = (await toast.boundingBox())!;
        return Math.round(844 - (t.y + t.height));
      })
      .toBe(16);
  });

test.describe("under a finger", () => {
  test.use({ hasTouch: true, isMobile: true });

  for (const [width, dir] of [
    [320, "ltr"],
    [390, "ltr"],
    [390, "rtl"],
    [744, "ltr"],
  ] as const) {
    test(`the action's edge is the action's and not the X's at ${width}, ${dir}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(storyUrl("components-feedback-toast--with-action"), {
        waitUntil: "load",
      });
      await page.getByRole("button", { name: "With action" }).tap();
      const toast = page.locator("[data-sonner-toast]");
      await expect(toast).toBeVisible();
      await page
        .locator("[data-sonner-toaster]")
        .evaluate((el, to) => el.setAttribute("dir", to), dir);
      // Past the way in: the places below are the ones at rest.
      await page.waitForTimeout(600);
      const hits = await toast.evaluate((el) => {
        const action = el.querySelector('[data-slot="toast-action"]')!;
        const close = el.querySelector("[data-close-button]")!;
        const a = action.getBoundingClientRect();
        const x = close.getBoundingClientRect();
        const at = (px: number, py: number) => {
          const hit = document.elementFromPoint(px, py);
          return close.contains(hit)
            ? "close"
            : action.contains(hit)
              ? "action"
              : "none";
        };
        const [ay, xy] = [a.top + a.height / 2, x.top + x.height / 2];
        // How far the X hears a finger to each side, in steps of a pixel.
        const reach = (step: number) => {
          let n = 0;
          while (n < 60 && at(x.left + 12 + step * (n + 1), xy) === "close")
            n++;
          return n;
        };
        return {
          // The X stands at the inline end, on the action's side of the toast.
          edge: at(x.left > a.left ? a.right - 1 : a.left + 1, ay),
          mirrored: x.left < a.left,
          wide: reach(1) + reach(-1) + 1,
        };
      });
      expect(hits.mirrored).toBe(dir === "rtl");
      expect(hits.edge).toBe("action");
      expect(hits.wide).toBeGreaterThanOrEqual(43);
    });
  }
});
