/**
 * The page frame: PageShell's caps, gutter and side columns by its own
 * container width, the AppShell bars on its edges for every width, anchor and
 * scroll mode, the local-nav disclosure; PageHeader's sizes, its wrapping
 * title line and its icon actions; the Breadcrumbs overflow menu by keyboard
 * and by width, the back link of a narrow trail, the trail in a toolbar and
 * the separators mirrored right to left.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const IN_SHELL = "components-page-frames-pageshell--in-shell";
const SHELL_STATES = "components-page-frames-pageshell--states";
const IN_SHELL_ANCHORED = "components-page-frames-pageshell--in-shell-anchored";
const IN_SHELL_CUSTOM = "components-page-frames-pageshell--in-shell-custom";
const IN_SHELL_SCROLL_MAIN =
  "components-page-frames-pageshell--in-shell-scroll-main";
const HEADER_STATES = "components-page-frames-pageheader--states";
const CRUMB_KEYBOARD = "components-page-frames-breadcrumbs--keyboard";
const CRUMB_STATES = "components-page-frames-breadcrumbs--states";
const CRUMB_LONG = "components-page-frames-breadcrumbs--long-content";
const CRUMB_RTL = "components-page-frames-breadcrumbs--rtl";

/** The story's own play works the same menu: opens it and waits until the play is through and its menu has left. */
async function openCrumbMenuStory(page: Page) {
  await page.goto(storyUrl(CRUMB_KEYBOARD), { waitUntil: "load" });
  await page.waitForFunction(() => {
    const phase = (
      window as unknown as {
        __STORYBOOK_PREVIEW__?: { currentRender?: { phase?: string } };
      }
    ).__STORYBOOK_PREVIEW__?.currentRender?.phase;
    return ["played", "completing", "completed", "finished"].includes(
      phase ?? "",
    );
  });
  await expect(
    page.locator('[data-slot="breadcrumbs-overflow-content"]'),
  ).toHaveCount(0);
  await twoFrames(page);
}

const twoFrames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ),
  );

/** Both sides do the same arithmetic: only rounding may part them. */
const TOLERANCE = 0.5;

/** The gutter PageShell owes a container this wide. */
const gutterFor = (width: number) =>
  width >= 1024 ? 32 : width >= 640 ? 24 : 16;

