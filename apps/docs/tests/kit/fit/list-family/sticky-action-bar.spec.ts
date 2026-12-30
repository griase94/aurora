/**
 * The sticky-action-bar folder's share of the list family's fit sweep
 * (register.ts), and where the bar stands when `staticFrom` names a container
 * width: a phone's foot, the foot of a window whose page is still too narrow,
 * and the side column.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { beneath } from "../../_helpers/pixels";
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

/**
 * Where the bar, the navigation and the page's content stand in the window, as
 * distances from its start edge: the left one, or the right one in RTL. The
 * window is the box a pinned element is laid out in, asked with a probe: the
 * shell reserves the scrollbar's gutter, and `clientWidth` leaves a gutter
 * without a scrollbar out.
 */
async function inShell(
  page: Page,
  width: number,
  args: string,
  dir: "ltr" | "rtl" = "ltr",
) {
  await page.setViewportSize({ width, height: 700 });
  // The bar's box is read once; the sidebar's width must not be under way.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const story = "components-page-frames-stickyactionbar--in-app-shell";
  await page.goto(`${storyUrl(story)}&args=${args}`);
  await page.locator('[data-slot="app-shell"][data-measured]').waitFor();
  // The story's AuroraRoot writes `dir` from its locale, so the page's own
  // would not reach the shell.
  await page.evaluate((value) => {
    const root = document.querySelector<HTMLElement>(
      '[data-slot="aurora-root"]',
    )!;
    document.documentElement.dir = root.dir = value;
  }, dir);
  return page.evaluate(() => {
    const shell = document.querySelector('[data-slot="app-shell"]')!;
    const rtl = getComputedStyle(shell).direction === "rtl";
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;inset:0;visibility:hidden";
    document.body.append(probe);
    const view = probe.getBoundingClientRect();
    probe.remove();
    const el = (sel: string) => document.querySelector<HTMLElement>(sel);
    /** An element's start and end, from the window's start edge. */
    const span = (e: Element) => {
      const box = e.getBoundingClientRect();
      const [start, end] = rtl
        ? [view.right - box.right, view.right - box.left]
        : [box.left - view.left, box.right - view.left];
      return { start, end, bottom: box.bottom };
    };
    const panel = el('[data-slot="app-shell-nav-panel"]');
    const docked = !!panel?.checkVisibility();
    const bar = el('[data-slot="sticky-action-bar"]')!;
    const style = getComputedStyle(bar);
    const buttons = bar.querySelectorAll('[data-slot="button"]');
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
      rtl,
      nav: el('[data-slot="app-shell"]')!.dataset.navigation,
      docked,
      links: links.length,
      covered,
      navEnd: docked ? span(panel!).end : 0,
      // The page's own box: in `frame="sheet"` the ground parts it from the window.
      page: span(el('[data-slot="app-shell-main"]')!),
      position: style.position,
      bar: span(bar),
      padding: [style.paddingLeft, style.paddingRight],
      // Where the bar's own content may begin: its box less its line, which it
      // has on a sheet, and its padding.
      actionsFrom:
        span(bar).start +
        parseFloat(rtl ? style.borderRightWidth : style.borderLeftWidth) +
        parseFloat(rtl ? style.paddingRight : style.paddingLeft),
      contentStart: span(el('[data-testid="shell-content"]')!).start,
      actionsEnd: span(buttons[buttons.length - 1]!).end,
      contentEnd: span(el('[data-testid="shell-content"]')!).end,
      window: { width: view.width, height: view.height },
    };
  });
}

/** Pinned until its page is 60rem wide, then a row of that page. */
const STATIC = "desktop:static;staticFrom:60rem";
/**
 * The sidebar already from 64rem, and the same folded to a rail. The shell is
 * asked at 1040, not at 1024: a scrollbar takes up to 15 px of it. Beside a
 * folded sidebar the page is then over 60rem wide, so the bar waits for 64rem.
 */
const OPEN = `${STATIC};sidebarFrom:lg`;
const FOLDED = "desktop:static;staticFrom:64rem;sidebarFrom:lg;collapsed:!true";

