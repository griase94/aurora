/**
 * What the round-4 reviews found, held here so it stays found: the dusk
 * seam's landing and the plate's taps, the compact hero at 320 and 375, the
 * container-query layouts (Movement, the duo ticks, the status board), the
 * quick look's Tab trap, the board's text, overlay frames (pins above the
 * scrim, Try then Esc), part routes, the toolbar at 1280, Compose side by
 * side and Motion's duration control.
 */
import { expect, test, type Page } from "@playwright/test";
import { go, trackRequests } from "./_helpers/route";

async function open(page: Page, hash: string, theme = "day") {
  const inflight = trackRequests(page);
  await page.goto("/#/");
  expect(await go(page, hash, theme, inflight)).toBe(true);
}

/** Cards and controls on the Day half the seam crosses, by name. */
async function seamHits(page: Page) {
  return page.evaluate(() => {
    const dusk = document.querySelector<HTMLElement>("[data-dusk]")!;
    const s = dusk.querySelector("[data-seam]")!.getBoundingClientRect();
    const x = s.left + s.width / 2;
    const plate = dusk.getBoundingClientRect();
    const day = dusk.querySelector("[data-dusk-day]")!;
    return [
      ...day.querySelectorAll<HTMLElement>(
        "article, [data-slot=stat-tile], button, a, input",
      ),
    ]
      .filter((e) => e.getClientRects().length && !e.closest("[data-chrome]"))
      .map((e) => ({ e, r: e.getBoundingClientRect() }))
      .filter(
        ({ r }) => r.width < plate.width * 0.9 && x > r.left && x < r.right,
      )
      .map(
        ({ e }) =>
          e.tagName + (e.dataset["slot"] ? `.${e.dataset["slot"]}` : ""),
      );
  });
}

async function settle(page: Page) {
  await expect(page.locator("[data-dusk]").first()).toHaveAttribute(
    "data-settled",
    "1",
    { timeout: 5000 },
  );
}

for (const width of [768, 1024, 1180, 1280, 1440])
  test(`the dusk seam never lands inside a card or a control at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await open(page, "#/");
    const dusk = page.locator("[data-dusk]").first();
    const knob = dusk.locator('[role="slider"]');
    for (const pct of [30, 45, 68]) {
      await knob.scrollIntoViewIfNeeded();
      const k = (await knob.boundingBox())!;
      const plate = (await dusk.boundingBox())!;
      await page.mouse.move(k.x + k.width / 2, k.y + k.height / 2);
      await page.mouse.down();
      await page.mouse.move(
        plate.x + (plate.width * pct) / 100,
        k.y + k.height / 2,
        { steps: 10 },
      );
      await page.mouse.up();
      // Where it lands, once the spring has carried it there.
      await expect
        .poll(() => seamHits(page), {
          message: `released at ${pct} %`,
          timeout: 4000,
        })
        .toEqual([]);
      await settle(page);
    }
    // A press on the knob that does not move leaves the seam where it is.
    // `data-settled` only marks the intro as done, not the spring: read the
    // seam once two reads 150 ms apart agree, or the click lands mid-spring,
    // stops it there and the seam reads half a percent short.
    let before = "";
    await expect
      .poll(
        async () => {
          const a = await dusk.getAttribute("data-seam-pos");
          await page.waitForTimeout(150);
          before = (await dusk.getAttribute("data-seam-pos")) ?? "";
          return a === before;
        },
        { message: "the seam comes to rest", timeout: 4000 },
      )
      .toBe(true);
    await knob.click();
    await settle(page);
    expect(Number(await dusk.getAttribute("data-seam-pos"))).toBeCloseTo(
      Number(before),
      0,
    );
    expect(await seamHits(page)).toEqual([]);
  });

for (const width of [1280, 1440])
  test(`a tap on the plate's right half never leaves Home at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await open(page, "#/");
    const dusk = page.locator("[data-dusk]").first();
    await dusk.scrollIntoViewIfNeeded();
    const plate = (await dusk.boundingBox())!;
    // Nothing in the Day half is a link that leaves the page.
    expect(await dusk.locator("[data-dusk-day] a[href]").count()).toBe(0);
    // The middle third: rest; the right third: all Light.
    await page.mouse.click(
      plate.x + plate.width * 0.85,
      plate.y + plate.height * 0.35,
    );
    const pos = async () => Number(await dusk.getAttribute("data-seam-pos"));
    await expect.poll(pos, { timeout: 4000 }).toBeGreaterThan(97);
    await page.mouse.click(
      plate.x + plate.width * 0.6,
      plate.y + plate.height * 0.35,
    );
    const rest = Number(await dusk.getAttribute("data-seam-rest"));
    await expect
      .poll(async () => Math.abs((await pos()) - rest), { timeout: 4000 })
      .toBeLessThan(1);
    expect(new URL(page.url()).hash).toMatch(/^#\/(\?.*)?$/);
  });