for (const width of [320, 390, 768, 1280, 1920]) {
  test(`inside an AppShell at ${width}px the gutter follows the PageShell's own width`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(storyUrl(IN_SHELL), { waitUntil: "load" });
    const column = page.locator('[data-slot="page-shell-column"]');
    await expect(column).toBeVisible();
    const m = await column.evaluate((el) => {
      const cs = getComputedStyle(el);
      const root = el.parentElement!.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      return {
        container: root.width,
        start: parseFloat(cs.paddingInlineStart),
        end: parseFloat(cs.paddingInlineEnd),
        width: box.width,
        before: box.left - root.left,
        after: root.right - box.right,
      };
    });
    expect(m.start).toBe(gutterFor(m.container));
    expect(m.end).toBe(m.start);
    if (width <= 390) expect(m.start).toBe(16);
    if (width === 1920) expect(m.start).toBe(32);
    // The list column: capped at 1200px, centred until the room before it is 8rem.
    expect(m.width).toBeLessThanOrEqual(1200);
    const free = m.container - m.width;
    expect(Math.abs(m.before - Math.min(128, free / 2))).toBeLessThanOrEqual(
      TOLERANCE,
    );
    expect(Math.abs(m.before + m.after - free)).toBeLessThanOrEqual(TOLERANCE);
    if (m.container > 1200) expect(m.width).toBe(1200);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

/** The content edges of the page column, the top bar and the notice, and the column's box in main. */
function edges(page: Page) {
  return page.evaluate(() => {
    const content = (sel: string) => {
      const el = document.querySelector(sel)!;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return {
        start: r.left + parseFloat(cs.paddingLeft),
        end: r.right - parseFloat(cs.paddingRight),
      };
    };
    const main = document
      .querySelector('[data-slot="page-shell"]')!
      .getBoundingClientRect();
    const box = document
      .querySelector('[data-slot="page-shell-column"]')!
      .getBoundingClientRect();
    return {
      column: content('[data-slot="page-shell-column"]'),
      bar: content('[data-slot="app-shell-topbar-row"]'),
      notice: content('[data-slot="app-shell-notice"]'),
      before: box.left - main.left,
      after: main.right - box.right,
      width: box.width,
    };
  });
}

/**
 * The notice, and the top bar unless the page is narrower than its floor,
 * stand on the column's edges. Polls: a custom width and main's scrollbar
 * reach the bars after hydration.
 */
async function expectAligned(page: Page, { bar = true } = {}) {
  await expect
    .poll(async () => {
      const e = await edges(page);
      return Math.max(
        ...[...(bar ? [e.bar] : []), e.notice].flatMap((part) => [
          Math.abs(part.start - e.column.start),
          Math.abs(part.end - e.column.end),
        ]),
      );
    })
    .toBeLessThanOrEqual(TOLERANCE);
  return edges(page);
}

/** Opens the story and puts the whole bar on the page's column, the column in the middle unless the story anchors it. */
async function openInShell(page: Page, id: string, width: number) {
  await openAsItComes(page, id, width);
  await page.locator('[data-slot="app-shell"]').evaluate((el, centred) => {
    el.setAttribute("data-topbar-align", "column");
    if (centred) el.setAttribute("data-page-anchor", "centred");
  }, id !== IN_SHELL_ANCHORED);
}

async function openAsItComes(page: Page, id: string, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(storyUrl(id), { waitUntil: "load" });
  await expect(page.locator('[data-slot="app-shell"]')).toHaveAttribute(
    "data-measured",
    "",
  );
}

// topbarAlign="column": the top bar's content edges and the notice's line up
// with the PageShell column's content edges, the sidebar shown or collapsed.
// 1100 and 1220 px are where the shell's gutter and the column's pad differ.
for (const [width, sidebar] of [
  [768, "rail"],
  [1100, "rail"],
  [1220, "shown"],
  [1280, "shown"],
  [1280, "collapsed"],
  [1920, "shown"],
  [1920, "collapsed"],
] as const) {
  test(`at ${width}px (${sidebar}) the top bar and the notice line up with the page column`, async ({
    page,
  }) => {
    await openInShell(page, IN_SHELL, width);
    const shell = page.locator('[data-slot="app-shell"]');
    if (sidebar === "collapsed") {
      await page.locator('[data-slot="app-shell-collapse-toggle"]').click();
      await expect(shell).toHaveAttribute("data-sidebar", "collapsed");
    }
    await expectAligned(page);
  });
}

// As it comes (topbarAlign="split"): the bar's start is the page column's, its
// end stands in the frame's corner, on a list, a form and a workspace alike.
for (const width of [390, 768, 1280, 1920, 3440]) {
  for (const dir of ["ltr", "rtl"] as const) {
    test(`at ${width}px (${dir}) the bar starts over the page column and ends in the frame's corner`, async ({
      page,
    }) => {
      await openAsItComes(page, IN_SHELL, width);
      if (dir === "rtl") await rightToLeft(page);
      const corners: number[] = [];
      let room = 0;
      for (const kind of ["list", "form", "wide"]) {
        await setPage(page, { "data-width": kind });
        const main = (await page
          .locator('[data-slot="app-shell-main"]')
          .boundingBox())!;
        room = main.width;
        const outer = dir === "rtl" ? main.x : main.x + main.width;
        const parts = async () => {
          const e = await edges(page);
          const [start, end] =
            dir === "rtl"
              ? (["end", "start"] as const)
              : (["start", "end"] as const);
          return {
            // Only the title stands here, so it follows a form's narrow column too.
            start: Math.abs(e.bar[start] - e.column[start]),
            corner: Math.abs(outer - e.bar[end]),
          };
        };
        await expect
          .poll(async () => (await parts()).start)
          .toBeLessThanOrEqual(TOLERANCE);
        corners.push((await parts()).corner);
      }
      expect(corners[0]).toBeCloseTo(gutterFor(room), 0);
      expect(new Set(corners.map(Math.round)).size).toBe(1);
    });
  }
}

// The caps are CSS alone: the attributes PageShell renders are enough.
const setPage = (page: Page, attributes: Record<string, string>) =>
  page.locator('[data-slot="page-shell"]').evaluate((el, attrs) => {
    for (const name of ["data-width", "data-nav", "data-aside"])
      el.removeAttribute(name);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  }, attributes);

for (const [name, attributes, viewport] of [
  ["a workspace", { "data-width": "wide" }, 2560],
  ["a dashboard", { "data-width": "full" }, 3000],
  ["a list with a local nav", { "data-width": "list", "data-nav": "" }, 1920],
  [
    "a form with both side columns",
    { "data-width": "form", "data-nav": "", "data-aside": "" },
    1920,
  ],
] as const) {
  test(`the top bar and the notice follow ${name}`, async ({ page }) => {
    await openInShell(page, IN_SHELL, viewport);
    await setPage(page, attributes);
    await expectAligned(page);
  });
}

/** Turns the whole app right to left; AuroraRoot stamps the direction itself. */
const rightToLeft = (page: Page) =>
  page.evaluate(() => {
    for (const el of [
      document.documentElement,
      ...document.querySelectorAll('[data-slot="aurora-root"]'),
    ])
      el.setAttribute("dir", "rtl");
  });

for (const [name, id, viewport, attributes] of [
  ["a list", IN_SHELL, 1440, { "data-width": "list" }],
  [
    "a form with both side columns",
    IN_SHELL,
    1920,
    { "data-width": "form", "data-nav": "", "data-aside": "" },
  ],
  ["an anchored list", IN_SHELL_ANCHORED, 2560, { "data-width": "list" }],
  [
    "a list in scroll=main",
    IN_SHELL_SCROLL_MAIN,
    1440,
    { "data-width": "list" },
  ],
] as const) {
  test(`right to left, the top bar and the notice follow ${name}`, async ({
    page,
  }) => {
    await openInShell(page, id, viewport);
    await rightToLeft(page);
    await setPage(page, attributes);
    await expectAligned(page);
    // Against the shell, not the window: the story's canvas has a padding.
    const rightEdge = async (slot: string) => {
      const box = (await page.locator(`[data-slot="${slot}"]`).boundingBox())!;
      return box.x + box.width;
    };
    expect(await rightEdge("app-shell-nav-panel")).toBeCloseTo(
      await rightEdge("app-shell"),
      0,
    );
  });
}

test("in the notch of a phone the column and the bars step in together", async ({
  page,
}) => {
  await openInShell(page, IN_SHELL, 390);
  await page.addStyleTag({
    content:
      '[data-slot="app-shell"]{--au-app-shell-safe-start:44px !important;--au-app-shell-safe-end:30px !important}',
  });
  const { column } = await expectAligned(page);
  // Against the shell, not the window: the story's canvas has a padding.
  const shell = (await page.locator('[data-slot="app-shell"]').boundingBox())!;
  expect(column.start - shell.x).toBeCloseTo(44, 0);
  expect(shell.x + shell.width - column.end).toBeCloseTo(30, 0);
});

for (const [viewport, id] of [
  [768, IN_SHELL],
  [1440, IN_SHELL],
  [1920, IN_SHELL],
  [2560, IN_SHELL_ANCHORED],
] as const) {
  test(`at ${viewport}px (${id === IN_SHELL ? "centred" : "anchored"}) the top bar does not move between a list and a form`, async ({
    page,
  }) => {
    await openInShell(page, id, viewport);
    const list = (await expectAligned(page)).bar;
    for (const form of [
      { "data-width": "form" },
      { "data-width": "form", "data-nav": "" },
    ]) {
      await setPage(page, form as Record<string, string>);
      const { bar } = await expectAligned(page, { bar: false });
      expect(Math.abs(bar.start - list.start)).toBeLessThanOrEqual(TOLERANCE);
      expect(Math.abs(bar.end - list.end)).toBeLessThanOrEqual(TOLERANCE);
    }
  });
}

test("a list that docks its rail takes the wide cap from a 2240px window, the bars with it", async ({
  page,
}) => {
  // The sidebar leaves main narrower than the window; ListHead docks by the window.
  await openInShell(page, IN_SHELL, 2240);
  expect((await expectAligned(page)).width).toBe(1200);
  await page
    .locator('[data-slot="page-shell-content"]')
    .evaluate((el) => el.firstElementChild!.setAttribute("data-list-rail", ""));
  expect((await expectAligned(page)).width).toBe(1680);
  await page.setViewportSize({ width: 2239, height: 900 });
  expect((await expectAligned(page)).width).toBe(1200);
});

test("pageAnchor=anchored stops the free room before the column at 8rem, for the page and the bars", async ({
  page,
}) => {
  await openInShell(page, IN_SHELL_ANCHORED, 2560);
  let e = await expectAligned(page);
  expect(e.before).toBeCloseTo(128, 0);
  expect(e.after).toBeGreaterThan(500);
  await page.evaluate(() =>
    document.documentElement.style.setProperty("--au-page-gutter-max", "3rem"),
  );
  e = await expectAligned(page);
  expect(e.before).toBeCloseTo(48, 0);
});

/** Every kind of page: its cap and the side columns it asks for, in px. */
const KINDS = [
  { cap: 640, "data-width": "form" },
  { cap: 1200, "data-width": "list" },
  { cap: 1680, "data-width": "wide" },
  { cap: 2400, "data-width": "full" },
  { cap: 1200, "data-width": "list", "data-nav": "" },
  { cap: 1200, "data-width": "list", "data-aside": "" },
  { cap: 640, "data-width": "form", "data-nav": "", "data-aside": "" },
] as const;

/** A page's cap in a frame this wide: a navigation is a column from 56rem, a side pane from 72rem. */
const capIn = (frame: number, { cap, ...kind }: (typeof KINDS)[number]) =>
  cap +
  ("data-nav" in kind && frame >= 896 ? 256 : 0) +
  ("data-aside" in kind && frame >= 1152 ? 352 : 0);

/** Where the column stands in the page frame, and the free room it publishes. */
const placeOf = (page: Page) =>
  page.evaluate(() => {
    const column = document.querySelector('[data-slot="page-shell-column"]')!;
    const cs = getComputedStyle(column);
    const box = column.getBoundingClientRect();
    const frame = column.parentElement!.getBoundingClientRect();
    return {
      frame: frame.width,
      before: box.left - frame.left,
      width: box.width,
      room: [
        parseFloat(cs.getPropertyValue("--au-page-room-start")),
        parseFloat(cs.getPropertyValue("--au-page-room-end")),
      ],
    };
  });

// The start comes from the list width: min(128, (frame - 1200) / 2). In these
// windows that is 0 up to 1440 px, between the two at 1600 px and 128 from 1920 px on.
for (const anchor of ["rail", "anchored"])
  for (const [width, whole] of [
    [390, 0],
    [1024, 0],
    [1440, 0],
    [1600, null],
    [1920, 128],
    [2560, 128],
    [3440, 128],
  ] as const)
    test(`at ${width}px (${anchor}) every kind of page starts ${whole ?? "the same way"}${whole === null ? "" : "px"} into the frame, the bar with it`, async ({
      page,
    }) => {
      await openAsItComes(page, IN_SHELL, width);
      await page
        .locator('[data-slot="app-shell"]')
        .evaluate((el, a) => el.setAttribute("data-page-anchor", a), anchor);
      for (const kind of KINDS) {
        const { cap: _, ...attributes } = kind;
        await setPage(page, attributes);
        const at = await placeOf(page);
        const name = JSON.stringify(attributes);
        const start = whole ?? (at.frame - 1200) / 2;
        expect(start, name).toBeGreaterThanOrEqual(whole ?? 1);
        expect(start, name).toBeLessThanOrEqual(whole ?? 127);
        const column = Math.min(capIn(at.frame, kind), at.frame - 2 * start);
        const after = at.frame - start - column;
        expect(Math.abs(at.before - start), name).toBeLessThanOrEqual(1);
        expect(Math.abs(at.width - column), name).toBeLessThanOrEqual(1);
        expect(Math.abs(at.room[0]! - start), name).toBeLessThanOrEqual(1);
        expect(Math.abs(at.room[1]! - after), name).toBeLessThanOrEqual(1);
        const e = await edges(page);
        for (const part of [e.bar, e.notice])
          expect(
            Math.abs(part.start - e.column.start),
            name,
          ).toBeLessThanOrEqual(TOLERANCE);
        expect(Math.abs(e.notice.end - e.column.end), name).toBeLessThanOrEqual(
          TOLERANCE,
        );
      }
    });

test("centred, every kind of page still stands in the middle by its own width", async ({
  page,
}) => {
  for (const width of [1024, 1440, 2560, 3440]) {
    await openInShell(page, IN_SHELL, width);
    for (const kind of KINDS) {
      const { cap: _, ...attributes } = kind;
      await setPage(page, attributes);
      const at = await placeOf(page);
      const free = Math.max(0, at.frame - capIn(at.frame, kind));
      const name = `${width} ${JSON.stringify(attributes)}`;
      expect(Math.abs(at.before - free / 2), name).toBeLessThanOrEqual(1);
      expect(Math.abs(at.width - (at.frame - free)), name).toBeLessThanOrEqual(
        1,
      );
    }
  }
});

test("anchored with topbarAlign=column a wide page and the bars end together, beside main's scrollbar too", async ({
  page,
}) => {
  await openInShell(page, IN_SHELL_ANCHORED, 1920);
  await setPage(page, { "data-width": "wide" });
  const e = await expectAligned(page);
  expect(e.before).toBeCloseTo(128, 0);
  expect(e.after).toBeCloseTo(128, 0);
  await openInShell(page, IN_SHELL_SCROLL_MAIN, 1920);
  await page
    .locator('[data-slot="app-shell"]')
    .evaluate((el) => el.setAttribute("data-page-anchor", "rail"));
  await setPage(page, { "data-width": "wide" });
  await page.addStyleTag({
    content:
      '[data-slot="app-shell-main"]{border-inline-end:15px solid transparent}',
  });
  await expectAligned(page);
});

test("a width that is no length leaves the page without a cap, inside the frame", async ({
  page,
}) => {
  await openAsItComes(page, IN_SHELL, 1920);
  await setPage(page, { "data-width": "custom" });
  for (const width of ["auto", "none", "max-content"]) {
    await page.evaluate(
      (value) =>
        document.documentElement.style.setProperty(
          "--au-page-width-custom",
          value,
        ),
      width,
    );
    const at = await placeOf(page);
    expect(at.before, width).toBeCloseTo(128, 0);
    expect(at.frame - at.before - at.width, width).toBeCloseTo(128, 0);
    expect(at.room[1], width).toBeCloseTo(128, 0);
    const e = await edges(page);
    expect(Math.abs(e.bar.start - e.column.start), width).toBeLessThanOrEqual(
      TOLERANCE,
    );
  }
});

test("a centred shell inside another one keeps its page in the middle", async ({
  page,
}) => {
  await openAsItComes(page, IN_SHELL, 1920);
  await setPage(page, { "data-width": "form" });
  const read = () =>
    page.evaluate(() => {
      const inner = document.querySelector('[data-testid="inner"]')!;
      const at = getComputedStyle(inner);
      return [
        at.getPropertyValue("--_page-line"),
        at.getPropertyValue("--_page-start-max"),
      ];
    });
  await page.evaluate(() => {
    const inner = document.createElement("div");
    inner.dataset.slot = "app-shell";
    inner.dataset.pageAnchor = "centred";
    inner.dataset.testid = "inner";
    document.querySelector('[data-slot="page-shell-content"]')!.append(inner);
  });
  expect(await read()).toEqual(["", ""]);
});

test("--au-page-width-anchor names another width every page starts by", async ({
  page,
}) => {
  await openAsItComes(page, IN_SHELL, 1920);
  await page.evaluate(() =>
    document.documentElement.style.setProperty(
      "--au-page-width-anchor",
      "100rem",
    ),
  );
  for (const kind of ["form", "list", "wide"]) {
    await setPage(page, { "data-width": kind });
    const at = await placeOf(page);
    const start = Math.min(128, Math.max(0, (at.frame - 1600) / 2));
    expect(Math.abs(at.before - start), kind).toBeLessThanOrEqual(1);
    const e = await edges(page);
    expect(Math.abs(e.bar.start - e.column.start), kind).toBeLessThanOrEqual(
      TOLERANCE,
    );
  }
});

for (const width of [744, 1440])
  test(`at ${width}px the title keeps its line beside a control, under a trail and without one`, async ({
    page,
  }) => {
    await openAsItComes(page, IN_SHELL, width);
    const header = page.locator('[data-slot="page-header"]');
    const read = () =>
      header.evaluate((el) => {
        const box = (sel: string) =>
          el.querySelector(sel)?.getBoundingClientRect();
        const title = box('[data-slot="page-header-title"]')!;
        const act = box('[data-slot="page-header-actions"] > *');
        return {
          top: title.top - el.getBoundingClientRect().top,
          middle: title.top + title.height / 2,
          act: act && act.top + act.height / 2,
          actTop: act && act.top - el.getBoundingClientRect().top,
        };
      });
    const trail = await read();
    expect(trail.top).toBeCloseTo(36, 0);
    expect(Math.abs(trail.act! - trail.middle)).toBeLessThanOrEqual(1);
    // Without the trail the title is the page's first line.
    await header
      .locator('[data-slot="breadcrumbs"]')
      .evaluate((el) => el.remove());
    const first = await read();
    expect(first.top).toBeCloseTo(0, 0);
    expect(Math.abs(first.act! - first.middle)).toBeLessThanOrEqual(1);
    // No room above the page, said without a unit: the control takes it from the title, and nothing is cut.
    await page.evaluate(() =>
      document.documentElement.style.setProperty("--au-page-top", "0"),
    );
    const tight = await read();
    expect(tight.actTop).toBeGreaterThanOrEqual(0);
    expect(Math.abs(tight.act! - tight.middle)).toBeLessThanOrEqual(1);
  });

test("on a phone an icon action keeps the band it had, and a header outside a page too", async ({
  page,
}) => {
  await page.goto(storyUrl(HEADER_STATES), { waitUntil: "load" });
  const drop = (id: string) =>
    page.getByTestId(id).evaluate((el) => {
      const top = (part: string) =>
        el
          .querySelector(`[data-slot="page-header-${part}"]`)!
          .getBoundingClientRect().top;
      return top("title") - top("title-row");
    });
  expect(await drop("actions-icon")).toBeCloseTo(7, 0);
  expect(await drop("figure-beside")).toBeCloseTo(7, 0);
});

// 16 px is the room under a bar on the page's ground: less than the inset the navigation is held at.
for (const above of [undefined, "16px"])
  test(`the first entry of the local navigation stands on the title's line, ${above ?? "the page's own room"} above`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(storyUrl(SHELL_STATES), { waitUntil: "load" });
    const off = await page.getByTestId("nav-columns").evaluate((el, room) => {
      if (room) el.style.setProperty("--au-page-top", room);
      // Taller than the navigation, or its area has no way to go.
      el.querySelector<HTMLElement>(
        '[data-slot="page-shell-content"]',
      )!.style.minBlockSize = "40rem";
      const middle = (sel: string) => {
        const box = el.querySelector(sel)!.getBoundingClientRect();
        return box.top + box.height / 2;
      };
      return (
        middle('[data-slot="side-nav-link"]') -
        middle('[data-slot="page-header-title"]')
      );
    }, above);
    expect(Math.abs(off)).toBeLessThanOrEqual(TOLERANCE);
  });

test("the notice follows a custom width; the top bar keeps a list page's edges until the page is wider", async ({
  page,
}) => {
  await openInShell(page, IN_SHELL, 1440);
  const list = (await expectAligned(page)).bar;
  await openInShell(page, IN_SHELL_CUSTOM, 1440);
  const e = await expectAligned(page, { bar: false });
  expect(e.width).toBe(800);
  expect(Math.abs(e.bar.start - list.start)).toBeLessThanOrEqual(TOLERANCE);
  expect(Math.abs(e.bar.end - list.end)).toBeLessThanOrEqual(TOLERANCE);
  // An app lowers the floor: the bar takes the custom column.
  await page.evaluate(() =>
    document.documentElement.style.setProperty(
      "--au-app-shell-bar-min",
      "20rem",
    ),
  );
  await expectAligned(page);
});

test("scroll=main: the bar stands on the page's edges beside main's scrollbar", async ({
  page,
}) => {
  await openInShell(page, IN_SHELL_SCROLL_MAIN, 1440);
  await expectAligned(page);
  // A scrollbar that takes room, on platforms that overlay theirs too.
  await page.addStyleTag({
    content:
      '[data-slot="app-shell-main"]{border-inline-end:15px solid transparent}',
  });
  await expectAligned(page);
});

/** Copies of a PageShell with every width and side column; CSS alone lays them out. */
async function sweepHost(page: Page) {
  await page.goto(storyUrl(SHELL_STATES), { waitUntil: "load" });
  await page
    .getByTestId("nav-columns")
    .locator("[data-page-shell]")
    .evaluate((shell) => {
      const host = document.createElement("div");
      host.id = "sweep";
      host.style.flex = "none";
      for (const width of ["form", "list", "wide", "full", "custom"])
        for (const nav of [true, false])
          for (const aside of [true, false]) {
            const copy = shell.cloneNode(true) as HTMLElement;
            copy.dataset.case = `${width}${nav ? " nav" : ""}${aside ? " aside" : ""}`;
            copy.setAttribute("data-width", width);
            if (width === "custom")
              copy.style.setProperty("--au-page-width-custom", "60rem");
            for (const [part, on] of [
              ["nav", nav],
              ["aside", aside],
            ] as const) {
              if (on) continue;
              copy.removeAttribute(`data-${part}`);
              copy
                .querySelector(
                  `[data-slot="page-shell-${part === "nav" ? "nav-area" : part}"]`,
                )!
                .remove();
            }
            host.append(copy);
          }
      document.body.append(host);
    });
}

/** The geometry of every copy at a container width, in rem. */
function measureSweep(page: Page, widths: number[]) {
  return page.evaluate((all) => {
    const host = document.getElementById("sweep")!;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return all.flatMap((width) => {
      host.style.width = `${width}px`;
      return [...host.children].map((shell) => {
        const part = (name: string) =>
          shell
            .querySelector(`[data-slot="page-shell-${name}"]`)
            ?.getBoundingClientRect();
        const column = shell.querySelector('[data-slot="page-shell-column"]')!;
        const content = part("content")!;
        const aside = part("aside");
        const nav = part("nav-area");
        return {
          name: `${(shell as HTMLElement).dataset.case} at ${width}px`,
          container: width / rem,
          pad: parseFloat(getComputedStyle(column).paddingInlineStart) / rem,
          fits: column.getBoundingClientRect().width <= width,
          content: content.width / rem,
          nav: nav && nav.right <= content.left ? nav.width / rem : 0,
          aside: aside && aside.left >= content.right ? aside.width / rem : 0,
          asideInContentColumn:
            !aside ||
            aside.left >= content.right ||
            (Math.abs(aside.left - content.left) < 1 &&
              aside.top >= content.bottom),
        };
      });
    });
  }, widths);
}

for (const rootFont of [16, 24]) {
  test(`the content never collapses at any container width, with a ${rootFont}px root font`, async ({
    page,
  }) => {
    await sweepHost(page);
    await page.addStyleTag({
      content: `html { font-size: ${rootFont}px !important }`,
    });
    const steps = Array.from({ length: 53 }, (_, i) => 320 + i * 40);
    const thresholds = [40, 48, 56, 64, 72, 140]
      .flatMap((rem) => [rem * rootFont - 1, rem * rootFont])
      .filter((w) => w <= 2400);
    for (const m of await measureSweep(page, [...steps, ...thresholds])) {
      // 20rem, or all there is where the container itself is narrower.
      const floor = Math.min(20, m.container - 2 * m.pad);
      expect(m.content, m.name).toBeGreaterThanOrEqual(floor - 0.05);
      expect(m.fits, m.name).toBe(true);
      expect(m.asideInContentColumn, m.name).toBe(true);
      expect(m.nav, m.name).toBe(
        m.name.includes("nav") && m.container >= 56 ? 14 : 0,
      );
      expect(m.aside, m.name).toBe(
        m.name.includes("aside") && m.container >= 72 ? 20 : 0,
      );
    }
  });
}

test("each width caps the content, and side columns add to the cap", async ({
  page,
}) => {
  await sweepHost(page);
  const at = new Map(
    (await measureSweep(page, [2400])).map((m) => [
      m.name.replace(" at 2400px", ""),
      m.content,
    ]),
  );
  // The caps of 40, 75, 105, 150 and the custom 60rem, less the 2rem gutters.
  for (const [width, content] of [
    ["form", 36],
    ["list", 71],
    ["wide", 101],
    ["full", 146],
    ["custom", 56],
  ] as const) {
    expect(at.get(width), width).toBeCloseTo(content, 1);
    if (width === "full") continue;
    for (const side of [" nav", " aside", " nav aside"])
      expect(at.get(width + side), width + side).toBeCloseTo(content, 1);
  }
});

test("a local nav taller than the window scrolls by itself", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1400, height: 400 });
  await page.goto(storyUrl(SHELL_STATES), { waitUntil: "load" });
  const area = page
    .getByTestId("nav-columns")
    .locator('[data-slot="page-shell-nav-area"]');
  const m = await area.evaluate((el) => {
    const tall = document.createElement("div");
    tall.style.blockSize = "2000px";
    el.append(tall);
    return { box: el.clientHeight, content: el.scrollHeight };
  });
  expect(m.box).toBeLessThanOrEqual(400 - 32);
  expect(m.content).toBeGreaterThan(2000);
});

