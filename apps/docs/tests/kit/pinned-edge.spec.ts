/**
 * The edge of a pinned bar (`data-aurora-pinned`), measured in painted pixels:
 * `fade` dissolves what runs beneath, `line` cuts it with one row in the ink's
 * share. Either way nothing of the page shows in the bar, and at rest no bar
 * has an edge.
 */
import { expect, test, type Page } from "@playwright/test";
import { apart, beneath, rows, type Rgb } from "./_helpers/pixels";
import { storyUrl } from "./_helpers/story-url";

const EDGE = "foundations-pinned-regions--edge";
const SHELL = "components-page-frames-appshell--playground";
const GRADIENT = "foundations-pinned-regions--gradient";
const LIST_HEAD = "components-data-display-listhead--in-shell";
const COLUMN_HEAD = "components-data-display-entitylist--column-header";
const TABLE = "components-data-display-table--sticky-head-stuck";

const frame = (page: Page, edge: string) =>
  page.locator(`[data-edge-frame="${edge}"]`);

async function openEdges(page: Page, theme: "Light" | "Dark", top: number) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(storyUrl(EDGE, theme), { waitUntil: "load" });
  for (const edge of ["fade", "line"]) {
    const box = frame(page, edge);
    await box.evaluate((el, to) => (el.scrollTop = to), top);
    const head = box.locator('[data-bar="head"]');
    if (top > 0) await expect(head).toHaveAttribute("data-stuck", "");
    else await expect(head).not.toHaveAttribute("data-stuck");
  }
}

const showRows = (page: Page, shown: boolean) =>
  page.evaluate((on) => {
    for (const el of document.querySelectorAll<HTMLElement>("[data-rows]"))
      el.style.visibility = on ? "" : "hidden";
  }, shown);

/** The rows of the window round a bar's edge: 6 of the bar, then 30 outside it, from the bar outwards. */
async function edgeOf(
  page: Page,
  edge: string,
  bar: "head" | "foot",
): Promise<Rgb[]> {
  const box = (await frame(page, edge)
    .locator(`[data-bar="${bar}"]`)
    .boundingBox())!;
  const x = box.x + box.width * 0.3;
  const across = Math.round(box.width * 0.3);
  if (bar === "head") return rows(page, x, box.y + box.height - 6, across, 36);
  return (await rows(page, x, box.y - 30, across, 36)).reverse();
}

for (const theme of ["Light", "Dark"] as const) {
  test(`${theme}: line draws one row on the bar's edge, fade draws none`, async ({
    page,
  }) => {
    await openEdges(page, theme, 210);
    await showRows(page, false);
    for (const bar of ["head", "foot"] as const) {
      const line = await edgeOf(page, "line", bar);
      // The bar is one colour up to its last row, and that row is the line.
      expect(apart(line.slice(0, 4), line.slice(1, 5)), bar).toBeLessThan(1);
      expect(apart([line[5]!], [line[4]!]), bar).toBeGreaterThan(8);
      const fade = await edgeOf(page, "fade", bar);
      expect(apart(fade.slice(0, 5), fade.slice(1, 6)), bar).toBeLessThan(1);
    }
  });

  test(`${theme}: the page is whole up to the line and shows in no bar`, async ({
    page,
  }) => {
    await openEdges(page, theme, 210);
    const look = async (edge: string) => [
      await edgeOf(page, edge, "head"),
      await edgeOf(page, edge, "foot"),
    ];
    const withRows = { line: await look("line"), fade: await look("fade") };
    await showRows(page, false);
    const without = { line: await look("line"), fade: await look("fade") };
    for (const i of [0, 1])
      for (const edge of ["line", "fade"] as const)
        expect(
          apart(withRows[edge][i]!.slice(0, 6), without[edge][i]!.slice(0, 6)),
          `${edge}, bar ${i}`,
        ).toBeLessThanOrEqual(1);
    // Without the bars the same rows of the page: a line leaves them as they are, a fade does not.
    await showRows(page, true);
    await page.evaluate(() => {
      for (const el of document.querySelectorAll<HTMLElement>("[data-bar]"))
        el.style.visibility = "hidden";
    });
    const bare = { line: await look("line"), fade: await look("fade") };
    for (const i of [0, 1])
      expect(
        apart(withRows.line[i]!.slice(6), bare.line[i]!.slice(6)),
        `line, bar ${i}`,
      ).toBeLessThanOrEqual(1);
    expect(
      Math.max(
        ...[0, 1].map((i) =>
          apart(withRows.fade[i]!.slice(6), bare.fade[i]!.slice(6)),
        ),
      ),
      "the fade covers what is under it",
    ).toBeGreaterThan(4);
  });
}