for (const width of [320, 375])
  test(`the compact hero fits at ${width}: no ellipsis, the button in its card, the knob off text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page, "#/");
    const probe = () =>
      page.evaluate(() => {
        const dusk = document.querySelector("[data-dusk] [data-dusk-day]")!;
        const ell = [...dusk.querySelectorAll<HTMLElement>("*")].filter(
          (e) =>
            e.scrollWidth > e.clientWidth + 1 &&
            getComputedStyle(e).textOverflow === "ellipsis",
        ).length;
        const btn = dusk
          .querySelector("[data-hero-action]")!
          .getBoundingClientRect();
        const card = dusk
          .querySelector("[data-hero-action]")!
          .closest("article")!
          .getBoundingClientRect();
        const knob = document
          .querySelector("[data-dusk] [role=slider]")!
          .getBoundingClientRect();
        let onText = 0;
        const tw = document.createTreeWalker(dusk, NodeFilter.SHOW_TEXT);
        for (let n = tw.nextNode(); n; n = tw.nextNode()) {
          if (!n.textContent?.trim()) continue;
          const r = document.createRange();
          r.selectNodeContents(n);
          for (const q of r.getClientRects())
            if (
              q.right > knob.left &&
              q.left < knob.right &&
              q.bottom > knob.top &&
              q.top < knob.bottom
            )
              onText++;
        }
        return {
          ell,
          over: Math.max(btn.right - card.right, card.left - btn.left),
          onText,
        };
      });
    const rest = await probe();
    expect(rest.ell).toBe(0);
    expect(rest.over).toBeLessThanOrEqual(0);
    expect(rest.onText).toBe(0);
    await page
      .locator("[data-dusk] [data-dusk-day] [data-hero-action]")
      .click();
    await expect.poll(async () => (await probe()).ell).toBe(0);
  });

test("container layouts apply: Movement reads its prose before its instrument at 390, the duo hides its 4 and 6 ticks", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "#/f/motion");
  const order = await page.evaluate(() => {
    const ins = document
      .querySelector("[data-instrument]")!
      .getBoundingClientRect().top;
    const prose = document
      .querySelector("[data-instrument]")!
      .parentElement!.querySelector(".sc-prose")!
      .getBoundingClientRect().top;
    return prose < ins;
  });
  expect(order).toBe(true);
  await open(page, "#/f/duo");
  for (const v of ["4", "6"]) {
    const tick = page.locator(`[data-tick="${v}"]`).first();
    if (await tick.count()) await expect(tick).toBeHidden();
  }
});

for (const width of [320, 390, 768, 1024, 1180, 1280])
  test(`the status board stacks inside its section at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, "#/status");
    const r = await page.evaluate(() => {
      const board = document.querySelector<HTMLElement>("[data-status-board]")!;
      const sec = board.closest("section")!.getBoundingClientRect();
      const out = [...board.querySelectorAll<HTMLElement>("[data-board-cell]")]
        .filter((c) => c.getClientRects().length)
        .filter((c) => {
          const b = c.getBoundingClientRect();
          return b.left < sec.left - 1 || b.right > sec.right + 1;
        }).length;
      const row = board.querySelector("tr[data-board-row]")!;
      return {
        out,
        display: getComputedStyle(board).display,
        row: getComputedStyle(row).display,
        w: sec.width,
      };
    });
    expect(r.out).toBe(0);
    if (r.w < 960) {
      expect(r.display).toBe("block");
      expect(r.row).toBe("grid");
    }
  });

test("the board's meta lines keep a space round each dot", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "#/status");
  const texts = await page.locator("[data-board-meta]").allTextContents();
  expect(texts.length).toBeGreaterThan(10);
  for (const s of texts) {
    expect(s).not.toMatch(/\S·|·[^\s\u00a0]/);
  }
  const reasons = await page.locator("[data-board-reason]").allTextContents();
  for (const s of reasons) expect(s).not.toMatch(/[a-z]and \d+ more/);
});

