/**
 * The Atlas sweep over the
 * built showcase: Home, every page the index links, All, Status, Adopt and
 * the chapters, at 320, 390, 1440 and 2560, in Day and Night. Per route:
 *  - no console error, no failed or outside request, no "Nothing on show";
 *  - nothing scrolls sideways;
 *  - on the wall (#/all) every tile is loaded and none is scaled below the
 *    11 px text floor.
 * Once per width and theme: the dusk seam at rest crosses no text, its knob
 * shows a focus ring. Once, at 1440: every route shifts its layout by at
 * most 0.02 (CLS) on a cold load, and every text control on a component page
 * changes its stage. The chrome's axe and focus-ring pass: chrome-axe.spec.ts.
 *
 * The per-route checks run one ROUTE GROUP at a time (app#741): each component
 * group of the index, and `pages` for every other route. A test that walked
 * all 113 routes took up to 1.5 min on the CI runner, and the shards
 * (tests/_helpers/shard.ts) can only balance tests that are small next to a
 * shard; a group is also the unit a narrowed run can pick later. One page per
 * width, theme and group walks its routes by hash, so a run takes minutes, not
 * an hour. "every route sits in one route group" proves the groups together
 * still cover every route the index links.
 */
import {
  expect,
  test,
  type Browser,
  type Frame,
  type Page,
} from "@playwright/test";
import { excusedAbort, type FailedRequest } from "./_helpers/abort-excuse";
import { GROUPS } from "../../src/lib/kit/showcase/groups";
import { go, trackRequests } from "./_helpers/route";
import { scrollStep } from "./_helpers/scroll";

const VIEWPORTS = [
  { width: 320, height: 720 },
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
  { width: 2560, height: 1440 },
];
const THEMES = ["day", "night"] as const;
/** Wall tiles whose card must sit whole in its page box. */
const WHOLE_TILES: string[] = ["detail-hero"];
const NOT_FOUND = /Nothing on show here|Hier ist nichts ausgestellt/;
const FIXED = ["#/", "#/all", "#/status", "#/adopt"];

/** The component groups of the index, in its order. */
const COMPONENT_GROUPS = GROUPS.map((g) => g.id as string);
/** Every route group: the component groups, then every other route. */
const ROUTE_GROUPS = [...COMPONENT_GROUPS, "pages"];

/**
 * The groups the index links no page in yet. The per-group tests skip these
 * and only these, decided here rather than from the page they open: a width
 * whose index lost a group's links would otherwise skip that group and pass
 * with nothing checked. The first test holds this list to the index.
 */
// `charts`: the kit holds no chart yet; the charts the Atlas showed were the
// app's own and left with the app's code.
const EMPTY_GROUPS: readonly string[] = ["charts", "public"];

/** The text controls the dead-control check fills. */
const TEXT_CONTROLS =
  "[data-controls] input[id^='ctl-']:not([type=number]):not([type=checkbox]):not([role=switch])";

interface RouteMap {
  /** Route group → its routes, in the index's order. */
  groups: Record<string, string[]>;
  /** Every route the index links, and the fixed pages. */
  all: string[];
  /** Routes under a `[data-route-group]` this file does not know. */
  unknown: string[];
  /** Routes the index lists under two groups. */
  twice: string[];
}

/**
 * Every route the index links, read from the page itself (sidebar or drawer;
 * the sidebar stays in the DOM below lg, hidden, so its links read at every
 * width), by the `[data-route-group]` its link sits in. A route outside every
 * group is a page.
 */
async function routeMap(page: Page): Promise<RouteMap> {
  const links = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLAnchorElement>('nav a[href^="#/"]')].map(
      (a) => ({
        href: a.getAttribute("href")!,
        group:
          a.closest<HTMLElement>("[data-route-group]")?.dataset["routeGroup"] ??
          "",
      }),
    ),
  );
  const groups: Record<string, string[]> = Object.fromEntries(
    ROUTE_GROUPS.map((g) => [g, []]),
  );
  const home = new Map<string, string>();
  const unknown: string[] = [];
  const twice = new Set<string>();
  for (const { href, group } of [
    ...FIXED.map((href) => ({ href, group: "" })),
    ...links,
  ]) {
    const g = group || "pages";
    const was = home.get(href);
    if (was !== undefined) {
      if (was !== g) twice.add(href);
      continue;
    }
    home.set(href, g);
    if (groups[g]) groups[g].push(href);
    else unknown.push(`${href} in ${g}`);
  }
  return { groups, all: [...home.keys()], unknown, twice: [...twice] };
}