test("the wheel over a short local nav scrolls the page", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 400 });
  await page.goto(storyUrl(SHELL_STATES), { waitUntil: "load" });
  // The story's last frame: without room below it the page can already stand at its end.
  await page.evaluate(() => {
    document.body.style.paddingBlockEnd = "100vh";
  });
  await page
    .getByTestId("nav-columns")
    .locator('[data-slot="page-shell-nav-area"]')
    .hover();
  const before = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 120);
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(before);
});

test("in a flex row the page and its header keep the row's width", async ({
  page,
}) => {
  await page.goto(storyUrl(HEADER_STATES), { waitUntil: "load" });
  const width = await page.getByTestId("described").evaluate((el) => {
    const header = el.querySelector('[data-slot="page-header"]') ?? el;
    const row = document.createElement("div");
    row.style.cssText = "display:flex;inline-size:600px";
    header.replaceWith(row);
    row.append(header);
    return header.getBoundingClientRect().width;
  });
  expect(width).toBe(600);
});

test("below 56rem the local nav is a disclosure that opens in place", async ({
  page,
}) => {
  await page.goto(storyUrl(SHELL_STATES), { waitUntil: "load" });
  const frame = page.getByTestId("nav-closed");
  const toggle = frame.locator('[data-slot="page-shell-nav-toggle"]');
  const nav = frame.locator('[data-slot="page-shell-nav"]');
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(nav).toBeHidden();
  expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(nav).toBeVisible();
  // As wide as the content at every width below 56rem, open and closed alike.
  const widths = (px: number) =>
    frame.evaluate((el, px) => {
      const shell = el.querySelector<HTMLElement>("[data-page-shell]")!;
      shell.style.inlineSize = `${px}px`;
      const w = (slot: string) =>
        el
          .querySelector(`[data-slot="page-shell-${slot}"]`)!
          .getBoundingClientRect().width;
      return [w("nav-toggle"), w("nav"), w("content")];
    }, px);
  expect(await widths(543)).toEqual([511, 511, 511]);
  expect(await widths(544)).toEqual([512, 512, 512]);
  expect(await widths(744)).toEqual([696, 696, 696]);
  // From 56rem the nav is a column and the disclosure is gone.
  const wide = page.getByTestId("nav-columns");
  await expect(
    wide.locator('[data-slot="page-shell-nav-toggle"]'),
  ).toBeHidden();
  await expect(wide.locator('[data-slot="page-shell-nav"]')).toBeVisible();
});

