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