/** A page at a width and theme that collects every console error, failed or outside request. */
async function sweepPage(
  browser: Browser,
  baseURL: string,
  vp: { width: number; height: number },
  theme: (typeof THEMES)[number],
) {
  const ctx = await browser.newContext({
    viewport: vp,
    hasTouch: vp.width < 800,
  });
  const page = await ctx.newPage();
  const problems: string[] = [];
  const where: { at: string; prev: string | undefined } = {
    at: "#/",
    prev: undefined,
  };
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`${where.at}: console ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`${where.at}: ${e.message}`));
  // A stage frame the page has already replaced (the reader moved on while
  // it was still loading its chunks) has its loads aborted by the browser.
  // That is the frame being discarded, not a broken request: such an abort
  // is excused only for a frame of the route the sweep just left, and only
  // while the frame is gone when the problems are read (abort-excuse.ts).
  const frameRoute = new WeakMap<Frame, string>();
  page.on("frameattached", (f) => frameRoute.set(f, where.at));
  const aborted: { frame: Frame; failed: FailedRequest; text: string }[] = [];
  page.on("requestfailed", (r) => {
    const text = `${where.at}: failed ${r.url()}`;
    // A service worker's request has no frame (Playwright throws on
    // `frame()`): it is never a stage frame's discarded load.
    const frame = r.serviceWorker() ? null : r.frame();
    if (frame && frame !== page.mainFrame())
      aborted.push({
        frame,
        text,
        failed: {
          errorText: r.failure()?.errorText,
          isSubframe: true,
          frameRoute: frameRoute.get(frame),
          currentRoute: where.at,
          previousRoute: where.prev,
          frameDetached: false,
        },
      });
    else problems.push(text);
  });
  page.on("response", (r) => {
    if (r.status() >= 400)
      problems.push(`${where.at}: ${r.status()} ${r.url()}`);
  });
  let open = 0;
  const inflight = () => open;
  page.on("requestfinished", () => open--);
  page.on("requestfailed", () => open--);
  page.on("request", (r) => {
    open++;
    const u = r.url();
    if (
      !u.startsWith(baseURL) &&
      !u.startsWith("data:") &&
      !u.startsWith("blob:")
    )
      problems.push(`${where.at}: outside request ${u}`);
  });
  await page.goto(`/${theme === "night" ? "#/?theme=night" : "#/"}`);
  await page.waitForLoadState("networkidle");
  /** Every problem, aborts included unless excusedAbort excuses them. */
  const left = () => [
    ...problems,
    ...aborted
      .filter(
        (a) =>
          !excusedAbort({ ...a.failed, frameDetached: a.frame.isDetached() }),
      )
      .map((a) => a.text),
  ];
  return { ctx, page, problems, left, where, inflight };
}

/**
 * Text controls a specimen shows only in a state the stage does not start
 * in. Each one names that state; the list only shrinks.
 */
const STATE_GATED: Record<string, string> = {
  "#/c/inline-confirm ctl-confirmLabel":
    "the confirm step: the label shows once Stornieren is pressed",
};

/**
 * A component page that shows a text control from its first state, so the
 * first test proves TEXT_CONTROLS still finds one even once STATE_GATED is
 * empty.
 */
const TEXT_CONTROL_PROBE = "#/c/input";

/**
 * The routes of one route group, read at the page's own width. The sidebar
 * keeps every link in the DOM at every width, so the whole index must read
 * here too, and a group not in EMPTY_GROUPS must link a page.
 */
async function routesOf(page: Page, group: string): Promise<string[]> {
  const map = await routeMap(page);
  expect(
    map.all.length,
    "the index links its routes at this width",
  ).toBeGreaterThan(50);
  const mine = map.groups[group]!;
  expect(mine.length, `the ${group} group links no page here`).toBeGreaterThan(
    0,
  );
  return mine;
}

test("every route sits in one route group, and the dead-control check still finds its controls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/");
  await page.waitForLoadState("networkidle");
  const map = await routeMap(page);
  expect(map.all.length).toBeGreaterThan(50);
  expect(map.unknown, "a group this file does not know").toEqual([]);
  expect(map.twice, "a route the index lists under two groups").toEqual([]);
  expect(
    ROUTE_GROUPS.filter((g) => map.groups[g]!.length === 0),
    "EMPTY_GROUPS lists exactly the groups the index links no page in",
  ).toEqual(ROUTE_GROUPS.filter((g) => EMPTY_GROUPS.includes(g)));
  // The dead-control check walks the component groups only.
  expect(
    map.groups["pages"]!.filter((r) => r.startsWith("#/c/")),
    "a component page outside every component group",
  ).toEqual([]);
  const linked = new Set(map.all);
  const gatedRoutes = Object.keys(STATE_GATED).map((key) => {
    const route = key.split(" ")[0]!;
    expect(
      linked.has(route),
      `${key}: no longer on a page: delete from STATE_GATED`,
    ).toBe(true);
    return route;
  });
  expect(
    linked.has(TEXT_CONTROL_PROBE),
    `${TEXT_CONTROL_PROBE} left the index: pick another TEXT_CONTROL_PROBE`,
  ).toBe(true);
  // Pages with a known text control: the selector still finds it.
  for (const route of new Set([TEXT_CONTROL_PROBE, ...gatedRoutes])) {
    await page.evaluate((h) => (location.hash = h), route.slice(1));
    await page.waitForFunction(
      (p) =>
        document.querySelector<HTMLElement>("main#main")?.dataset["route"] ===
          p && !!document.querySelector("main#main h1"),
      route.slice(1),
    );
    await expect(
      page.locator(TEXT_CONTROLS).first(),
      `${route}: TEXT_CONTROLS finds no text control`,
    ).toBeAttached();
  }
});

for (const vp of VIEWPORTS)
  for (const theme of THEMES)
    for (const group of ROUTE_GROUPS)
      test(`every route at ${vp.width} in ${theme} (${group})`, async ({
        browser,
        baseURL,
      }) => {
        test.skip(
          EMPTY_GROUPS.includes(group),
          `no page in the ${group} group yet`,
        );
        const sweep = await sweepPage(browser, baseURL!, vp, theme);
        const mine = await routesOf(sweep.page, group);

        for (const r of mine) {
          sweep.where.prev = sweep.where.at;
          sweep.where.at = r;
          if (!(await go(sweep.page, r, theme, sweep.inflight))) {
            sweep.problems.push(
              `${r}: never rendered its page (no h1 in main)`,
            );
            continue;
          }
          const probe = await sweep.page.evaluate(() => ({
            h1: [...document.querySelectorAll("h1")].map(
              (h) => h.textContent ?? "",
            ),
            // A page-frame specimen keeps its own page's h1 ("Mitglieder" in
            // MemberShell's tile): the specimen is inert and aria-hidden, so
            // no reader hears it. That is the recorded exemption; what a
            // reader hears is exactly one h1, the page's own. A composed
            // screen shown inside a page (Compose's desk) sets its title to
            // aria-level 2.
            heard: [...document.querySelectorAll("h1")].filter(
              (h) =>
                !h.closest('[inert], [aria-hidden="true"]') &&
                (h.getAttribute("aria-level") ?? "1") === "1",
            ).length,
            over: document.documentElement.scrollWidth - innerWidth,
          }));
          if (probe.h1.some((h) => NOT_FOUND.test(h)))
            sweep.problems.push(`${r}: not found`);
          if (probe.heard !== 1)
            sweep.problems.push(
              `${r}: ${probe.heard} h1 a reader hears, not 1`,
            );
          if (probe.over > 1)
            sweep.problems.push(`${r}: scrolls sideways by ${probe.over} px`);
        }

        expect(sweep.left()).toEqual([]);
        await sweep.ctx.close();
      });

for (const vp of VIEWPORTS)
  for (const theme of THEMES)
    test(`the wall holds every tile at ${vp.width} in ${theme}`, async ({
      browser,
      baseURL,
    }) => {
      const { ctx, page, problems, left, where, inflight } = await sweepPage(
        browser,
        baseURL!,
        vp,
        theme,
      );
      // The wall: every tile loads and none sits under the text floor.
      where.prev = where.at;
      where.at = "#/all";
      expect(await go(page, "#/all?qa=1", theme, inflight)).toBe(true);
      // A phone shows the first tiles and a button for the rest;
      // the rest are display:none, so they would never load. Every tile is
      // checked, so the rest go on show first.
      const more = page.locator("[data-wall-more]");
      if (await more.isVisible()) await more.click();
      // Down to the end of the wall as it grows: on a cold page a tile is a
      // short placeholder until its specimen loads, so the height read before
      // the first scroll is too short at phone widths, and the tiles past it
      // never come near the viewport (a walk over every route used to warm
      // the specimens first and hid this).
      const height = () =>
        page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < (await height()); y += vp.height * 0.8) {
        await scrollStep(page, y);
        await page.waitForTimeout(80);
      }
      await page.waitForFunction(
        () => !document.querySelector('[data-tile][data-loaded="0"]'),
        undefined,
        { timeout: 60_000 },
      );
      await page.waitForTimeout(500);
      const below = await page.evaluate(() =>
        [...document.querySelectorAll("[data-below-floor]")].map(
          (e) =>
            `${e.getAttribute("data-specimen")} at ${e.getAttribute("data-text-px")} px`,
        ),
      );
      for (const b of below)
        problems.push(`#/all: under the 11 px floor: ${b}`);
      // Every tile keeps its specimen: nothing fixed or sticky escapes to the
      // viewport (StickyActionBar's bar sat over every phone screen), nothing
      // is cut at an edge, and from 390 up no text wears an ellipsis.
      const wall = await page.evaluate(
        ([w, WHOLE]) => {
          const out: string[] = [];
          for (const t of document.querySelectorAll<HTMLElement>(
            "[data-tile]",
          )) {
            const id = t.getAttribute("data-tile");
            const tr = t.getBoundingClientRect();
            const s = t.querySelector<HTMLElement>("[data-specimen]");
            if (!s) continue;
            for (const el of s.querySelectorAll("*")) {
              const pos = getComputedStyle(el).position;
              if (pos !== "fixed" && pos !== "sticky") continue;
              const q = el.getBoundingClientRect();
              if (q.width < 1 || q.height < 1) continue;
              if (
                q.top < tr.top - 1 ||
                q.bottom > tr.bottom + 1 ||
                q.left < tr.left - 1 ||
                q.right > tr.right + 1
              )
                out.push(`${id}: a ${pos} part leaves its tile`);
            }
            if (s.dataset["cut"])
              out.push(`${id}: cut at an edge (${s.dataset["cut"]})`);
            // A card in a page-sized box (ViewportBox) shows whole: the
            // DetailHero tile cut its card under "Per Mail senden". Tiles that
            // crop a long page on purpose (a shell, a query row) are not listed.
            if (WHOLE.includes(id ?? ""))
              for (const b of s.querySelectorAll<HTMLElement>(
                "[data-viewport-box]",
              ))
                if (b.scrollHeight > b.clientHeight + 1)
                  out.push(
                    `${id}: its page box cuts the content (${b.scrollHeight} px in ${b.clientHeight})`,
                  );
            if (w >= 390 && s.dataset["trunc"])
              out.push(`${id}: truncated (${s.dataset["trunc"]})`);
          }
          // Each family's grid leaves no empty cell above its last row.
          for (const box of document.querySelectorAll<HTMLElement>(
            "[data-wall-box]",
          )) {
            if (box.dataset["wallMode"] !== "grid") continue;
            const cols = Number(box.dataset["wallCols"]);
            const taken = new Set<string>();
            let rows = 0;
            for (const li of box.querySelectorAll<HTMLElement>(
              "[data-wall-cell]",
            )) {
              const cs = getComputedStyle(li);
              const c0 = parseInt(cs.gridColumnStart) - 1;
              const r0 = parseInt(cs.gridRowStart) - 1;
              const cw = parseInt(
                /span (\d+)/.exec(li.style.gridColumn)?.[1] ?? "1",
              );
              const rh = parseInt(
                /span (\d+)/.exec(li.style.gridRow)?.[1] ?? "1",
              );
              rows = Math.max(rows, r0 + rh);
              for (let y = r0; y < r0 + rh; y++)
                for (let x = c0; x < c0 + cw; x++) taken.add(`${y},${x}`);
            }
            let holes = 0;
            for (let y = 0; y < rows - 1; y++)
              for (let x = 0; x < cols; x++)
                if (!taken.has(`${y},${x}`)) holes++;
            if (holes)
              out.push(
                `the wall leaves ${holes} empty cells above its last row`,
              );
          }
          return out;
        },
        [vp.width, WHOLE_TILES] as const,
      );
      for (const w of wall) problems.push(`#/all: ${w}`);

      expect(left()).toEqual([]);
      await ctx.close();
    });