test("following a link in the open disclosure closes it and hands focus to its toggle", async ({
  page,
}) => {
  await page.goto(storyUrl(SHELL_STATES), { waitUntil: "load" });
  const frame = page.getByTestId("nav-closed");
  const toggle = frame.locator('[data-slot="page-shell-nav-toggle"]');
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  // Keep the story in place: the page's own handler runs first.
  await page.evaluate(() =>
    window.addEventListener("click", (e) => e.preventDefault()),
  );
  const link = frame.locator('[data-slot="page-shell-nav"] a[href]:visible');
  await link.first().focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toBeFocused();
});

test("the header renders its title at headingLevel and keeps an icon action on the title line", async ({
  page,
}) => {
  await page.goto(storyUrl(HEADER_STATES), { waitUntil: "load" });
  await expect(
    page.locator('[data-slot="page-header-title"]').first(),
  ).toHaveJSProperty("tagName", "H2");
  const icon = page.getByTestId("actions-icon");
  const title = await icon
    .locator('[data-slot="page-header-title"]')
    .boundingBox();
  const action = await icon
    .locator('[data-slot="page-header-actions"] button')
    .boundingBox();
  expect(action!.height).toBeGreaterThanOrEqual(40);
  expect(
    Math.abs(action!.y + action!.height / 2 - (title!.y + title!.height / 2)),
  ).toBeLessThan(12);
  const row = page.getByTestId("actions-row");
  const rowTitle = await row
    .locator('[data-slot="page-header-title"]')
    .boundingBox();
  const rowActions = await row
    .locator('[data-slot="page-header-actions"]')
    .boundingBox();
  expect(rowActions!.y).toBeGreaterThanOrEqual(
    rowTitle!.y + rowTitle!.height - 1,
  );
});