test("at the top of the page the head has no line", async ({ page }) => {
  await openEdges(page, "Light", 0);
  await showRows(page, false);
  const head = await edgeOf(page, "line", "head");
  expect(apart(head.slice(0, 5), head.slice(1, 6))).toBeLessThan(1);
});

for (const width of [390, 1440, 3440])
  for (const edge of ["fade", "line"])
    test(`the app frame at ${width} px, ${edge}: nothing of the page shows in its bars`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(storyUrl(SHELL), { waitUntil: "load" });
      await page.evaluate(
        (value) => (document.documentElement.dataset["auroraPinned"] = value),
        edge,
      );
      const shell = page.locator('[data-slot="app-shell"]');
      await expect(shell).toHaveAttribute("data-measured", "");
      const shows = await beneath(page);
      const box = async (name: string) =>
        (await page.locator(`[data-slot="app-shell-${name}"]`).boundingBox())!;
      const top = await box("topbar");
      expect((await shows(top.y, top.y + top.height)).flat).toBeLessThanOrEqual(
        1,
      );
      // Clear of both bars the page lies bare: the measure sees something.
      expect((await shows(400, 440)).flat).toBeGreaterThan(200);
      if (width === 390) {
        const foot = await box("bottom-bar");
        expect((await shows(Math.ceil(foot.y))).flat).toBeLessThanOrEqual(1);
      }
    });

const setEdge = (page: Page, edge: string) =>
  page.evaluate(
    (value) => (document.documentElement.dataset["auroraPinned"] = value),
    edge,
  );

/** How many rows of a band the line changes, against the same band with a fade. */
async function lineRows(
  page: Page,
  read: () => Promise<Rgb[]>,
): Promise<number> {
  await setEdge(page, "fade");
  const fade = await read();
  await setEdge(page, "line");
  const line = await read();
  return line.filter((rgb, i) => apart([rgb], [fade[i]!]) > 4).length;
}

// The page itself is hidden, so the ground under the bar is one colour and a
// fade over it cannot be seen: what differs is the line, one row and no more.
for (const [frame, theme] of [
  ["sheet", "Light"],
  ["sheet", "Dark"],
  ["tone", "Light"],
  ["blend", "Light"],
] as const)
  test(`the app frame's top bar ends with one line: ${frame}, ${theme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${storyUrl(SHELL, theme)}&args=frame:${frame}`, {
      waitUntil: "load",
    });
    const bar = page.locator('[data-slot="app-shell-topbar"]');
    await expect(page.locator('[data-slot="app-shell"]')).toHaveAttribute(
      "data-measured",
      "",
    );
    await page.evaluate(() => window.scrollTo(0, 160));
    await expect(bar).toHaveAttribute("data-scrolled", "");
    await page.addStyleTag({
      content:
        '[data-slot="app-shell-main"] > * { visibility: hidden !important }',
    });
    const box = (await bar.boundingBox())!;
    const read = () =>
      rows(
        page,
        box.x + box.width * 0.4,
        box.y + box.height - 6,
        Math.round(box.width * 0.2),
        36,
      );
    expect(await lineRows(page, read)).toBe(1);
  });

test("the phone's bottom bar draws the line while the page runs under it, with and without a hairline of its own", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(storyUrl(SHELL), { waitUntil: "load" });
  const bar = page.locator('[data-slot="app-shell-bottom-bar"]');
  await expect(bar).toHaveAttribute("data-scrolled", "");
  await page.addStyleTag({
    content:
      '[data-slot="app-shell-main"] > * { visibility: hidden !important }',
  });
  const box = (await bar.boundingBox())!;
  // Clear of the centre action, which stands over the bar's edge.
  const read = () => rows(page, box.x + 8, box.y - 8, 90, 14);
  await setEdge(page, "line");
  const both = await read();
  // One row, on the bar's first: the hairline the bar has at rest stands down for it.
  expect(both.filter((rgb) => apart([rgb], [both[0]!]) > 8)).toHaveLength(1);
  expect(apart([both[8]!], [both[7]!])).toBeGreaterThan(8);
  await page.evaluate(() =>
    document.documentElement.style.setProperty(
      "--au-bottom-nav-edge",
      "transparent",
    ),
  );
  expect(apart(await read(), both)).toBeLessThan(1);
});

