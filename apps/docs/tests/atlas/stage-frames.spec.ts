/**
 * The stage's viewport frames: they boot a light entry of their own, show at
 * true size whenever the room allows, follow their specimen's height, never
 * stand blank while they boot, stay mounted when the view changes, and leave
 * the page's hotkeys to the page.
 */
import { expect, test, type Page } from "@playwright/test";

async function openStage(page: Page, hash: string, width = 1440) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/#${hash}`);
  await page.waitForSelector("[data-stage-canvas]");
}

const readyFrames = (page: Page) =>
  page.locator("[data-stage-canvas] iframe[data-frame-ready]");

test("a viewport frame boots frame.html, which has no Atlas shell", async ({
  page,
}) => {
  await openStage(page, "/c/button?vp=390");
  const iframe = page.locator("[data-stage-canvas] iframe").first();
  await expect(readyFrames(page)).toHaveCount(1, { timeout: 15_000 });
  expect(await iframe.getAttribute("src")).toMatch(/\/frame\.html#frame=/);
  const handle = await iframe.elementHandle();
  const frame = (await handle!.contentFrame())!;
  const shell = await frame.evaluate(() => ({
    topBar: !!document.querySelector("[data-top-bar]"),
    sidebar: !!document.querySelector("aside"),
    root: !!document.querySelector("[data-frame-root]"),
    specimen: !!document.querySelector("[data-specimen]"),
  }));
  expect(shell).toEqual({
    topBar: false,
    sidebar: false,
    root: true,
    specimen: true,
  });
});

test("a frame is drawn at true size, and a split that does not fit stacks instead of shrinking", async ({
  page,
}) => {
  await openStage(page, "/c/button?vp=768");
  await expect(readyFrames(page)).toHaveCount(1, { timeout: 15_000 });
  const w = await page
    .locator("[data-stage-canvas] iframe")
    .first()
    .evaluate((f) => f.getBoundingClientRect().width);
  expect(Math.round(w)).toBe(768);
  await expect(page.locator("[data-frame-readout]")).toContainText("100");
  await expect(page.locator("[data-frame-box] > p")).toHaveCount(0);
  // Two 768 frames do not fit side by side at 1440: stacked, each still 768 wide.
  await page.goto("/#/c/button?vp=768&view=split");
  await expect(readyFrames(page)).toHaveCount(2, { timeout: 15_000 });
  const rects = await page
    .locator("[data-stage-canvas] iframe")
    .evaluateAll((fs) => fs.map((f) => f.getBoundingClientRect()));
  expect(rects.map((r) => Math.round(r.width))).toEqual([768, 768]);
  expect(rects[1]!.top).toBeGreaterThan(rects[0]!.bottom - 1);
});

test("a frame is as tall as its specimen, a page shell as tall as it is declared", async ({
  page,
}) => {
  await openStage(page, "/c/button?vp=390");
  await expect(readyFrames(page)).toHaveCount(1, { timeout: 15_000 });
  const h = await page
    .locator("[data-stage-canvas] iframe")
    .first()
    .evaluate((f) => f.getBoundingClientRect().height);
  expect(h).toBeLessThan(420);
  expect(h).toBeGreaterThanOrEqual(320);
  // StickyActionBar's page frame declares 620 px and keeps them.
  await page.goto("/#/c/sticky-action-bar");
  await expect(readyFrames(page)).toHaveCount(1, { timeout: 15_000 });
  const shell = await page
    .locator("[data-stage-canvas] iframe")
    .first()
    .evaluate((f) => f.getBoundingClientRect().height);
  expect(Math.round(shell)).toBe(620);
});

test("a booting frame shows a skeleton, never a blank phone", async ({
  page,
}) => {
  await page.route("**/frame.html*", async (route) => {
    await new Promise((r) => setTimeout(r, 1200));
    await route.continue();
  });
  await openStage(page, "/c/button?vp=390");
  await expect(page.locator("[data-frame-skeleton]")).toBeVisible();
  await expect(readyFrames(page)).toHaveCount(1, { timeout: 15_000 });
  await expect(page.locator("[data-frame-skeleton]")).toHaveCount(0);
});

test("Single to Light | Dark keeps the first frame and adds the second", async ({
  page,
}) => {
  await openStage(page, "/c/button?vp=390");
  await expect(readyFrames(page)).toHaveCount(1, { timeout: 15_000 });
  await page
    .locator("[data-stage-canvas] iframe")
    .first()
    .evaluate(
      (f) => ((f as HTMLIFrameElement & { __kept?: boolean }).__kept = true),
    );
  await page
    .locator("[data-section=stage] [role=toolbar] [role=radio]", {
      hasText: "Light | Dark",
    })
    .click();
  await expect(readyFrames(page)).toHaveCount(2, { timeout: 15_000 });
  const kept = await page
    .locator("[data-stage-canvas] iframe")
    .first()
    .evaluate(
      (f) => (f as HTMLIFrameElement & { __kept?: boolean }).__kept === true,
    );
  expect(kept).toBe(true);
});

test("a hotkey pressed in a frame runs on the page, and the frame never desyncs or loses its keys", async ({
  page,
}) => {
  await openStage(page, "/c/button?vp=390");
  await expect(readyFrames(page)).toHaveCount(1, { timeout: 15_000 });
  const iframe = page.locator("[data-stage-canvas] iframe").first();
  const frame = (await (await iframe.elementHandle())!.contentFrame())!;
  const dark = () =>
    page.evaluate(() => document.documentElement.classList.contains("dark"));
  const frameDark = () =>
    frame.evaluate(() => document.documentElement.classList.contains("dark"));
  expect(await dark()).toBe(false);
  // Focus a control inside the frame, then N: the page flips, the frame follows.
  await frame.locator("button").first().focus();
  await page.keyboard.press("n");
  await expect.poll(dark).toBe(true);
  await expect.poll(frameDark).toBe(true);
  // "/" in the frame opens the page's palette; Esc closes it; N still works in the frame.
  await frame.locator("button").first().focus();
  await page.keyboard.press("/");
  await expect(page.locator("#sc-palette-input")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#sc-palette-input")).toHaveCount(0);
  await frame.locator("button").first().focus();
  await page.keyboard.press("n");
  await expect.poll(dark).toBe(false);
  await expect.poll(frameDark).toBe(false);
  // The frame wrote no theme of its own: what is stored is the page's last choice.
  expect(await page.evaluate(() => localStorage.getItem("atlas.theme"))).toBe(
    "day",
  );
});

// ── The outcomes that matter, at several widths. ──────────

const frameRect = (page: Page) =>
  page
    .locator("[data-stage-canvas] iframe")
    .first()
    .evaluate((f) => {
      const r = f.getBoundingClientRect();
      return { w: r.width, cw: f.clientWidth };
    });

test("the panel sits beside the stage in Fluid at 1440 and beside a single 390 frame, and under it where it does not fit", async ({
  page,
}) => {
  // The layout classes were built from parts at runtime, so Tailwind never
  // generated them and the panel stood under the stage at every width.
  const sides = () =>
    page.evaluate(() => {
      const card = document
        .querySelector("[data-stage-card]")!
        .getBoundingClientRect();
      const panel = document
        .querySelector("[data-stage-panel]")!
        .getBoundingClientRect();
      return { beside: panel.left >= card.right - 1, panelW: panel.width };
    });
  await openStage(page, "/c/button", 1440);
  expect((await sides()).beside).toBe(true);
  await openStage(page, "/c/button?vp=390", 1440);
  expect((await sides()).beside).toBe(true);
  await openStage(page, "/c/button?vp=390", 1280);
  expect((await sides()).beside).toBe(true);
  // 1024: the stage's room is 696 px, under the 778 a 390 frame and the panel need.
  await openStage(page, "/c/button?vp=390", 1024);
  expect((await sides()).beside).toBe(false);
  // Two 390 frames (Light | Dark) need 1204 px of room to stand side by side
  // beside the panel: at 1440 the room is 1112, so they stack in the stage
  // column and the panel stays beside them.
  await openStage(page, "/c/button?vp=390&view=split", 1440);
  expect((await sides()).beside).toBe(true);
  // The content column is capped (about 1120 to 1280 px), so two frames and the panel meet only on a very wide window.
  await openStage(page, "/c/button?vp=390&view=split", 2560);
  expect((await sides()).beside).toBe(true);
});

test("a 390 frame is at true size from 1024 to 1920, and a 768 one wherever its room is 848 px or more", async ({
  page,
}) => {
  for (const width of [1024, 1280, 1440, 1920]) {
    for (const vp of ["390", "768"]) {
      await openStage(page, `/c/button?vp=${vp}`, width);
      await expect(readyFrames(page)).toHaveCount(1, { timeout: 15_000 });
      const r = await frameRect(page);
      // The screen is laid out at the preset's width in every window (cw is
      // its CSS width); drawn at 100 % where the room is there. 768 needs
      // 848 px of stage (784 and 64 of air), which a 1024 window (696 px)
      // lacks: it is held at no less than 75 % there.
      expect(Math.round(r.cw), `${vp} at ${width}`).toBe(Number(vp));
      if (vp === "768" && width === 1024)
        expect(r.w / r.cw).toBeGreaterThanOrEqual(0.75 - 0.005);
      else expect(Math.round(r.w), `${vp} at ${width}`).toBe(Number(vp));
    }
  }
});

test("a 768 deep link never draws text below 75 %: it shows 390 where 768 cannot reach that", async ({
  page,
}) => {
  for (const width of [390, 700, 740, 1024]) {
    await openStage(page, "/c/button?vp=768", width);
    await expect(readyFrames(page)).toHaveCount(1, { timeout: 15_000 });
    // The device is drawn at its true size, or scaled by no less than the floor.
    const scale = await page
      .locator("[data-stage-canvas] [data-device]")
      .first()
      .evaluate(
        (d) => d.getBoundingClientRect().width / (d as HTMLElement).offsetWidth,
      );
    expect(scale, `at ${width}`).toBeGreaterThanOrEqual(0.75 - 0.005);
  }
  // Under 652 px of room 768 cannot be shown at 75 %: the preset is 390 and the toolbar says why.
  await openStage(page, "/c/button?vp=768", 700);
  await expect(page.locator("[data-stage-canvas]")).toHaveAttribute(
    "data-vp",
    "390",
  );
});

test("a page frame is a phone's height, not a runaway: StickyActionBar and ListHead at 390 stay under 900 px", async ({
  page,
}) => {
  for (const id of ["sticky-action-bar", "list-head"]) {
    for (const width of [390, 1440]) {
      await openStage(page, `/c/${id}?vp=390`, width);
      await expect(readyFrames(page)).toHaveCount(1, { timeout: 15_000 });
      // Let any growth settle: the height followed its own dvh until PAGE_MAX.
      await page.waitForTimeout(1200);
      const h = await page
        .locator("[data-stage-canvas] iframe")
        .first()
        .evaluate((f) => f.getBoundingClientRect().height);
      expect(h, `${id} at ${width}`).toBeLessThanOrEqual(900);
      expect(h, `${id} at ${width}`).toBeGreaterThanOrEqual(480);
    }
  }
});

test("StickyActionBar's page is as wide as its frame: the query container around the bar does not collapse", async ({
  page,
}) => {
  await openStage(page, "/c/sticky-action-bar?vp=390");
  await expect(readyFrames(page)).toHaveCount(1, { timeout: 15_000 });
  const handle = await page
    .locator("[data-stage-canvas] iframe")
    .first()
    .elementHandle();
  const frame = (await handle!.contentFrame())!;
  // A query container has no width of its own: in the stage's centring row it
  // needs one, or the page stands as a column one letter wide. Measured against
  // the body's box: the root keeps a stable scrollbar gutter, which a runner with
  // classic, hidden scrollbars reserves without taking it off `clientWidth`.
  const widths = await frame.evaluate(() => ({
    frame: window.innerWidth,
    room: Math.round(document.body.getBoundingClientRect().width),
    page: Math.round(
      document.querySelector("h1")!.parentElement!.getBoundingClientRect()
        .width,
    ),
    bar: Math.round(
      document
        .querySelector("[data-slot=sticky-action-bar]")!
        .getBoundingClientRect().width,
    ),
  }));
  expect(widths.frame).toBe(390);
  expect(widths.room).toBeGreaterThanOrEqual(widths.frame - 20);
  expect(widths.page).toBe(widths.room);
  // The bar is fixed at this width: whether the gutter is its own is the browser's call.
  expect(widths.bar).toBeGreaterThanOrEqual(widths.room);
});

test("the boot skeleton paints in both themes and with reduced motion", async ({
  page,
}) => {
  await page.route("**/frame.html*", async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  for (const reduced of [false, true]) {
    await page.emulateMedia({
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    for (const theme of ["day", "night"]) {
      await page.addInitScript(
        (th) => localStorage.setItem("atlas.theme", th),
        theme,
      );
      await openStage(page, "/c/button?vp=390");
      const bar = page.locator("[data-frame-skeleton] .sc-skel").first();
      await expect(bar).toBeVisible();
      const bg = await bar.evaluate(
        (el) => getComputedStyle(el).backgroundColor,
      );
      // bg-secondary survives: the sweep is a background-image, not the shorthand that reset it.
      expect(bg, `${theme}, reduced ${reduced}`).not.toBe("rgba(0, 0, 0, 0)");
      expect(bg, `${theme}, reduced ${reduced}`).not.toBe("transparent");
    }
  }
});

test("a measuring tool never changes the scale behind the reader's back: the zoom is off, visibly, while it is on", async ({
  page,
}) => {
  await openStage(page, "/c/button?zoom=150", 1440);
  const zoom = () =>
    page
      .locator("[data-stage-canvas] [data-zoom]")
      .first()
      .getAttribute("data-zoom");
  await expect.poll(zoom).toBe("1.5");
  await expect(page.locator("[data-display-menu]")).toContainText("150");
  await page.keyboard.press("i");
  await expect.poll(zoom).toBe("1");
  // The trigger no longer claims 150 % while the specimen is at 100 %.
  await expect(page.locator("[data-display-menu]")).not.toContainText("150");
  await page.keyboard.press("i");
  await expect.poll(zoom).toBe("1.5");
  await expect(page.locator("[data-display-menu]")).toContainText("150");
});

// ── Stacking beside the panel. ───────────────────────────────────────────────────────

test("choosing Light | Dark does not move the panel: two frames that do not fit side by side stack beside it", async ({
  page,
}) => {
  const panelAt = () =>
    page.evaluate(() => {
      const r = document
        .querySelector("[data-stage-panel]")!
        .getBoundingClientRect();
      return { left: Math.round(r.left), top: Math.round(r.top + scrollY) };
    });
  for (const width of [1280, 1440]) {
    await openStage(page, "/c/button?vp=390", width);
    await expect(readyFrames(page)).toHaveCount(1, { timeout: 15_000 });
    const single = await panelAt();
    await page
      .locator("[data-section=stage] [role=toolbar] [role=radio]", {
        hasText: "Light | Dark",
      })
      .click();
    await expect(readyFrames(page)).toHaveCount(2, { timeout: 15_000 });
    const both = await panelAt();
    expect(both.left, `panel x at ${width}`).toBe(single.left);
    expect(both.top, `panel y at ${width}`).toBe(single.top);
  }
});

test("the stage card never collapses to its minimum on a 390 to 768 toggle and back", async ({
  page,
}) => {
  await openStage(page, "/c/stat-card-strip?vp=390", 1440);
  await expect(readyFrames(page)).toHaveCount(1, { timeout: 15_000 });
  await page.waitForTimeout(800);
  // Sample the card's height on every animation frame through the toggles.
  await page.evaluate(() => {
    const w = window as unknown as { __h: number[] };
    w.__h = [];
    const card = document.querySelector("[data-stage-card]")!;
    const tick = () => {
      w.__h.push(Math.round(card.getBoundingClientRect().height));
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const radio = (name: string) =>
    page.locator("[data-section=stage] [role=toolbar] [role=radio]", {
      hasText: name,
    });
  const settled = async () => {
    await page.waitForTimeout(900);
    return page.evaluate(() =>
      Math.round(
        document.querySelector("[data-stage-card]")!.getBoundingClientRect()
          .height,
      ),
    );
  };
  const h390 = await settled();
  await radio("768").click();
  const h768 = await settled();
  await radio("390").click();
  expect(await settled()).toBe(h390);
  const samples = await page.evaluate(
    () => (window as unknown as { __h: number[] }).__h,
  );
  // No frame between the settled heights dips under the smaller of them.
  expect(Math.min(...samples)).toBeGreaterThanOrEqual(Math.min(h390, h768) - 2);
});

test("the 768 to 390 fall-back says so under the frame where the toolbar's readout is hidden", async ({
  page,
}) => {
  await openStage(page, "/c/button?vp=768", 700);
  await expect(page.locator("[data-stage-canvas]")).toHaveAttribute(
    "data-vp",
    "390",
  );
  await expect(page.locator("[data-frame-readout]")).toBeHidden();
  await expect(page.locator("[data-frame-caption]")).toBeVisible();
  await expect(page.locator("[data-frame-caption]")).toContainText(
    "768 is too wide here, showing 390",
  );
});

test("the fall-back names the width that is drawn, once, also in Light | Dark", async ({
  page,
}) => {
  await openStage(page, "/c/button?vp=768&view=split", 390);
  await expect(readyFrames(page)).toHaveCount(2, { timeout: 15_000 });
  await expect(page.locator("[data-frame-caption]")).toHaveCount(1);
  const text = (await page.locator("[data-frame-caption]").textContent()) ?? "";
  const named = Number(/showing (\d+)/.exec(text)?.[1]);
  const drawn = await readyFrames(page)
    .first()
    .evaluate((n) => Math.round(n.getBoundingClientRect().width));
  expect(named).toBeGreaterThan(0);
  expect(named).toBe(drawn);
});

test("where the toolbar's readout is hidden the frame says its size even at 100 %", async ({
  page,
}) => {
  await openStage(page, "/c/button?vp=390", 1280);
  await expect(readyFrames(page)).toHaveCount(1, { timeout: 15_000 });
  await expect(page.locator("[data-frame-readout]")).toBeHidden();
  await expect(page.locator("[data-frame-caption]")).toContainText(
    /390\s×\s\d+\spx\s·\s100/,
  );
  // At 1440 the toolbar says it, so the frame says nothing twice.
  await openStage(page, "/c/button?vp=390", 1440);
  await expect(page.locator("[data-frame-readout]")).toBeVisible();
  await expect(page.locator("[data-frame-caption]")).toHaveCount(0);
});

test("switching Single to Light | Dark keeps the first frame where it was", async ({
  page,
}) => {
  await openStage(page, "/c/button?vp=390", 1440);
  await expect(readyFrames(page)).toHaveCount(1, { timeout: 15_000 });
  const before = (await readyFrames(page).first().boundingBox())!;
  await page.evaluate(
    () =>
      (location.hash = location.hash.replace("vp=390", "vp=390&view=split")),
  );
  await expect(readyFrames(page)).toHaveCount(2, { timeout: 15_000 });
  const after = (await readyFrames(page).first().boundingBox())!;
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
});

test("Light and Dark are named in a slim row above each frame, flush with its left edge", async ({
  page,
}) => {
  await openStage(page, "/c/button?vp=390&view=split", 1440);
  await expect(readyFrames(page)).toHaveCount(2, { timeout: 15_000 });
  const labels = page.locator("[data-frame-label]");
  await expect(labels).toHaveText(["Light", "Dark"]);
  for (let i = 0; i < 2; i++) {
    const label = (await labels.nth(i).boundingBox())!;
    const frame = (await readyFrames(page).nth(i).boundingBox())!;
    const outer = (await page
      .locator("[data-frame-box] [data-device]")
      .nth(i)
      .boundingBox())!;
    // Left-aligned with the device's outer edge, wholly above it.
    expect(Math.abs(label.x - outer.x)).toBeLessThan(2);
    expect(label.y + label.height).toBeLessThanOrEqual(outer.y + 0.5);
    expect(label.y + label.height).toBeLessThanOrEqual(frame.y);
  }
});

/** For every Light/Dark label, what the frame's own page draws under the label's rectangle. */
async function underLabels(page: Page) {
  return page.evaluate(() => {
    const out: { label: string; hits: string[]; overlap: boolean }[] = [];
    for (const lab of document.querySelectorAll("[data-frame-label]")) {
      const lr = lab.getBoundingClientRect();
      const f = lab
        .closest("[data-frame-box]")!
        .querySelector("iframe") as HTMLIFrameElement;
      const fr = f.getBoundingClientRect();
      const overlap =
        lr.right > fr.left &&
        lr.left < fr.right &&
        lr.bottom > fr.top &&
        lr.top < fr.bottom;
      const s = fr.width / f.offsetWidth;
      const d = f.contentDocument!;
      const hits = new Set<string>();
      for (let x = lr.left; x <= lr.right; x += 3)
        for (let y = lr.top; y <= lr.bottom; y += 3) {
          const el = d.elementFromPoint((x - fr.left) / s, (y - fr.top) / s);
          if (!el) continue;
          const t = el.closest("svg,img,button,a,input,h1,h2,h3,p,span,[role]");
          if (t && t !== d.body) hits.add(t.tagName);
        }
      out.push({
        label: lab.textContent?.trim() ?? "",
        hits: [...hits],
        overlap,
      });
    }
    return out;
  });
}

test("at a 390 window the Light and Dark names have air from the toolbar and from the card's edge", async ({
  page,
}) => {
  // A phone frame runs edge to edge, so the label row carries its own inset:
  // the chip used to touch the toolbar's divider and sit 1 px inside the card.
  await openStage(page, "/c/sticky-action-bar?view=split", 390);
  await expect(readyFrames(page)).toHaveCount(2, { timeout: 15_000 });
  const gap = await page.evaluate(() => {
    const card = document
      .querySelector("[data-stage-card]")!
      .getBoundingClientRect();
    const canvas = document
      .querySelector("[data-stage-canvas]")!
      .getBoundingClientRect();
    const lab = document
      .querySelector("[data-frame-label]")!
      .getBoundingClientRect();
    return { top: lab.top - canvas.top, left: lab.left - card.left };
  });
  expect(gap.top, "under the toolbar").toBeGreaterThanOrEqual(8);
  expect(gap.left, "from the card's left edge").toBeGreaterThanOrEqual(8);
});

for (const id of ["sticky-action-bar", "list-head"]) {
  for (const win of [390, 1440]) {
    test(`the Light and Dark names never cover ${id}'s own content (${win} window)`, async ({
      page,
    }) => {
      await openStage(page, `/c/${id}?vp=390&view=split`, win);
      await expect(readyFrames(page)).toHaveCount(2, { timeout: 15_000 });
      await page.waitForTimeout(600);
      const under = await underLabels(page);
      expect(under).toHaveLength(2);
      for (const u of under) {
        expect(u.overlap, `${u.label} sits on the screen`).toBe(false);
        expect(u.hits, `${u.label} covers content`).toEqual([]);
      }
    });
  }
}

test("a zoom the ground cannot hold says so: the readout follows the drawn scale, and nothing is offered that cannot be drawn", async ({
  page,
}) => {
  // A full-width field at 390: no room above true size.
  await openStage(page, "/c/date-field?zoom=200", 390);
  const spec = page.locator("[data-stage-canvas] [data-zoom]").first();
  await expect(spec).toHaveAttribute("data-zoom", "1");
  const note = page.locator("[data-zoom-note]");
  await expect(note).toContainText("200");
  await expect(note).toContainText("100");
  await expect(note).toContainText("does not fit here");
  const trigger = page.locator("[data-display-menu]");
  await expect(trigger).toContainText(/200\s%\s→\s100\s%/);
  await trigger.click();
  await expect(page.getByRole("menuitemradio", { name: /150/ })).toBeDisabled();
  await expect(page.getByRole("menuitemradio", { name: /200/ })).toBeDisabled();
  await expect(page.locator("[data-zoom-none]")).toBeVisible();
  await page.keyboard.press("Escape");
  // Where there is room, the trigger and the note name the same figure as data-zoom.
  await openStage(page, "/c/button?zoom=200", 1440);
  const zoom = Number(
    await page
      .locator("[data-stage-canvas] [data-zoom]")
      .first()
      .getAttribute("data-zoom"),
  );
  const pct = Math.round(zoom * 100);
  await expect(page.locator("[data-zoom-note]")).toContainText(`${pct}`);
  const shown = (await page.locator("[data-display-menu]").textContent())!;
  expect(shown.replace(/\s/g, " ")).toContain(
    pct === 200 ? "200 %" : `200 % → ${pct} %`,
  );
});

for (const [id, cap] of [
  ["close-button", 120],
  ["gate-line", 110],
] as const) {
  test(`${id}'s own zoom cap (${cap} %) is the one figure the corner note, the trigger and the scale all name`, async ({
    page,
  }) => {
    // The cap held the drawn scale at 120 % or 110 % while the note said
    // "shown at 120 %" and the trigger "200 % → 185 %": three numbers on one stage.
    await openStage(page, `/c/${id}?zoom=200`, 1440);
    const spec = page.locator("[data-stage-canvas] [data-zoom]").first();
    await expect(spec).toHaveAttribute("data-zoom", String(cap / 100));
    const note = page.locator("[data-zoom-note]");
    await expect(note).toContainText(`200`);
    await expect(note).toContainText(`${cap}`);
    // Worded by its cause: the component's cap, not the stage's room.
    await expect(note).toContainText("this component's most");
    await expect(note).not.toContainText("does not fit");
    await expect(page.locator("[data-display-menu]")).toContainText(
      new RegExp(`200\\s%\\s→\\s${cap}\\s%`),
    );
    // What the component's cap rules out is not offered.
    await page.locator("[data-display-menu]").click();
    await expect(
      page.getByRole("menuitemradio", { name: /150/ }),
    ).toBeDisabled();
    await expect(
      page.getByRole("menuitemradio", { name: /200/ }),
    ).toBeDisabled();
    await expect(page.locator("[data-zoom-cap]")).toContainText(`${cap}`);
  });
}

test("the first frame of a component is as tall as the specimen was inline, not the minimum, so the stage does not jump", async ({
  page,
}) => {
  // The frame's document is held back, so only the page's own guess is on screen.
  await page.route("**/frame.html*", async (route) => {
    await new Promise((r) => setTimeout(r, 2500));
    await route.continue();
  });
  await openStage(page, "/c/entity-list", 1440);
  await page.evaluate(() => (location.hash = "#/c/entity-list?vp=390"));
  await expect(page.locator("[data-frame-skeleton]")).toBeVisible();
  const first = await page
    .locator("[data-stage-canvas] iframe")
    .first()
    .evaluate((f) => Math.round(f.getBoundingClientRect().height));
  // FIT_MIN is 320: a specimen taller than that at a phone's width seeds a taller first frame.
  expect(first).toBeGreaterThan(400);
});

test("a frame follows the page's single-key setting: with the keys off, N in a kept frame is not swallowed", async ({
  page,
}) => {
  await openStage(page, "/c/button?vp=390", 1440);
  await expect(readyFrames(page)).toHaveCount(1, { timeout: 15_000 });
  const frame = (await (await page
    .locator("[data-stage-canvas] iframe")
    .first()
    .elementHandle())!.contentFrame())!;
  // Record whether a keydown of N is cancelled in the frame (the frame cancelled the keys it forwarded).
  await frame.evaluate(() => {
    const w = window as unknown as { __cancelled: boolean[] };
    w.__cancelled = [];
    window.addEventListener("keydown", (e) => {
      if (e.key === "n") w.__cancelled.push(e.defaultPrevented);
    });
  });
  const cancelled = () =>
    frame.evaluate(
      () => (window as unknown as { __cancelled: boolean[] }).__cancelled,
    );
  await frame.locator("button").first().focus();
  await page.keyboard.press("n");
  await expect.poll(cancelled).toEqual([true]);
  // Turn the single keys off on the page, in the Keyboard list's checkbox.
  await page.keyboard.press("?");
  await page
    .locator("[data-keys-switch]")
    .getByText("Single-key shortcuts")
    .click();
  await page.keyboard.press("Escape");
  await frame.locator("button").first().focus();
  await page.keyboard.press("n");
  // The frame learnt it by message (no reload): N is no longer swallowed there.
  await expect.poll(cancelled).toEqual([true, false]);
  // The page ran the first N (dark) and nothing after it: the key does nothing at all.
  expect(
    await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    ),
  ).toBe(true);
});