for (const vp of VIEWPORTS)
  for (const theme of THEMES)
    test(`the seam rests clear of text and shows its focus at ${vp.width} in ${theme}`, async ({
      browser,
    }) => {
      const ctx = await browser.newContext({
        viewport: vp,
        hasTouch: vp.width < 800,
      });
      const page = await ctx.newPage();
      await page.goto(theme === "night" ? "/#/?theme=night" : "/#/");
      await page.waitForSelector('[data-dusk][data-settled="1"]', {
        timeout: 30_000,
      });
      await page.waitForTimeout(300);
      const crossed = await page.evaluate(() => {
        const box = document.querySelector<HTMLElement>("[data-dusk]")!;
        const day = box.querySelector<HTMLElement>("[data-dusk-day]")!;
        const c = box.getBoundingClientRect();
        const x = c.left + (Number(box.dataset["seamPos"]) / 100) * c.width;
        const out: string[] = [];
        const walk = document.createTreeWalker(day, NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          if (!n.textContent?.trim()) continue;
          range.selectNodeContents(n);
          for (const r of range.getClientRects())
            if (r.width > 0 && r.left - 1 < x && r.right + 1 > x)
              out.push(n.textContent.trim().slice(0, 30));
        }
        return out;
      });
      expect(crossed, "the seam at rest crosses these words").toEqual([]);

      const knob = page.locator("[data-dusk] [role=slider]");
      await knob.evaluate((el) =>
        (el as HTMLElement).focus({ focusVisible: true } as FocusOptions),
      );
      const outline = await knob.evaluate(
        (el) => getComputedStyle(el).outlineStyle,
      );
      expect(outline).not.toBe("none");
      await ctx.close();
    });