for (const theme of ["Light", "Dark"] as const)
  for (const width of [390, 1440])
    test(`on a page with a gradient both bars end with one line: ${theme}, ${width} px`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 844 });
      await page.goto(storyUrl(GRADIENT, theme), { waitUntil: "load" });
      await page.locator("[data-scroller]").evaluate((el) => {
        el.scrollTop = 300;
      });
      const head = page.locator('[data-bar="head"]');
      const foot = page.locator('[data-bar="foot"]');
      await expect(head).toHaveAttribute("data-stuck", "");
      await expect(foot).toHaveAttribute("data-scrolled", "");
      await page.addStyleTag({
        content:
          "[data-scroller] li, [data-scroller] ul { visibility: hidden !important }",
      });
      const top = (await head.boundingBox())!;
      const end = (await foot.boundingBox())!;
      for (const [x, y] of [
        [top.x + 160, top.y + top.height - 6],
        [end.x + 16, end.y - 30],
      ] as const)
        expect(await lineRows(page, () => rows(page, x, y, 120, 36))).toBe(1);
    });

for (const theme of ["Light", "Dark"] as const)
  test(`a list's stuck head has the line on its last row: ${theme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(storyUrl(LIST_HEAD, theme), { waitUntil: "load" });
    await expect(page.locator('[data-slot="app-shell"]')).toHaveAttribute(
      "data-measured",
      "",
    );
    await setEdge(page, "line");
    await page.evaluate(() => window.scrollTo(0, 647));
    const head = page.locator('[data-slot="list-head-bar"][data-stuck]');
    await expect(head).toHaveCount(1);
    const box = (await head.boundingBox())!;
    const last = await rows(
      page,
      box.x + 4,
      Math.round(box.y + box.height) - 4,
      8,
      4,
    );
    expect(apart(last.slice(0, 2), last.slice(1, 3))).toBeLessThan(1);
    expect(apart([last[3]!], [last[2]!])).toBeGreaterThan(8);
  });

test("an app's own colour for the bottom bar's hairline, named on the bar, stays while the page is under it", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(storyUrl(SHELL), { waitUntil: "load" });
  await expect(
    page.locator('[data-slot="app-shell-bottom-bar"]'),
  ).toHaveAttribute("data-scrolled", "");
  await page.addStyleTag({
    content:
      '[data-slot="bottom-nav"] { --au-bottom-nav-edge: rgb(255, 0, 0) } [data-slot="app-shell-main"] > * { visibility: hidden !important }',
  });
  const box = (await page
    .locator('[data-slot="bottom-nav-row"]')
    .boundingBox())!;
  const first = async () =>
    (await rows(page, box.x + 8, Math.round(box.y), 60, 1))[0]!;
  expect(apart([await first()], [[255, 0, 0]])).toBeLessThan(1);
  await setEdge(page, "line");
  expect(apart([await first()], [[255, 0, 0]])).toBeGreaterThan(100);
});

for (const theme of ["Light", "Dark"] as const)
  test(`EntityList's stuck column head has the line on its last row: ${theme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    // On a phone the rows carry their own words, and there is no head.
    await page.setViewportSize({ width: 1440, height: 844 });
    await page.goto(storyUrl(COLUMN_HEAD, theme), { waitUntil: "load" });
    await setEdge(page, "line");
    await page
      .getByTestId("entity-list-header-scroller")
      .evaluate((el) => el.scrollTo(0, 400));
    const head = page.locator('[data-slot="entity-list-header"]');
    await expect(head).toHaveAttribute("data-stuck", "");
    const box = (await head.boundingBox())!;
    const last = await rows(
      page,
      box.x + 3,
      Math.round(box.y + box.height) - 4,
      8,
      4,
    );
    expect(apart(last.slice(0, 2), last.slice(1, 3))).toBeLessThan(1);
    expect(apart([last[3]!], [last[2]!])).toBeGreaterThan(8);
  });