test.describe("in an app shell", () => {
  /** The widths of the bar's own line: top, right, bottom, left. */
  const line = (page: Page) =>
    page.locator('[data-slot="sticky-action-bar"]').evaluate((el) => {
      const style = getComputedStyle(el);
      return [
        style.borderTopWidth,
        style.borderRightWidth,
        style.borderBottomWidth,
        style.borderLeftWidth,
      ].join(" ");
    });
  const NONE = "0px 0px 0px 0px";
  const ON_A_SHEET = "0px 1px 1px 1px";

  for (const [width, args, nav, dir] of [
    [390, "desktop:inset", "bottom"],
    [700, "desktop:hidden", "rail"],
    [700, "desktop:inset", "rail"],
    [820, "desktop:inset", "rail"],
    [1280, "desktop:inset", "sidebar"],
    [1280, "desktop:inset;collapsed:!true", "rail"],
    [768, STATIC, "rail"],
    [820, STATIC, "rail"],
    [1024, STATIC, "rail"],
    [1040, OPEN, "sidebar"],
    [1040, FOLDED, "rail"],
    [768, STATIC, "rail", "rtl"],
    [820, STATIC, "rail", "rtl"],
    [1040, OPEN, "sidebar", "rtl"],
    [1040, FOLDED, "rail", "rtl"],
  ] as const)
    test(`${width}, ${args}${dir ? `, ${dir}` : ""}: beside the ${nav === "bottom" ? "window's edge" : nav}, its last action on the page's column`, async ({
      page,
    }) => {
      const s = await inShell(page, width, args, dir);
      const docked = nav !== "bottom";
      expect(s.rtl, "the shell reads the asked direction").toBe(dir === "rtl");
      expect(s.nav).toBe(nav);
      expect(s.position, "pinned").toBe("fixed");
      expect(s.docked, "the rail or the sidebar shows").toBe(docked);
      if (docked) expect(s.links, "the panel holds links").toBeGreaterThan(4);
      expect(s.covered, "links under the bar").toEqual([]);
      // From a rail on the page is a sheet, and the bar stands on it.
      const ground = s.window.width - s.page.end;
      if (docked) expect(ground, "the sheet's ground").toBeGreaterThan(4);
      expect(s.bar.start).toBeCloseTo(s.navEnd, 0);
      expect(s.bar.end).toBeCloseTo(s.page.end, 0);
      expect(s.actionsFrom).toBeCloseTo(s.contentStart, 0);
      expect(s.actionsEnd).toBeCloseTo(s.contentEnd, 0);
      if (docked) expect(s.bar.bottom).toBeCloseTo(s.window.height - ground, 0);
    });

  // Free room beside the column: the bar still spans the page, a sheet from a rail on.
  for (const [width, args, dir] of [
    [1280, "page:form"],
    [1440, "page:form"],
    [1920, "page:list"],
    [1920, "page:list;anchor:centred"],
    [3440, "page:list"],
    [3440, "page:wide"],
    [3440, "page:list;frame:blend"],
    [3440, "page:list", "rtl"],
    [3440, "page:list;anchor:centred", "rtl"],
  ] as const)
    test(`${width}, ${args}${dir ? `, ${dir}` : ""}: the actions end on the column of a page narrower than the window`, async ({
      page,
    }) => {
      const s = await inShell(page, width, `desktop:inset;${args}`, dir);
      expect(s.bar.start).toBeCloseTo(s.navEnd, 0);
      expect(s.bar.end).toBeCloseTo(s.page.end, 0);
      expect(
        s.window.width - s.contentEnd,
        "room beside the column",
      ).toBeGreaterThan(100);
      expect(s.actionsFrom).toBeCloseTo(s.contentStart, 0);
      expect(s.actionsEnd).toBeCloseTo(s.contentEnd, 0);
    });

  // A pane or a navigation beside the content: the actions keep to the content.
  for (const [width, args, dir] of [
    [1440, "page:form;beside:aside"],
    [1440, "page:list;beside:both"],
    [1920, "page:form;beside:both;anchor:centred"],
    [3440, "page:list;beside:both", "rtl"],
    [820, "page:form;beside:both"],
    [390, "page:form;beside:both"],
  ] as const)
    test(`${width}, ${args}${dir ? `, ${dir}` : ""}: the actions keep to the content beside a pane`, async ({
      page,
    }) => {
      const s = await inShell(page, width, `desktop:inset;${args}`, dir);
      expect(s.bar.end).toBeCloseTo(s.page.end, 0);
      expect(s.actionsFrom).toBeCloseTo(s.contentStart, 0);
      expect(s.actionsEnd).toBeCloseTo(s.contentEnd, 0);
      if (width >= 1440)
        expect(
          s.window.width - s.contentEnd,
          "the pane stands beside the content",
        ).toBeGreaterThan(300);
    });

  // A main that scrolls has the scrollbar inside, and the bar counts it: on a sheet
  // it covers the scrollbar's foot, without one it is pinned to the window.
  for (const [width, args, dir] of [
    [1440, "page:form;scroll:main"],
    [1920, "page:list;scroll:main;anchor:centred"],
    [1440, "page:form;scroll:main;navigation:top"],
    [1920, "page:list;scroll:main;beside:aside", "rtl"],
    [820, "page:list;scroll:main"],
    [1440, "page:form;scroll:main;frame:blend"],
    [1440, "page:form;scroll:main;frame:tone"],
  ] as const)
    test(`${width}, ${args}${dir ? `, ${dir}` : ""}: the actions stand on the column of a page that scrolls in the shell`, async ({
      page,
    }) => {
      const s = await inShell(page, width, `desktop:inset;${args}`, dir);
      expect(s.actionsFrom).toBeCloseTo(s.contentStart, 0);
      expect(s.actionsEnd).toBeCloseTo(s.contentEnd, 0);
    });

  test("bar and actions follow a window that is drawn narrower and a sidebar that folds", async ({
    page,
  }) => {
    await inShell(page, 1280, "desktop:inset;page:form");
    /** The bar's start less the navigation's end, the last action's end less the content's. */
    const apart = () =>
      page.evaluate(() => {
        const box = (sel: string) =>
          [...document.querySelectorAll(sel)].at(-1)!.getBoundingClientRect();
        const bar = '[data-slot="sticky-action-bar"]';
        return Math.max(
          Math.abs(
            box(bar).left - box('[data-slot="app-shell-nav-panel"]').right,
          ),
          Math.abs(
            box(`${bar} [data-slot="button"]`).right -
              box('[data-testid="shell-content"]').right,
          ),
        );
      });
    const shell = page.locator('[data-slot="app-shell"]');
    await page.locator('[data-slot="app-shell-collapse-toggle"]').click();
    await expect(shell).toHaveAttribute("data-navigation", "rail");
    await expect.poll(apart, "folded").toBeLessThanOrEqual(1);
    await page.locator('[data-slot="app-shell-collapse-toggle"]').click();
    await expect(shell).toHaveAttribute("data-navigation", "sidebar");
    await expect.poll(apart, "open again").toBeLessThanOrEqual(1);
    await page.setViewportSize({ width: 820, height: 700 });
    await expect(shell).toHaveAttribute("data-navigation", "rail");
    await expect.poll(apart, "narrower").toBeLessThanOrEqual(1);
  });

  test("1440 and a page of 60rem: a row of the page, no longer pinned", async ({
    page,
  }) => {
    const s = await inShell(page, 1440, STATIC);
    expect(s.position).toBe("static");
    expect(s.padding).toEqual(["0px", "0px"]);
    expect(await line(page)).toBe(NONE);
    expect(s.covered, "links under the bar").toEqual([]);
    expect(s.actionsEnd).toBeCloseTo(s.contentEnd, 0);
  });

  for (const [width, theme, args, dir] of [
    [390, "Light", ""],
    [390, "Dark", ""],
    [1440, "Light", ""],
    [1440, "Dark", ""],
    [3440, "Light", ""],
    [3440, "Dark", ""],
    [1440, "Light", ";scroll:main"],
    [1100, "Light", ";navigation:top"],
    [1440, "Light", "", "rtl"],
  ] as const)
    test(`${width}, ${theme}${args}${dir ? `, ${dir}` : ""}: nothing of the page shows round the bar or under it`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: width < 640 ? 844 : 900 });
      const story = "components-page-frames-stickyactionbar--in-app-shell";
      await page.goto(`${storyUrl(story, theme)}&args=desktop:inset${args}`);
      await page.locator('[data-slot="app-shell"][data-measured]').waitFor();
      if (dir)
        await page.evaluate((value) => {
          const root = document.querySelector<HTMLElement>(
            '[data-slot="aurora-root"]',
          )!;
          document.documentElement.dir = root.dir = value;
        }, dir);
      const bar = page.locator('[data-slot="sticky-action-bar"]');
      const sheet = width > 640;
      expect(await line(page)).toBe(sheet ? ON_A_SHEET : NONE);
      if (sheet) {
        const fill = (el: Element) => getComputedStyle(el).backgroundColor;
        const main = page.locator('[data-slot="app-shell-main"]');
        expect(await bar.evaluate(fill), "no band on the sheet").toBe(
          await main.evaluate(fill),
        );
      }
      const shows = await beneath(page);
      const top = Math.ceil((await bar.boundingBox())!.y);
      const above = await shows(top - 80, top - 40);
      expect(above.flat, "above it the page shows").toBeGreaterThan(200);
      const { flat, arcs } = await shows(top);
      expect(
        flat,
        "from the bar's upper edge to the window's end",
      ).toBeLessThanOrEqual(1);
      expect(arcs, "on the arcs of the sheet's corners").toBeLessThanOrEqual(
        64,
      );
    });

  test("1440: the line is a sheet's alone, and neither it nor the ground is printed", async ({
    page,
  }) => {
    await inShell(page, 1440, "desktop:inset");
    const shell = page.locator('[data-slot="app-shell"]');
    for (const frame of ["blend", "tone"]) {
      await shell.evaluate(
        (el, name) => el.setAttribute("data-frame", name),
        frame,
      );
      expect(await line(page), frame).toBe(NONE);
    }
    await shell.evaluate((el) => el.setAttribute("data-frame", "sheet"));
    expect(await line(page)).toBe(ON_A_SHEET);
    await page.emulateMedia({ media: "print" });
    expect(await line(page), "print").toBe(NONE);
    const paper = await page
      .locator('[data-slot="sticky-action-bar"]')
      .evaluate((el) => {
        const { left, right } = getComputedStyle(el);
        return [left, right, getComputedStyle(el).borderBottomLeftRadius];
      });
    expect(paper).toEqual(["0px", "0px", "0px"]);
  });

  // Narrower than the page's cap, so the column ends where the page ends.
  test("1100 with the links in the top bar: no room for a sidebar", async ({
    page,
  }) => {
    const s = await inShell(page, 1100, "desktop:inset;navigation:top");
    expect(s.docked).toBe(false);
    expect(s.bar.start).toBeCloseTo(s.page.start, 0);
    expect(s.padding[0]).toBe(s.padding[1]);
    expect(s.actionsEnd).toBeCloseTo(s.contentEnd, 0);
  });
});