for (const group of ROUTE_GROUPS)
  test(`every route loads without shifting, CLS ≤ 0.02 (${group})`, async ({
    browser,
  }) => {
    test.skip(
      EMPTY_GROUPS.includes(group),
      `no page in the ${group} group yet`,
    );
    const index = await browser.newPage();
    await index.goto("/#/");
    await index.waitForLoadState("networkidle");
    const mine = await routesOf(index, group);
    await index.close();
    const shifts: string[] = [];
    for (const route of mine) {
      // A fresh context per route: a cold load, as a visitor's first one.
      const ctx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
      });
      const page = await ctx.newPage();
      await page.addInitScript(() => {
        (window as unknown as { __cls: number }).__cls = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as (PerformanceEntry & {
            value: number;
            hadRecentInput: boolean;
          })[])
            if (!e.hadRecentInput)
              (window as unknown as { __cls: number }).__cls += e.value;
        }).observe({ type: "layout-shift", buffered: true });
      });
      await page.goto("/" + route);
      await page.waitForSelector("main#main h1", { timeout: 15_000 });
      await page.waitForTimeout(1200);
      const cls = await page.evaluate(
        () => (window as unknown as { __cls: number }).__cls,
      );
      if (cls > 0.02) shifts.push(`${route}: CLS ${cls.toFixed(3)}`);
      await ctx.close();
    }
    expect(shifts).toEqual([]);
  });