test("the header's facts stay under the title at every width; the actions stretch only in a narrow one", async ({
  page,
}) => {
  await page.goto(storyUrl(HEADER_STATES), { waitUntil: "load" });
  const row = page.getByTestId("actions-row");
  const parts = (width: number) =>
    row.evaluate((el, w) => {
      el.style.inlineSize = `${w}px`;
      el.style.maxInlineSize = "none";
      const box = (part: string) =>
        el
          .querySelector(`[data-slot="page-header-${part}"]`)
          ?.getBoundingClientRect();
      const [text, title, actions] = [
        box("text")!,
        box("title")!,
        box("actions")!,
      ];
      const button = el
        .querySelector('[data-slot="page-header-actions"] > *')!
        .getBoundingClientRect();
      return {
        belowText: actions.top >= text.bottom,
        besideTitle: Math.abs(
          (button.top + button.bottom) / 2 - (title.top + title.bottom) / 2,
        ),
        share: button.width / el.getBoundingClientRect().width,
      };
    }, width);
  const phone = await parts(358);
  expect(phone.belowText).toBe(true);
  const tablet = await parts(640);
  expect(tablet.belowText).toBe(false);
  expect(tablet.besideTitle).toBeLessThanOrEqual(1);
  expect(tablet.share).toBeLessThan(0.5);
});