// From 768: on a phone the wall opens a tile's page, not a quick look.
for (const width of [768, 1440])
  for (const id of ["dialog", "entity-list", "toaster"])
    test(`the quick look on ${id} keeps Tab inside the sheet at ${width}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, "#/all");
      // The wall draws a tile once per layout; the one this width shows.
      const tile = page
        .locator(`[data-wall] button[data-tile="${id}"]`)
        .filter({ visible: true })
        .first();
      await tile.scrollIntoViewIfNeeded();
      await tile.focus();
      await page.keyboard.press("Enter");
      await expect(page.locator(`[data-quicklook="${id}"]`)).toBeVisible();
      for (let i = 0; i < 14; i++) {
        await page.keyboard.press("Tab");
        expect(
          await page.evaluate(
            (q) => !!document.activeElement?.closest(`[data-quicklook="${q}"]`),
            id,
          ),
          `Tab ${i + 1}`,
        ).toBe(true);
      }
    });

/** The dialog the frame holds open, once it has mounted. */
const frameDialog = (page: Page) =>
  page
    .frameLocator("[data-frames] iframe")
    .first()
    .locator('[role="dialog"], [role="alertdialog"], [role="menu"]')
    .first();

test("a page whose code arrives late still hands focus to its heading", async ({
  page,
}) => {
  // The app waited 60 animation frames (about 1 s) for a lazily loaded
  // page's h1 and then focused main instead. A loaded CI runner took longer
  // than that (nightly 01.11: MAIN where H1 was expected). Holding the
  // route's first script back by 2 s after Home is up makes that slow load
  // certain; the rest load at once, so the page lands well inside the 10 s
  // the app waits before it settles for main.
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "#/");
  let held = false;
  await page.route(/\.js(\?.*)?$/, async (route) => {
    if (!held) {
      held = true;
      await new Promise((r) => setTimeout(r, 2000));
    }
    await route.continue();
  });
  await page.evaluate(() => (location.hash = "/c/dialog"));
  await expect(page.locator("main#main h1")).toBeVisible({ timeout: 15_000 });
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.tagName), {
      timeout: 5000,
    })
    .toBe("H1");
});

for (const id of ["dialog", "confirm-dialog", "bottom-sheet", "dropdown-menu"])
  test(`the ${id} page keeps its heading's focus once the frame has mounted, and Try then one Esc hands back`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, `#/c/${id}`);
    await expect(frameDialog(page)).toBeVisible({ timeout: 10_000 });
    // The page hands focus to its h1 once the route has rendered; under a
    // full parallel run that came a beat after the frame (main read MAIN).
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.tagName), {
        timeout: 5000,
      })
      .toBe("H1");
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press("Tab");
      expect(
        await page.evaluate(() => document.activeElement?.tagName),
      ).not.toBe("IFRAME");
    }
    await page.locator("[data-frame-try-btn]").click();
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.tagName))
      .toBe("IFRAME");
    await page.keyboard.press("Escape");
    await expect
      .poll(
        () =>
          page.evaluate(() =>
            document.activeElement?.hasAttribute("data-frame-try-btn"),
          ),
        { timeout: 10_000 },
      )
      .toBe(true);
    await expect(frameDialog(page)).toBeVisible({ timeout: 3000 });
  });

test("focus a closed overlay's frame takes late goes back to Try it here, not to the heading", async ({
  page,
}) => {
  // After Esc the page puts focus on "Try it here" and remounts the picture
  // open. Under load the remounted dialog can take focus a beat later; the
  // quiet frame hands it back (sc:steal), and the page sent it to the h1
  // (nightly 01.11: Try never got focus back). Focus inside the quiet frame
  // stands in for that late grab here.
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "#/c/dialog");
  await expect(frameDialog(page)).toBeVisible({ timeout: 10_000 });
  const tryBtn = page.locator("[data-frame-try-btn]");
  await tryBtn.click();
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.tagName))
    .toBe("IFRAME");
  await page.keyboard.press("Escape");
  await expect(tryBtn).toBeFocused({ timeout: 10_000 });
  await expect(frameDialog(page)).toBeVisible({ timeout: 10_000 });
  const iframe = page.locator("[data-frames] iframe").first();
  await iframe.evaluate((f) => f.removeAttribute("inert"));
  const frame = await (await iframe.elementHandle())!.contentFrame();
  await frame!.evaluate(() => {
    document.body.inert = false;
    document
      .querySelector<HTMLElement>('[role="dialog"] button, [role="dialog"]')
      ?.focus();
  });
  await expect(tryBtn).toBeFocused({ timeout: 5000 });
});

test("the shipped moment opens its dock without taking focus", async ({
  page,
}) => {
  // The shipped moment needs no ?ws= override (that is development-only).
  // The moment is a picture other pages frame. It opens the dock by script,
  // and the dock used to move focus to its first control: the frame then held
  // the keyboard, and the framing page's own key presses went into it. A
  // reader's own press still moves focus.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/#frame=${encodeURIComponent("/m/controls")}`);
  const dock = page.locator("[data-docked]");
  await expect(dock).toBeAttached({ timeout: 15_000 });
  // Its setup can run twice as the frame settles; a second click closed the
  // dock again and focused its button. Past that second run, it stays open.
  await page.waitForTimeout(1000);
  await expect(dock).toBeAttached();
  expect(
    await page.evaluate(() => document.activeElement?.tagName ?? "none"),
  ).toBe("BODY");
  await dock.locator("button").first().click();
  await expect(dock).toHaveCount(0);
  await page.locator("[data-dock-open]").click();
  await expect
    .poll(() =>
      page.evaluate(
        () => !!document.activeElement?.closest("[data-stage-panel]"),
      ),
    )
    .toBe(true);
});