for (const group of COMPONENT_GROUPS)
  test(`every text control changes its stage (no dead controls, ${group})`, async ({
    page,
  }) => {
    test.skip(
      EMPTY_GROUPS.includes(group),
      `no page in the ${group} group yet`,
    );
    const MARK = "Zwetschgndatschi";
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#/");
    await page.waitForLoadState("networkidle");
    const pages = await routesOf(page, group);
    const dead: string[] = [];
    const gated = new Set<string>();
    let seen = 0;
    for (const r of pages) {
      await page.evaluate((h) => (location.hash = h), r.slice(1));
      await page.waitForFunction(
        (p) =>
          document.querySelector<HTMLElement>("main#main")?.dataset["route"] ===
            p && !!document.querySelector("main#main h1"),
        r.slice(1),
      );
      await page.waitForTimeout(150);
      const ids = await page.evaluate(
        (sel) =>
          [...document.querySelectorAll<HTMLInputElement>(sel)].map(
            (i) => i.id,
          ),
        TEXT_CONTROLS,
      );
      for (const id of ids) {
        seen++;
        const key = `${r} ${id}`;
        const canvas = page.locator("[data-stage-canvas]").first();
        // A mark of its own per control: with one shared mark, a live first
        // control would leave the mark in a frame and pass a dead second one.
        const mark = `${MARK}${seen}`;
        const before = await canvas.innerHTML();
        await page.locator(`#${id}`).fill(mark);
        await page.waitForTimeout(300);
        let changed = (await canvas.innerHTML()) !== before;
        // Overlays render in a frame inside the canvas; the frame's own
        // document carries the text.
        for (const f of page.frames())
          if (!changed && f !== page.mainFrame())
            changed = (await f.content().catch(() => "")).includes(mark);
        if (key in STATE_GATED) {
          gated.add(key);
          continue;
        }
        if (!changed) dead.push(key);
      }
    }
    expect(dead, "these text controls change nothing on the stage").toEqual([]);
    // A gated control of this group's pages that is gone: delete it from
    // STATE_GATED. A gated page that left the index entirely: the first test.
    const gone = Object.keys(STATE_GATED).filter(
      (k) => pages.includes(k.split(" ")[0]!) && !gated.has(k),
    );
    expect(gone, "no longer on a page: delete from STATE_GATED").toEqual([]);
  });