test("the page's own header leaves 24 px, 32 px on a wide page, or the app's gap; a pane's stays at 24 px", async ({
  page,
}) => {
  const header = page.locator('[data-slot="page-header"]');
  const own = "components-page-frames-appshell--nav-mark";
  await openInShell(page, own, 390);
  await expect(header).toHaveCSS("margin-bottom", "24px");
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(header).toHaveCSS("margin-bottom", "32px");
  await page.evaluate(() =>
    document.documentElement.style.setProperty("--au-page-header-gap", "40px"),
  );
  await expect(header).toHaveCSS("margin-bottom", "40px");
  // This story's header is a level 2 heading.
  await openInShell(page, IN_SHELL, 1280);
  await expect(header).toHaveCSS("margin-bottom", "24px");
});

test("the header's sizes: title, description, back link", async ({ page }) => {
  await page.goto(storyUrl(HEADER_STATES), { waitUntil: "load" });
  const described = page.getByTestId("described");
  const title = described.locator('[data-slot="page-header-title"]');
  await expect(title).toHaveCSS("font-size", "24px");
  await expect(title).toHaveCSS("font-weight", "600");
  const description = described.locator(
    '[data-slot="page-header-description"]',
  );
  await expect(description).toHaveCSS("font-size", "15px");
  const measure = await description.evaluate((el) => {
    const probe = document.createElement("div");
    probe.style.cssText = "position:absolute;inline-size:65ch";
    el.append(probe);
    const max = probe.getBoundingClientRect().width;
    probe.remove();
    return { width: el.getBoundingClientRect().width, max };
  });
  expect(measure.width).toBeLessThanOrEqual(measure.max + 1);
  const back = page
    .getByTestId("actions-row")
    .locator('[data-slot="page-header-back"]');
  await expect(back).toHaveCSS("font-size", "13px");
  await expect(back).toHaveCSS("min-height", "32px");
  await expect(back).toHaveAccessibleName("Back to Jobs");
  // The title line keeps 14rem: actions that leave less move below it.
  const wide = page.getByTestId("crumbs-wide");
  const below = () =>
    wide.evaluate((el) => {
      const box = (part: string) =>
        el
          .querySelector(`[data-slot="page-header-${part}"]`)!
          .getBoundingClientRect();
      return box("actions").top >= box("title").bottom;
    });
  expect(await below()).toBe(false);
  await wide
    .locator('[data-slot="page-header-actions"]')
    .evaluate((el) => (el.style.minInlineSize = "480px"));
  expect(await below()).toBe(true);
});

test("the back link's chevron stands on the title's edge", async ({ page }) => {
  await page.goto(storyUrl(HEADER_STATES), { waitUntil: "load" });
  const off = await page.getByTestId("actions-row").evaluate((el) => {
    const line = el.querySelector('[data-slot="page-header-back"] svg path')!;
    const title = el.querySelector('[data-slot="page-header-title"]')!;
    return (
      line.getBoundingClientRect().left - title.getBoundingClientRect().left
    );
  });
  expect(Math.abs(off)).toBeLessThanOrEqual(1.5);
});