test("custom with a fade and a line has the fade alone: the shell's bars in each frame, a list head, a Table", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const custom = (line: string) =>
    page.evaluate((share) => {
      const root = document.documentElement;
      root.dataset["auroraPinned"] = "custom";
      root.style.setProperty("--au-pinned-fade", "8px");
      root.style.setProperty("--au-pinned-line", share);
    }, line);
  for (const [story, width, args] of [
    [SHELL, 390, ""],
    [SHELL, 1440, "&args=frame:sheet"],
    [SHELL, 1440, "&args=frame:tone"],
    [SHELL, 1440, "&args=frame:blend"],
    [LIST_HEAD, 390, ""],
    [TABLE, 1440, ""],
  ] as const) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(`${storyUrl(story)}${args}`, { waitUntil: "load" });
    if (story !== TABLE)
      await expect(page.locator('[data-slot="app-shell"]')).toHaveAttribute(
        "data-measured",
        "",
      );
    else
      await expect(
        page.locator('[data-slot="table"][data-head-stuck]').first(),
      ).toBeVisible();
    if (story !== TABLE)
      await page.evaluate(
        (top) => window.scrollTo(0, top),
        story === LIST_HEAD ? 647 : 160,
      );
    await custom("0%");
    await page.waitForTimeout(300);
    const band = () => rows(page, width * 0.3, 0, 100, 844);
    const without = await band();
    await custom("40%");
    expect(
      apart(await band(), without),
      `${story}${args}, ${width}`,
    ).toBeLessThan(1);
  }
});

test("a Table's stuck head ends with the line", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(storyUrl(TABLE), { waitUntil: "load" });
  const table = page.locator('[data-slot="table"][data-head-stuck]').first();
  await expect(table).toBeVisible();
  await setEdge(page, "line");
  const edge = () =>
    table
      .locator("thead tr:last-child > th")
      .first()
      .evaluate((el) => {
        const own = getComputedStyle(el, "::before");
        return { height: own.blockSize, opacity: own.opacity };
      });
  await expect.poll(edge).toEqual({ height: "1px", opacity: "1" });
  await page.addStyleTag({
    content:
      '[data-slot="table"] tbody > * { visibility: hidden !important } [data-slot="table"] tbody :is(tr, td, th)::after { content: none !important }',
  });
  // The cells stick, not the head around them.
  const box = (await table
    .locator("thead tr:last-child > th")
    .first()
    .boundingBox())!;
  const read = () => rows(page, box.x + 24, box.y + box.height - 4, 200, 30);
  expect(await lineRows(page, read)).toBe(1);
});

test("custom takes a bare 0 as no fade, and a firmer line", async ({
  page,
}) => {
  await openEdges(page, "Light", 210);
  await showRows(page, false);
  const line = await edgeOf(page, "line", "head");
  await frame(page, "line").evaluate((el) => {
    el.dataset["auroraPinned"] = "custom";
    el.style.setProperty("--au-pinned-fade", "0");
    el.style.setProperty("--au-pinned-line", "40%");
  });
  const own = await edgeOf(page, "line", "head");
  expect(apart(own.slice(0, 5), line.slice(0, 5))).toBeLessThan(1);
  expect(line[5]![0] - own[5]![0]).toBeGreaterThan(20);
  expect(apart(own.slice(6), line.slice(6))).toBeLessThan(1);
});

test("a theme island inside a line scope keeps the line", async ({ page }) => {
  await page.goto(storyUrl(EDGE), { waitUntil: "load" });
  await setEdge(page, "line");
  const fade = await page.evaluate(() => {
    const brand =
      document
        .querySelector("[data-aurora-brand]")
        ?.getAttribute("data-aurora-brand") ?? "aurora";
    const island = document.createElement("div");
    island.setAttribute("data-aurora-brand", brand);
    island.setAttribute("data-aurora-mode", "dark");
    document.body.append(island);
    return getComputedStyle(island).getPropertyValue("--au-pinned-fade");
  });
  expect(fade.trim()).toBe("0px");
});

test("forced colours: the line is drawn, and a fade draws none", async ({
  page,
}) => {
  await openEdges(page, "Light", 210);
  await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
  await showRows(page, false);
  for (const bar of ["head", "foot"] as const) {
    const line = await edgeOf(page, "line", bar);
    expect(apart([line[5]!], [line[4]!]), bar).toBeGreaterThan(100);
    const fade = await edgeOf(page, "fade", bar);
    expect(apart(fade.slice(0, 5), fade.slice(1, 6)), bar).toBeLessThan(1);
    // The fade's far end stays as good as nothing.
    expect(apart(fade.slice(6, 35), fade.slice(7, 36)), bar).toBeLessThan(16);
  }
});