/** The BRIEF's viewports: the hero's payoff happens in the first one. */
const NINE = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 1366 },
  { width: 1180, height: 820 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 1728, height: 1117 },
  { width: 2560, height: 1440 },
  { width: 3440, height: 1440 },
];
test("Freigeben sits in the first viewport at every BRIEF width, in English and German, with 16 px to spare", async ({
  browser,
}) => {
  const low: string[] = [];
  for (const lang of ["", "?lang=de"])
    for (const vp of NINE) {
      const ctx = await browser.newContext({
        viewport: vp,
        hasTouch: vp.width < 800,
      });
      const page = await ctx.newPage();
      await page.goto(`/#/${lang}`);
      await page.waitForSelector('[data-dusk][data-settled="1"]', {
        timeout: 30_000,
      });
      const bottom = await page.evaluate(() => {
        const b = [
          ...document.querySelectorAll<HTMLElement>("[data-dusk-day] button"),
        ].find((x) => /Freigeben/.test(x.textContent ?? ""));
        return b ? b.getBoundingClientRect().bottom : Infinity;
      });
      if (bottom > vp.height - 16)
        low.push(
          `${lang || "en"} ${vp.width}x${vp.height}: Freigeben ends at ${Math.round(bottom)}`,
        );
      await ctx.close();
    }
  expect(low).toEqual([]);
});