test("a pill moves under a long title; the leading part stays beside both", async ({
  page,
}) => {
  await page.goto(storyUrl(HEADER_STATES), { waitUntil: "load" });
  const header = page.getByTestId("long-title");
  const box = async (part: string) =>
    (await header.locator(`[data-slot="page-header-${part}"]`).boundingBox())!;
  const [leading, title, trailing] = [
    await box("leading"),
    await box("title"),
    await box("trailing"),
  ];
  expect(trailing.y).toBeGreaterThanOrEqual(title.y + title.height);
  expect(Math.abs(trailing.x - title.x)).toBeLessThanOrEqual(1);
  expect(leading.x + leading.width).toBeLessThan(title.x);
});

const LEADING = "components-page-frames-pageheader--leading-part";

for (const kind of ["long", "described", "portrait"])
  test(`leadingAlign="first-line" stands on the title's first line: ${kind}`, async ({
    page,
  }) => {
    await page.goto(storyUrl(LEADING), { waitUntil: "load" });
    const off = await page.getByTestId(`first-line-${kind}`).evaluate((el) => {
      const mark = el
        .querySelector('[data-slot="page-header-leading"] > *')!
        .getBoundingClientRect();
      const title = el.querySelector('[data-slot="page-header-title"]')!;
      const line = parseFloat(getComputedStyle(title).lineHeight);
      return (
        mark.top +
        mark.height / 2 -
        (title.getBoundingClientRect().top + line / 2)
      );
    });
    expect(Math.abs(off)).toBeLessThanOrEqual(1);
  });

test("the gap over a pill under the title is 4 px, or the app's own", async ({
  page,
}) => {
  await page.goto(storyUrl(LEADING), { waitUntil: "load" });
  const gap = (id: string) =>
    page.getByTestId(id).evaluate((el) => {
      const rect = (part: string) =>
        el
          .querySelector(`[data-slot="page-header-${part}"]`)!
          .getBoundingClientRect();
      return rect("trailing").top - rect("title").bottom;
    });
  expect(await gap("center-long")).toBeCloseTo(4, 0);
  expect(await gap("first-line-room-long")).toBeCloseTo(8, 0);
});

test("a long name on the local navigation's button is whole, on a line more", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(storyUrl("components-page-frames-pageshell--long-content"), {
    waitUntil: "load",
  });
  const label = page.locator(
    '[data-slot="page-shell-nav-toggle"] .nav-toggle-label',
  );
  await expect(label).toBeVisible();
  const box = await label.evaluate((el) => [
    el.scrollWidth - el.clientWidth,
    el.getBoundingClientRect().height,
  ]);
  expect(box[0]).toBeLessThanOrEqual(0);
  expect(box[1]).toBeGreaterThanOrEqual(40);
});

test("the description and the facts start under the title, beside the leading part", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(storyUrl(HEADER_STATES), { waitUntil: "load" });
  const edges = (id: string) =>
    page.getByTestId(id).evaluate((el) => {
      const box = (part: string) =>
        el
          .querySelector(`[data-slot="page-header-${part}"]`)!
          .getBoundingClientRect();
      return {
        leading: box("leading"),
        title: box("title"),
        description: box("description"),
        meta: box("meta"),
      };
    });
  for (const id of ["leading-described", "leading-described-narrow"]) {
    const at = await edges(id);
    expect(at.title.left).toBeGreaterThanOrEqual(at.leading.right);
    expect(Math.abs(at.description.left - at.title.left)).toBeLessThan(1);
    expect(Math.abs(at.meta.left - at.title.left)).toBeLessThan(1);
    expect(at.description.top).toBeGreaterThanOrEqual(at.title.bottom);
  }
  // With very large text the words keep the whole width.
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  const large = await edges("leading-described-narrow");
  expect(Math.abs(large.description.left - large.leading.left)).toBeLessThan(1);
});

test("a figure ends the title line on the title's baseline; the actions move down before it does", async ({
  page,
}) => {
  await page.goto(storyUrl(HEADER_STATES), { waitUntil: "load" });
  /** Boxes of the parts, and where the text baseline of title and figure lies (an empty inline-block sits on it). */
  const read = (testid: string) =>
    page.getByTestId(testid).evaluate((el) => {
      const part = (name: string) =>
        el.querySelector<HTMLElement>(`[data-slot="page-header-${name}"]`);
      const box = (name: string) => part(name)?.getBoundingClientRect();
      const baseline = (name: string) => {
        const probe = document.createElement("span");
        probe.style.display = "inline-block";
        part(name)!.prepend(probe);
        const y = probe.getBoundingClientRect().bottom;
        probe.remove();
        return y;
      };
      const pick = (b?: DOMRect) =>
        b && { left: b.left, right: b.right, top: b.top, bottom: b.bottom };
      return {
        title: pick(box("title"))!,
        figure: pick(box("figure"))!,
        leading: pick(box("leading")),
        actions: pick(box("actions")),
        row: pick(box("title-row"))!,
        baselines: [baseline("title"), baseline("figure")] as const,
      };
    });

  const wide = await read("figure");
  expect(Math.abs(wide.baselines[0] - wide.baselines[1])).toBeLessThanOrEqual(
    TOLERANCE,
  );
  expect(Math.abs(wide.figure.right - wide.row.right)).toBeLessThanOrEqual(1);

  const twoLines = await read("figure-two-lines");
  expect(twoLines.title.bottom - twoLines.title.top).toBeGreaterThan(50);
  expect(
    Math.abs(twoLines.baselines[0] - twoLines.baselines[1]),
  ).toBeLessThanOrEqual(TOLERANCE);

  const beside = await read("figure-beside");
  expect(beside.actions!.top).toBeLessThan(beside.title.bottom);
  expect(beside.actions!.left - beside.figure.right).toBeGreaterThanOrEqual(23);

  const tight = await read("figure-actions");
  expect(Math.abs(tight.baselines[0] - tight.baselines[1])).toBeLessThanOrEqual(
    TOLERANCE,
  );
  expect(tight.actions!.top).toBeGreaterThanOrEqual(tight.title.bottom);

  const narrow = await read("figure-narrow");
  expect(narrow.figure.top).toBeGreaterThanOrEqual(narrow.title.bottom - 1);
  expect(Math.abs(narrow.figure.left - narrow.title.left)).toBeLessThanOrEqual(
    1,
  );
});