test("overlay anatomy pins are drawn above the scrim", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "#/c/dialog?anatomy=1");
  const frame = page.frameLocator("[data-frames] iframe").first();
  await expect(frame.locator("[data-kit-pin]").first()).toBeVisible({
    timeout: 10_000,
  });
  const onTop = await frame
    .locator("[data-kit-pin]")
    .first()
    .evaluate((pin) => {
      // The quiet frame is inert (a picture until "Try it here"), and inert
      // content is never hit: lift that and every pointer-events: none for
      // one look, then put both back. The pin must come before anything
      // outside the frame's top layers (the dialog, its scrim, the page) in
      // the stack at its centre.
      const probe = document.createElement("style");
      probe.textContent = "* { pointer-events: auto !important; }";
      document.head.append(probe);
      const inert = [...document.querySelectorAll<HTMLElement>("[inert]")];
      for (const el of inert) el.inert = false;
      const r = pin.getBoundingClientRect();
      const stack = document.elementsFromPoint(
        r.left + r.width / 2,
        Math.max(r.top + r.height / 2, 1),
      );
      for (const el of inert) el.inert = true;
      probe.remove();
      const at = stack.findIndex((e) => e === pin || pin.contains(e));
      const other = stack.findIndex(
        (e) =>
          !e.closest("[data-frame-layers]") &&
          e !== document.documentElement &&
          e !== document.body,
      );
      return at >= 0 && (other < 0 || at < other);
    });
  expect(onTop).toBe(true);
});

for (const part of [
  "sort-button",
  "list-state-line",
  "date-picker",
  "copy-announcer",
  "filter-chip-removable",
  "open-ring",
  // The smart inputs' parts (31.10): a suggestion, the Ort half, the shared
  // line, the smart date engine (a partArgs switch) and a demo-only still.
  "smart-suggestion",
  "postcode-city-town",
  "line-scope",
  "smart-date-field",
  "smart-moment",
])
  test(`the part route #/c/${part} outlines its part`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, `#/c/${part}`);
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            if (document.querySelector("[data-part-found]")) return true;
            return [...document.querySelectorAll("iframe")].some(
              (f) => !!f.contentDocument?.querySelector("[data-part-found]"),
            );
          }),
        { timeout: 10_000 },
      )
      .toBe(true);
  });

test("the stage toolbar keeps one row at 1280", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  // The controls stay on one row (the tools sit behind one labelled button
  // here); a frame's size readout has a line of its own under them,
  // so it is not part of the row.
  for (const id of ["button", "money", "select", "dialog", "button?vp=390"]) {
    await open(page, `#/c/${id}`);
    // Polled: a font or a late control may still move the bar for a frame.
    const rows = () =>
      page.evaluate(() => {
        const bar = document.querySelector(
          '[data-section=stage] [role="toolbar"]',
        )!;
        // A row is a run of children whose boxes overlap vertically: a text
        // readout is shorter than a control, so its top differs within one row.
        const boxes = [...bar.children]
          .filter(
            (c) =>
              (c as HTMLElement).offsetParent &&
              !c.hasAttribute("data-frame-readout"),
          )
          .map((c) => c.getBoundingClientRect())
          .sort((a, b) => a.top - b.top);
        let rows = 0;
        let bottom = -Infinity;
        for (const b of boxes) {
          if (b.top >= bottom - 1) rows++;
          bottom = Math.max(bottom, b.bottom);
        }
        return rows;
      });
    await expect.poll(rows, { message: id, timeout: 5_000 }).toBe(1);
  }
});

for (const width of [2560, 3440])
  test(`Compose side by side gives the desk its desk layout at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1440 });
    await open(page, "#/p/compose-kasse");
    const desk = page.locator('[data-specimen="compose-desk"]');
    if (!(await desk.count()))
      test.skip(true, "Compose shows one view at this width");
    expect((await desk.boundingBox())!.width).toBeGreaterThanOrEqual(900);
  });

for (const width of [1024, 1180, 1280])
  test(`Motion's duration control shows every duration at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, "#/f/motion");
    const fits = await page.evaluate(() => {
      const group = document.querySelector(
        '[aria-labelledby="motion-dur-label"]',
      )!;
      const box = group.parentElement!.getBoundingClientRect();
      const last = [...group.querySelectorAll('[role="radio"]')]
        .at(-1)!
        .getBoundingClientRect();
      return last.right <= box.right + 1;
    });
    expect(fits).toBe(true);
  });