test("no chart or curve text renders under 11 px on a phone", async ({
  browser,
}) => {
  const small: string[] = [];
  for (const width of [320, 390]) {
    const ctx = await browser.newContext({
      viewport: { width, height: 844 },
      hasTouch: true,
    });
    const page = await ctx.newPage();
    const inflight = trackRequests(page);
    await page.goto("/#/");
    for (const r of [
      "#/",
      "#/f/duo",
      "#/f/motion",
      "#/f/colour",
      "#/f/type",
      "#/f/shape",
      "#/f/density",
    ]) {
      expect(await go(page, r, "day", inflight)).toBe(true);
      await page.waitForTimeout(300);
      const found = await page.evaluate(() =>
        [...document.querySelectorAll<SVGTextElement>("main svg text")]
          .filter(
            (t) =>
              !t.closest("[data-specimen], [aria-hidden=true] [data-specimen]"),
          )
          .map((t) => {
            const m = t.getScreenCTM();
            const px =
              parseFloat(getComputedStyle(t).fontSize) *
              (m ? Math.hypot(m.a, m.b) : 1);
            return { px, s: (t.textContent ?? "").trim().slice(0, 20) };
          })
          .filter((x) => x.s && x.px < 10.75)
          .map((x) => `${x.s} at ${x.px.toFixed(1)} px`),
      );
      for (const f of found) small.push(`${r} at ${width}: ${f}`);
    }
    await ctx.close();
  }
  expect(small).toEqual([]);
});

test("the component details open inside the page at 320 and 390", async ({
  browser,
}) => {
  const out: string[] = [];
  for (const width of [320, 390]) {
    const ctx = await browser.newContext({
      viewport: { width, height: 844 },
      hasTouch: true,
    });
    const page = await ctx.newPage();
    const inflight = trackRequests(page);
    await page.goto("/#/");
    expect(await go(page, "#/c/button", "day", inflight)).toBe(true);
    await page.locator("[data-details] summary").click();
    const over = await page.evaluate(() => {
      const a = document.querySelector("article")!.getBoundingClientRect();
      return [...document.querySelectorAll("[data-details] *")]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.right > a.right + 1).length;
    });
    if (over) out.push(`${width}: ${over} elements run past the page`);
    await ctx.close();
  }
  expect(out).toEqual([]);
});

test("the density floors read a finite height for every bar, under both pointers", async ({
  page,
}) => {
  const inflight = trackRequests(page);
  await page.goto("/#/");
  expect(await go(page, "#/f/density", "day", inflight)).toBe(true);
  const bars = page.locator("[data-density-floors] [data-floor-px]");
  await expect(bars.first()).toBeVisible();
  await expect
    .poll(
      async () =>
        (
          await bars.evaluateAll((els) =>
            els.map((el) => Number(el.getAttribute("data-floor-px"))),
          )
        ).filter((n) => !Number.isFinite(n) || n <= 0).length,
    )
    .toBe(0);
  // two pointers, three floors, comfortable and compact
  expect(await bars.count()).toBe(12);
});

test("a boolean turned off reaches the frame (ListHead toolbar actions)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const inflight = trackRequests(page);
  await page.goto("/#/");
  // The toolbar's actions, inline or folded into its overflow menu.
  const ACTIONS =
    '[data-testid="list-head-overflow"], [data-testid="toolbar-overflow"], [data-testid="sc-remind"]';
  const inFrame = async () => {
    await page.waitForTimeout(800);
    const f = page
      .frames()
      .find((x) => x !== page.mainFrame() && x.url().includes("list-head"));
    return f ? await f.locator(ACTIONS).count() : -1;
  };
  expect(await go(page, "#/c/list-head", "day", inflight)).toBe(true);
  expect(await inFrame()).toBeGreaterThan(0);
  expect(await go(page, "#/c/list-head?actions=0", "day", inflight)).toBe(true);
  expect(await inFrame()).toBe(0);
});

test("the wall loads without shifting on a phone, CLS ≤ 0.02", async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    (window as unknown as { __cls: number }).__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
      })[])
        if (!e.hadRecentInput)
          (window as unknown as { __cls: number }).__cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/#/all");
  await page.waitForSelector("[data-wall]", { timeout: 30_000 });
  await page.waitForTimeout(1500);
  const cls = await page.evaluate(
    () => (window as unknown as { __cls: number }).__cls,
  );
  expect(cls).toBeLessThanOrEqual(0.02);
  await ctx.close();
});