test("beside a figure the leading part and an icon button stay on the title line", async ({
  page,
}) => {
  await page.goto(storyUrl(HEADER_STATES), { waitUntil: "load" });
  const read = (testid: string) =>
    page.getByTestId(testid).evaluate((el) => {
      const box = (name: string) => {
        const b = el
          .querySelector(`[data-slot="page-header-${name}"]`)!
          .getBoundingClientRect();
        return {
          left: b.left,
          right: b.right,
          top: b.top,
          bottom: b.bottom,
          middle: (b.top + b.bottom) / 2,
        };
      };
      return {
        leading: box("leading"),
        title: box("title"),
        figure: box("figure"),
        actions: box("actions"),
      };
    });

  const wide = await read("figure-icon");
  expect(wide.leading.right).toBeLessThan(wide.title.left);
  expect(wide.title.right).toBeLessThan(wide.figure.left);
  expect(wide.figure.right).toBeLessThan(wide.actions.left);
  for (const part of [wide.leading, wide.figure, wide.actions])
    expect(Math.abs(part.middle - wide.title.middle)).toBeLessThanOrEqual(1);

  const narrow = await read("figure-icon-narrow");
  expect(narrow.leading.right).toBeLessThan(narrow.title.left);
  expect(narrow.figure.top).toBeGreaterThanOrEqual(narrow.title.bottom - 1);
  expect(narrow.actions.top).toBeLessThan(narrow.title.bottom);
  expect(narrow.actions.left).toBeGreaterThan(narrow.title.right);
});

test("with a 200% root font the header's trail is a back link and its actions stack", async ({
  page,
}) => {
  await page.goto(storyUrl(HEADER_STATES), { waitUntil: "load" });
  await page.addStyleTag({ content: "html { font-size: 32px !important }" });
  const header = page.getByTestId("crumbs-wide");
  await expect(header.locator('[data-slot="breadcrumbs-back"]')).toBeVisible();
  const title = (await header
    .locator('[data-slot="page-header-title"]')
    .boundingBox())!;
  const actions = (await header
    .locator('[data-slot="page-header-actions"]')
    .boundingBox())!;
  expect(actions.y).toBeGreaterThanOrEqual(title.y + title.height - 1);
});

test("the trail's sizes: 13px items, 32px links, labels cut at 16rem", async ({
  page,
}) => {
  await page.goto(storyUrl(CRUMB_LONG), { waitUntil: "load" });
  const long = page.locator('[data-slot="breadcrumbs-link"]').nth(1);
  await expect(long).toHaveCSS("font-size", "13px");
  await expect(long).toHaveCSS("font-weight", "500");
  const box = (await long.boundingBox())!;
  expect(box.width).toBeCloseTo(256, 0);
  expect(box.height).toBeCloseTo(32, 0);
  await expect(long).toHaveAttribute("title", /^Quarterly maintenance/);
});

test("in a toolbar row the trail keeps its width; a level without a link is muted text", async ({
  page,
}) => {
  await page.goto(storyUrl(CRUMB_STATES), { waitUntil: "load" });
  const trail = page
    .getByTestId("toolbar")
    .locator('[data-slot="breadcrumbs"]');
  await expect(trail.locator('[data-slot="breadcrumbs-list"]')).toBeVisible();
  expect((await trail.boundingBox())!.width).toBeGreaterThan(640);
  const unlinked = page.getByTestId("unlinked");
  const color = (slot: string) =>
    unlinked
      .locator(`[data-slot="${slot}"]`)
      .first()
      .evaluate((el) => getComputedStyle(el).color);
  expect(await color("breadcrumbs-text")).toBe(await color("breadcrumbs-link"));
  await expect(unlinked.locator("[aria-current]")).toHaveCount(0);
});

test("the overflow menu closes when the container gets too narrow for its button", async ({
  page,
}) => {
  await openCrumbMenuStory(page);
  const trigger = page.locator('[data-slot="breadcrumbs-overflow-trigger"]');
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(":focus")).toHaveAttribute("href", "/customers");
  await page
    .getByTestId("frame")
    .evaluate((el) => (el.style.inlineSize = "360px"));
  await expect(page.getByTestId("overflow-state")).toHaveText(
    "overflowOpen: false",
  );
  await expect(page.locator('[data-slot="breadcrumbs-back"]')).toBeFocused();
});

test("the breadcrumb overflow menu works by keyboard and reports overflowOpen", async ({
  page,
}) => {
  await openCrumbMenuStory(page);
  const trigger = page.locator('[data-slot="breadcrumbs-overflow-trigger"]');
  await expect(trigger).toHaveAccessibleName("Show 2 more levels");
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("overflow-state")).toHaveText(
    "overflowOpen: true",
  );
  await expect(page.locator(":focus")).toHaveAttribute("href", "/customers");
  // The menu sets its first focus twice while it opens; a key in between is undone.
  await twoFrames(page);
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(":focus")).toHaveAttribute(
    "href",
    "/customers/north",
  );
  await page.keyboard.press("Escape");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
  await expect(page.getByTestId("overflow-state")).toHaveText(
    "overflowOpen: false",
  );
  await expect(page.locator('[aria-current="page"]')).toHaveText(
    "Service history",
  );
});

test("below a 40rem container the trail is one back link to the parent", async ({
  page,
}) => {
  await page.goto(storyUrl(CRUMB_STATES), { waitUntil: "load" });
  const narrow = page.getByTestId("narrow");
  await expect(narrow.locator('[data-slot="breadcrumbs-list"]')).toBeHidden();
  const back = narrow.locator('[data-slot="breadcrumbs-back"]');
  await expect(back).toBeVisible();
  await expect(back).toHaveAttribute("href", "/customers/north/sites/7");
  await expect(back).toHaveAccessibleName("Back to Boiler room");
  const wide = page.getByTestId("collapsed");
  await expect(wide.locator('[data-slot="breadcrumbs-list"]')).toBeVisible();
  await expect(wide.locator('[data-slot="breadcrumbs-back"]')).toBeHidden();
});

test("separators and the back chevron are mirrored right to left", async ({
  page,
}) => {
  await page.goto(storyUrl(CRUMB_RTL), { waitUntil: "load" });
  const sep = page
    .getByTestId("rtl-wide")
    .locator('[data-slot="breadcrumbs-separator"] svg')
    .first();
  await expect(sep).toBeVisible();
  expect(await sep.evaluate((el) => getComputedStyle(el).transform)).toBe(
    "matrix(-1, 0, 0, 1, 0, 0)",
  );
  const chevron = page
    .getByTestId("rtl-narrow")
    .locator('[data-slot="breadcrumbs-back"] svg');
  expect(await chevron.evaluate((el) => getComputedStyle(el).transform)).toBe(
    "matrix(-1, 0, 0, 1, 0, 0)",
  );
  for (const s of await page
    .locator('[data-slot="breadcrumbs-separator"]')
    .all())
    await expect(s).toHaveAttribute("aria-hidden", "true");
});
