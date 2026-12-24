/**
 * The sticky-action-bar folder's share of the list family's fit sweep
 * (register.ts), and where the bar stands when `staticFrom` names a container
 * width: a phone's foot, the foot of a window whose page is still too narrow,
 * and the side column.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "../../_helpers/story-url";
import { folderCases } from "./register";
import { stickyActionBar } from "./sticky-action-bar";

for (const { c, run } of folderCases(stickyActionBar))
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, run);
  });

/** The boxes of the "Beside the content" story, in window px. */
function boxes(page: Page) {
  return page.evaluate(() => {
    const el = (sel: string) => document.querySelector<HTMLElement>(sel)!;
    const box = (sel: string) => {
      const { left, right, top, bottom, height } =
        el(sel).getBoundingClientRect();
      return { left, right, top, bottom, height };
    };
    const bar = getComputedStyle(el('[data-slot="sticky-action-bar"]'));
    return {
      position: bar.position,
      fill: bar.backgroundColor,
      padding: bar.padding,
      bar: box('[data-slot="sticky-action-bar"]'),
      spacer: box('[data-slot="sticky-action-bar-reserve"]'),
      frame: box('[data-testid="beside-frame"]'),
      container: box('[data-testid="beside-page"]'),
      main: box('[data-testid="beside-main"]'),
      side: box('[data-testid="beside-side"]'),
      window: { width: innerWidth, height: innerHeight },
    };
  });
}

test.describe("staticFrom at a container width", () => {
  for (const width of [390, 768, 1280, 3440]) {
    const beside = width >= 1280;
    test(`${width}: ${beside ? "in the side column" : "pinned to the foot"}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: width > 1280 ? 1440 : 800 });
      await page.goto(
        storyUrl("components-page-frames-stickyactionbar--beside-content"),
      );
      await page.locator('[data-slot="sticky-action-bar"]').waitFor();
      if (beside) {
        const b = await boxes(page);
        expect(b.position).toBe("static");
        expect(b.side.left, "the side column exists").toBeGreaterThan(
          b.main.right,
        );
        expect(b.bar.left).toBeCloseTo(b.side.left, 0);
        expect(b.bar.right).toBeCloseTo(b.side.right, 0);
        expect(b.bar.bottom, "on the first screen").toBeLessThan(
          b.frame.bottom,
        );
        expect(b.padding).toBe("0px");
        expect(b.fill).toBe("rgba(0, 0, 0, 0)");
        expect(b.spacer.height, "nothing to reserve").toBe(0);
        // A very wide window: the page keeps the list width and stands in
        // the middle; the room goes beside it, not into the rows.
        expect(
          b.container.right - b.container.left,
          "the page keeps its measure",
        ).toBeLessThanOrEqual(1200);
        // A scrollbar may stand on one side of it.
        expect(
          Math.abs(
            b.frame.right -
              b.container.right -
              (b.container.left - b.frame.left),
          ),
          "in the middle of the window",
        ).toBeLessThanOrEqual(16);
        return;
      }
      const framed = await boxes(page);
      expect(framed.position).toBe("fixed");
      expect(framed.side.top, "one column").toBeGreaterThan(framed.main.bottom);
      expect(framed.bar.bottom).toBeCloseTo(framed.frame.bottom, 0);
      expect(framed.spacer.height).toBeCloseTo(framed.bar.height, 0);
      expect(
        framed.container.bottom,
        "the page runs on under the bar",
      ).toBeGreaterThan(framed.frame.bottom);

      // Without the frame that plays the window, the query container is the
      // only box left that could hold the bar: it reaches the real window.
      await page
        .getByTestId("beside-frame")
        .evaluate((el) => (el.style.contain = "none"));
      const free = await boxes(page);
      expect(free.bar.left).toBe(0);
      expect(free.bar.right).toBe(free.window.width);
      expect(free.bar.bottom).toBe(free.window.height);
    });
  }
});

/** Where the bar, the navigation and the page's content stand, in window px. */
async function inShell(page: Page, width: number, args: string) {
  await page.setViewportSize({ width, height: 700 });
  const story = "components-page-frames-stickyactionbar--in-app-shell";
  await page.goto(`${storyUrl(story)}&args=${args}`);
  await page.locator('[data-slot="app-shell"][data-measured]').waitFor();
  return page.evaluate(() => {
    const el = (sel: string) => document.querySelector<HTMLElement>(sel);
    const box = (sel: string) => el(sel)?.getBoundingClientRect();
    const panel = el('[data-slot="app-shell-nav-panel"]');
    const docked = !!panel?.checkVisibility();
    const bar = box('[data-slot="sticky-action-bar"]')!;
    const style = getComputedStyle(el('[data-slot="sticky-action-bar"]')!);
    const buttons = document.querySelectorAll(
      '[data-slot="sticky-action-bar"] [data-slot="button"]',
    );
    const content = box('[data-testid="shell-content"]')!;
    // Every link of the panel on the screen, by what lies on top at its centre.
    const links = [...(panel?.querySelectorAll("a[href]") ?? [])].filter(
      (a) =>
        a.checkVisibility() && a.getBoundingClientRect().bottom <= innerHeight,
    );
    const covered = links
      .filter((a) => {
        const { x, y, width: w, height: h } = a.getBoundingClientRect();
        const top = document.elementFromPoint(x + w / 2, y + h / 2);
        return !panel!.contains(top);
      })
      .map((a) => a.textContent!.trim());
    return {
      docked,
      links: links.length,
      covered,
      navEnd: docked ? panel!.getBoundingClientRect().right : 0,
      bar: { left: bar.left, right: bar.right, bottom: bar.bottom },
      padding: [style.paddingLeft, style.paddingRight],
      actionsEnd: buttons[buttons.length - 1]!.getBoundingClientRect().right,
      contentEnd: content.right,
      window: { width: innerWidth, height: innerHeight },
    };
  });
}

test.describe("in an app shell", () => {
  for (const [width, desktop, docked] of [
    [390, "inset", false],
    [700, "hidden", true],
    [700, "inset", true],
    [820, "inset", true],
    [1280, "inset", true],
  ] as const)
    test(`${width}, ${desktop}: beside the navigation, its last action on the page's column`, async ({
      page,
    }) => {
      const s = await inShell(page, width, `desktop:${desktop}`);
      expect(s.docked, "the rail or the sidebar shows").toBe(docked);
      if (docked) expect(s.links, "the panel holds links").toBeGreaterThan(4);
      expect(s.covered, "links under the bar").toEqual([]);
      expect(s.bar.left).toBeCloseTo(s.navEnd, 0);
      expect(s.actionsEnd).toBeCloseTo(s.contentEnd, 0);
      if (docked) expect(s.bar.bottom).toBeCloseTo(s.window.height, 0);
    });

  // Narrower than the page's cap, so the column ends where the page ends.
  test("1100 with the links in the top bar: no room for a sidebar", async ({
    page,
  }) => {
    const s = await inShell(page, 1100, "desktop:inset;navigation:top");
    expect(s.docked).toBe(false);
    expect(s.bar.left).toBe(0);
    expect(s.padding[0]).toBe(s.padding[1]);
    expect(s.actionsEnd).toBeCloseTo(s.contentEnd, 0);
  });
});