/** The bar's content box, its buttons and what stands beside them, in window px. */
function arrangement(bar: Locator) {
  return bar.evaluate((el) => {
    const box = (e: Element) => {
      const { left, right, top, bottom, width } = e.getBoundingClientRect();
      return { left, right, top, bottom, width };
    };
    const note = el.querySelector('[data-slot="sticky-action-bar-note"]');
    return {
      row: box(el.querySelector('[data-slot="sticky-action-bar-row"]')!),
      buttons: [...el.querySelectorAll("button")].map(box),
      note: note && box(note),
    };
  });
}

test.describe("the actions follow the bar's own width", () => {
  for (const window of [1440, 744])
    test(`in a ${window} px window: the whole line up to 543 px, their words from 544 px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: window, height: 1100 });
      await page.goto(
        storyUrl("components-page-frames-stickyactionbar--by-width"),
      );
      const at = (px: number, nth: number) =>
        arrangement(
          page
            .getByTestId(`own-${px}`)
            .locator('[data-slot="sticky-action-bar"]')
            .nth(nth),
        );
      await page.getByTestId("own-700").waitFor();
      for (const px of [320, 400, 543]) {
        const lone = await at(px, 0);
        expect(lone.buttons[0]!.width, `${px}`).toBeCloseTo(lone.row.width, 0);
        const two = await at(px, 1);
        expect(two.buttons.at(-1)!.right).toBeCloseTo(two.row.right, 0);
      }
      for (const px of [544, 700]) {
        const lone = await at(px, 0);
        expect(lone.buttons[0]!.width, `${px}`).toBeLessThan(200);
        expect(lone.buttons[0]!.right).toBeCloseTo(lone.row.right, 0);
        const two = await at(px, 1);
        expect(two.buttons[1]!.right).toBeCloseTo(two.row.right, 0);
        expect(two.buttons[1]!.width).toBeCloseTo(lone.buttons[0]!.width, 0);
        expect(two.buttons[0]!.top, "one line").toBe(two.buttons[1]!.top);
        expect(two.note!.left).toBeCloseTo(two.row.left, 0);
        expect(two.note!.right).toBeLessThanOrEqual(two.buttons[0]!.left);
      }
    });

  test("beside the frame's rail on an iPad mini they stand at the end of the page's content", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 744, height: 1133 });
    await page.goto(
      storyUrl("components-page-frames-stickyactionbar--in-app-shell"),
    );
    const bar = page.locator('[data-slot="sticky-action-bar"]');
    await bar.waitFor();
    const content = (await page.getByTestId("shell-content").boundingBox())!;
    await expect(async () => {
      const { buttons } = await arrangement(bar);
      expect(buttons[1]!.right).toBeCloseTo(content.x + content.width, 0);
      expect(buttons[0]!.left).toBeGreaterThan(content.x + content.width / 2);
    }).toPass({ timeout: 5000 });
  });

  test("a short note stays beside the buttons while the line holds both, a long one wraps beside them", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1100 });
    await page.goto(
      storyUrl("components-page-frames-stickyactionbar--by-width"),
    );
    const bar = page
      .getByTestId("own-544")
      .locator('[data-slot="sticky-action-bar"]')
      .nth(1);
    await bar.waitFor();
    const say = (note: string, first: string) =>
      bar.evaluate(
        (el, [note, first]) => {
          el.querySelector(
            '[data-slot="sticky-action-bar-note"]',
          )!.textContent = note!;
          el.querySelector("button")!.textContent = first!;
        },
        [note, first],
      );
    // Buttons of more than 352 px leave less than the 12rem a long text starts from.
    await say("3 selected", "Hand over to another technician");
    const short = await arrangement(bar);
    expect(short.buttons[1]!.right - short.buttons[0]!.left).toBeGreaterThan(
      352,
    );
    expect(short.note!.bottom).toBeGreaterThan(short.buttons[0]!.top);
    expect(short.note!.right).toBeLessThanOrEqual(short.buttons[0]!.left);
    await say(
      "All steps of this visit are done and the customer has signed the report",
      "Later",
    );
    const long = await arrangement(bar);
    expect(long.note!.right).toBeLessThanOrEqual(long.buttons[0]!.left);
    expect(long.note!.bottom - long.note!.top, "two lines").toBeGreaterThan(30);
    expect(long.buttons[1]!.right).toBeCloseTo(long.row.right, 0);
  });

  test("in a parent as wide as its content the actions keep room to stand in", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1100 });
    await page.goto(
      storyUrl("components-page-frames-stickyactionbar--by-width"),
    );
    const box = page.getByTestId("own-700");
    await box.waitFor();
    await box.evaluate((el) => (el.style.flexDirection = "row"));
    const { row, buttons } = await arrangement(
      box.locator('[data-slot="sticky-action-bar"]').first(),
    );
    expect(row.width).toBeGreaterThanOrEqual(200);
    expect(buttons[0]!.width).toBeLessThanOrEqual(row.width);
  });
});
