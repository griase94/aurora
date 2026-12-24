/**
 * The wall's runtime: a tile's specimen mounts when the tile nears the
 * screen, a screenful per frame in one flush, nearest first; far specimens go
 * only when the mounted specimens hold more elements than their budget; the QA
 * heuristics (data-cut and its kin) run only in QA mode. Structural guards
 * rather than timings: a timing budget would flake on a slow runner. The
 * style-cost guard counts the elements a recalculation touches, which is
 * the same on every machine.
 */
import { expect, test, type Page } from "@playwright/test";
import { drawn, pageHeight } from "./_helpers/scroll";

test.use({ viewport: { width: 1440, height: 900 } });

/** The most specimens one frame may mount (work.ts MOUNT_BATCH is 12): a wall's worth in one is the bug. */
const MOUNTS_PER_FRAME = 16;
/** The most mounts the way back up the wall may cost (work.ts MOUNT_BATCH is 12): the wall's specimens fit their budget, so none is remounted. */
const MOUNTS_ON_THE_WAY_UP = 12;
/** work.ts SPECIMEN_BUDGET (4000), with room for what mounts between two trims. */
const SPECIMEN_LIMIT = 4000 + 1000;

test("the wall mounts a few tiles at rest, a screenful per frame while scrolling, drops nothing under its specimen budget, and remounts nothing on the way back up", async ({
  page,
}) => {
  await page.addInitScript(() => {
    (window as unknown as { __mounts: number[] }).__mounts = [];
    document.addEventListener("DOMContentLoaded", () => {
      new MutationObserver((records) => {
        const n = records.filter(
          (r) => (r.target as HTMLElement).getAttribute("data-mounted") === "1",
        ).length;
        if (n) (window as unknown as { __mounts: number[] }).__mounts.push(n);
      }).observe(document.body, {
        subtree: true,
        attributes: true,
        attributeFilter: ["data-mounted"],
      });
    });
  });
  await page.goto("/#/all");
  await page.waitForSelector("[data-tile]");
  const tiles = await page.locator("[data-tile]").count();
  await page.waitForTimeout(1500);
  const rest = await page.locator('[data-tile][data-mounted="1"]').count();
  expect(rest).toBeGreaterThan(0);
  expect(rest).toBeLessThan(tiles / 2);
  await page.evaluate(
    () => ((window as unknown as { __mounts: number[] }).__mounts.length = 0),
  );
  for (let y = 0; y < (await pageHeight(page)); y += 700) {
    await page.mouse.wheel(0, 700);
    await drawn(page);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(1500);
  // Never a wall's worth of specimens mounted in one frame's work.
  const mounts = await page.evaluate(
    () => (window as unknown as { __mounts: number[] }).__mounts,
  );
  expect(mounts.length).toBeGreaterThan(5);
  expect(Math.max(...mounts)).toBeLessThanOrEqual(MOUNTS_PER_FRAME);
  // Under the budget nothing is dropped on distance alone: the first tile is
  // still mounted at the bottom, and the specimens fit their limit. (The
  // budget counts the specimens; the wall's own chrome, thousands of elements
  // on its own, is outside it.)
  const specimens = await page.evaluate(() =>
    [...document.querySelectorAll("[data-tile] [data-specimen]")].reduce(
      (n, s) => n + s.getElementsByTagName("*").length,
      0,
    ),
  );
  expect(specimens).toBeLessThan(SPECIMEN_LIMIT);
  await expect(page.locator("[data-wall] [data-tile]").first()).toHaveAttribute(
    "data-mounted",
    "1",
  );
  // The way back up costs nothing: a trim that ran on every batch (a budget
  // below the empty wall's own element count) dropped every far tile, and
  // every one of them mounted again here, 70 in a pass.
  await page.evaluate(
    () => ((window as unknown as { __mounts: number[] }).__mounts.length = 0),
  );
  for (let y = await pageHeight(page); y > 0; y -= 700) {
    await page.mouse.wheel(0, -700);
    await drawn(page);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(1500);
  const up = await page.evaluate(() =>
    (window as unknown as { __mounts: number[] }).__mounts.reduce(
      (a, b) => a + b,
      0,
    ),
  );
  expect(up).toBeLessThanOrEqual(MOUNTS_ON_THE_WAY_UP);
});

test("a mounted tile fits again when its specimen grows after the first fit", async ({
  page,
}) => {
  // A late font, async data or a transition grows a specimen after its tile
  // settled; the tile's own scale must follow, or the specimen spills.
  await page.goto("/#/all");
  await page.waitForSelector("[data-tile] [data-specimen] > *");
  await page.waitForTimeout(3000);
  const result = await page.evaluate(async () => {
    const tiles = [...document.querySelectorAll<HTMLElement>("[data-tile]")]
      .filter((t) => t.querySelector("[data-specimen] > *"))
      .slice(0, 4);
    const out: { id: string; before: string; after: string }[] = [];
    for (const t of tiles) {
      const sp = t.querySelector<HTMLElement>("[data-specimen]")!;
      const before = sp.style.transform;
      const inner = (sp.firstElementChild as HTMLElement | null) ?? sp;
      const block = document.createElement("div");
      block.style.cssText = "width:900px;height:300px;background:red";
      inner.appendChild(block);
      await new Promise((r) => setTimeout(r, 1500));
      out.push({
        id: t.dataset["tile"] ?? "",
        before,
        after: sp.style.transform,
      });
    }
    return out;
  });
  expect(result.length).toBeGreaterThan(0);
  for (const r of result) {
    expect(r.after, `${r.id} was fitted again to its grown specimen`).not.toBe(
      r.before,
    );
  }
});

/** Mounts a wall (entered by `enter`), scrolls it and checks that a DOM insert restyles its own subtree only. */
async function expectWallRestylesLocally(
  page: Page,
  enter: () => Promise<void>,
) {
  // A :has() whose subject is an ancestor of a universal selector (the kit's
  // old `.pc-tail:has(...) > *`, `group-has-*` on every field) made every DOM
  // insert anywhere on the page restyle the whole document: 9,000 elements per
  // mounted tile. The trace counts the elements each recalculation touched.
  await enter();
  for (let i = 0; i < 12; i++) {
    await page.mouse.wheel(0, 700);
    await page.waitForTimeout(150);
  }
  // The toasts' tile is always among the mounted ones, however long the wall
  // is. While it stands, every other Toaster is hidden; a rule that asked
  // `body:has(...)` for that made the whole page restyle as soon as it met a
  // live one. The page's own Toaster is there for a frame at most, so the test
  // brings one that stays.
  await page.locator('[data-tile="toaster"]').scrollIntoViewIfNeeded();
  await expect(
    page.locator("[data-toast-specimen] [data-sonner-toast]").first(),
  ).toBeAttached({ timeout: 15_000 });
  const other = await page.evaluate(() => {
    const toaster = document.createElement("div");
    toaster.dataset["slot"] = "toaster";
    const list = document.createElement("ol");
    list.dataset["sonnerToaster"] = "";
    toaster.append(list);
    document.body.append(toaster);
    return getComputedStyle(list).display;
  });
  expect(other, "another Toaster beside the specimen").toBe("none");
  await page.waitForTimeout(2500);
  const total = await page.evaluate(
    () => document.getElementsByTagName("*").length,
  );
  expect(total, "a wall big enough to tell the two apart").toBeGreaterThan(
    2500,
  );
  // Chromium takes the page for "asked about" once some element fits the rest of a
  // `body:has(…) .x`. Left to chance, the fault shows in some loads only; so the
  // test brings such a question, and an insert that may answer it.
  await page.evaluate(() => {
    const style = document.createElement("style");
    style.textContent =
      "body:has(.probe-answer) .probe-asked { outline-color: red }";
    const asked = document.createElement("i");
    asked.className = "probe-asked";
    document.head.append(style);
    document.body.append(asked);
    void document.body.offsetHeight;
  });
  const browser = page.context().browser()!;
  // The marks tell this test's own inserts from the wall's: on a busy machine it
  // is still mounting tiles, and a tile's new stylesheet restyles the page once.
  await browser.startTracing(page, {
    categories: ["devtools.timeline", "blink.user_timing"],
  });
  const cloned = await page.evaluate(async () => {
    const src = [
      ...document.querySelectorAll<HTMLElement>("[data-tile] [data-layout-w]"),
    ].find((n) => n.querySelectorAll("*").length > 30)!;
    const host = document.querySelector("[data-tile]")!;
    let size = 0;
    for (let i = 0; i < 4; i++) {
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
      void document.body.offsetHeight;
      const c = src.cloneNode(true) as HTMLElement;
      c.classList.add("probe-answer");
      size = c.querySelectorAll("*").length;
      performance.mark("insert-start");
      host.appendChild(c);
      void document.body.offsetHeight;
      c.remove();
      void document.body.offsetHeight;
      performance.mark("insert-end");
    }
    return size;
  });
  const trace = JSON.parse((await browser.stopTracing()).toString()) as {
    traceEvents: {
      name: string;
      ts: number;
      args?: { elementCount?: number };
    }[];
  };
  const marks = (name: string) =>
    trace.traceEvents
      .filter((e) => e.name === name)
      .map((e) => e.ts)
      .sort((a, b) => a - b);
  const ends = marks("insert-end");
  const inserts = marks("insert-start").map((from, i) => [from, ends[i]!]);
  expect(inserts, "every insert is marked in the trace").toHaveLength(4);
  const counts = trace.traceEvents
    .filter(
      (e) =>
        e.name === "UpdateLayoutTree" &&
        inserts.some(([from, to]) => e.ts >= from! && e.ts <= to!),
    )
    .map((e) => e.args?.elementCount ?? 0)
    .filter((n) => n > 0);
  expect(counts.length).toBeGreaterThan(3);
  // A clone's own elements plus its neighbours: never a quarter of the document.
  expect(
    Math.max(...counts),
    `recalcs of a ${cloned}-element clone in a ${total}-element wall: ${counts.join(",")}`,
  ).toBeLessThan(Math.max(1000, total * 0.25));
}

test("a specimen mounted into the wall restyles its own subtree, not the whole document", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "reads Chromium's UpdateLayoutTree trace events",
  );
  await expectWallRestylesLocally(page, async () => {
    await page.goto("/#/all");
    await page.waitForSelector("[data-tile]");
  });
});

test("the same holds for a wall reached from a component page with a states matrix (the forced-states sheet is switched off again)", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "reads Chromium's UpdateLayoutTree trace events",
  );
  await expectWallRestylesLocally(page, async () => {
    await page.goto("/#/c/button");
    await page.waitForSelector("[data-matrix]");
    await page.waitForSelector("style[data-sc-forced-states]", {
      state: "attached",
    });
    await page.evaluate(() => {
      location.hash = "#/all";
    });
    await page.waitForSelector("[data-tile]");
    await page.waitForSelector("[data-matrix]", { state: "detached" });
    // The sheet stays in the head, switched off: none of its rules apply.
    expect(
      await page.evaluate(
        () =>
          (
            document.querySelector(
              "style[data-sc-forced-states]",
            ) as HTMLStyleElement
          ).sheet!.disabled,
      ),
    ).toBe(true);
  });
});

/** The tiles in view are mounted and fitted: none has changed its specimen's box for 30 frames. */
async function tilesAtRest(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const w = window as unknown as { __boxes?: string; __same?: number };
      const inView = [
        ...document.querySelectorAll<HTMLElement>("[data-tile]"),
      ].filter((t) => {
        const r = t.getBoundingClientRect();
        return r.bottom > 0 && r.top < innerHeight;
      });
      const boxes = inView
        .map((t) => {
          const r = t.querySelector("[data-specimen]")!.getBoundingClientRect();
          return `${t.dataset["tile"]} ${t.dataset["mounted"]} ${r.top} ${r.height}`;
        })
        .join();
      w.__same = boxes === w.__boxes ? (w.__same ?? 0) + 1 : 0;
      w.__boxes = boxes;
      return (
        w.__same >= 30 && inView.every((t) => t.dataset["mounted"] === "1")
      );
    },
    undefined,
    { polling: "raf", timeout: 20_000 },
  );
}

/**
 * A specimen is centred in a tile that keeps its height, so one that grows in
 * view moves its own top and nothing else. The browser's scroll anchoring would
 * take that top for the page's place and scroll by half of the growth: the wall
 * would jump while its tiles load, and a family link would miss its head.
 */
test("a specimen that grows in view does not move the page", async ({
  page,
}) => {
  await page.goto("/#/all");
  await page.waitForSelector("[data-tile]");
  const seen: {
    part: number;
    first: string;
    grown: number;
    tile: number;
    page: number;
  }[] = [];
  // Places along the wall, by its tiles: the page goes on below them.
  for (const part of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    await page.evaluate((at) => {
      const tiles = document.querySelectorAll("[data-tile]");
      tiles[Math.floor(at * tiles.length)]!.scrollIntoView();
    }, part);
    await tilesAtRest(page);
    seen.push(
      await page.evaluate(async (at) => {
        const frames = async (n: number) => {
          for (let i = 0; i < n; i++)
            await new Promise((r) => requestAnimationFrame(r));
        };
        const edge =
          parseFloat(
            getComputedStyle(document.documentElement).scrollPaddingTop,
          ) || 0;
        // A row cut by the upper edge: the first thing in view is a specimen.
        const tiles = document.querySelectorAll<HTMLElement>("[data-tile]");
        const tile = tiles[Math.floor(at * tiles.length)]!;
        scrollBy(0, tile.getBoundingClientRect().top - edge + 20);
        await frames(4);
        // Never -0, which is not 0 to an assertion.
        const px = (n: number) => Math.round(n) + 0;
        const y = scrollY;
        const place = tile.getBoundingClientRect().top + y;
        const first = `${tile.dataset["mounted"] === "1" ? "mounted" : "empty"}, ${px(edge + y - place)} px above the edge`;
        const inView = [
          ...document.querySelectorAll<HTMLElement>(
            '[data-mounted="1"] [data-specimen]',
          ),
        ].filter((s) => {
          const r = s.getBoundingClientRect();
          return r.bottom > 0 && r.top < innerHeight;
        });
        for (const s of inView) {
          const more = document.createElement("div");
          more.style.height = "120px";
          s.firstElementChild!.append(more);
        }
        await frames(10);
        return {
          part: at,
          first,
          grown: inView.length,
          tile: px(tile.getBoundingClientRect().top + scrollY - place),
          page: px(scrollY - y),
        };
      }, part),
    );
  }
  for (const s of seen) {
    expect(s.first, `the tile at the upper edge at ${s.part}`).toBe(
      "mounted, 20 px above the edge",
    );
    expect(s.grown, `specimens in view at ${s.part}`).toBeGreaterThan(0);
    expect(s.tile, `the tiles keep their place at ${s.part}`).toBe(0);
  }
  expect(
    seen.map((s) => s.page),
    "the page's own scroll at each place",
  ).toEqual(seen.map(() => 0));
});

/**
 * In one column a tile grows with its specimen. There the specimen has to stay
 * an anchor: something that grows above the view moves the page with it, and
 * what is being read keeps its place.
 */
test("in one column, a specimen read halfway keeps its place when it grows above the view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/all");
  const tile = page.locator('[data-tile="entity-list"]');
  await tile.evaluate((t) => t.scrollIntoView());
  await tilesAtRest(page);
  const moved = await tile.evaluate(async (t) => {
    const frames = async (n: number) => {
      for (let i = 0; i < n; i++)
        await new Promise((r) => requestAnimationFrame(r));
    };
    const specimen = t.querySelector<HTMLElement>("[data-specimen]")!;
    const box = () => specimen.getBoundingClientRect();
    scrollBy(0, box().top + box().height / 2);
    await frames(4);
    const read = box().bottom;
    const more = document.createElement("div");
    more.style.height = "120px";
    specimen.firstElementChild!.prepend(more);
    const grown = Math.round(box().height);
    await frames(10);
    return { by: Math.round(Math.abs(box().bottom - read)), read, grown };
  });
  expect(moved.read, "half of it is in view").toBeGreaterThan(150);
  expect(moved.grown).toBeGreaterThan(420);
  expect(moved.by, "how far the lower edge moved").toBeLessThanOrEqual(1);
});

test("QA heuristics stay out of a visitor's wall and run in QA mode", async ({
  page,
}) => {
  await page.goto("/#/all");
  await page.waitForSelector("[data-tile]");
  await page.waitForTimeout(1500);
  expect(
    await page
      .locator(
        "[data-tile] [data-specimen][data-cut], [data-specimen][data-trunc], [data-specimen][data-midword]",
      )
      .count(),
  ).toBe(0);
  await page.goto("/#/all?qa=1");
  await page.reload();
  await page.waitForSelector("[data-tile]");
  const first = page.locator("[data-wall] [data-tile]").first();
  await expect(first).toHaveAttribute("data-mounted", "1", { timeout: 15_000 });
  for (let y = 0; y < (await pageHeight(page)); y += 700) {
    await page.mouse.wheel(0, 700);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(1500);
  // QA mode keeps every tile it mounted: the sweep reads them all.
  await expect(first).toHaveAttribute("data-mounted", "1");
});

test("after a jump the first mounts hold the tiles in view, and the viewport fills", async ({
  page,
}) => {
  // Structural, not a timing: the queue is ordered by distance to the
  // viewport and a batch takes the nearest tiles, so the reader's screen is
  // among the first mounts (a FIFO left a viewport of empty tiles). A tile
  // whose code is still loading joins a later batch, which is why the order
  // is judged over the first frame's worth of mounts and not tile by tile.
  await page.addInitScript(() => {
    const w = window as unknown as { __order: boolean[][]; __watch: boolean };
    w.__order = [];
    document.addEventListener("DOMContentLoaded", () => {
      new MutationObserver((records) => {
        if (!w.__watch) return;
        const batch: boolean[] = [];
        for (const r of records) {
          const el = r.target as HTMLElement;
          if (el.getAttribute("data-mounted") !== "1") continue;
          const b = el.getBoundingClientRect();
          batch.push(b.bottom > 0 && b.top < innerHeight);
        }
        if (batch.length) w.__order.push(batch);
      }).observe(document.body, {
        subtree: true,
        attributes: true,
        attributeFilter: ["data-mounted"],
      });
    });
  });
  // Mounting has settled when the count of mounted tiles holds for three
  // reads in a row (750 ms): a batch still on its way before the jump would
  // otherwise land after it and be counted as the jump's first.
  const mountsSettle = async () => {
    let last = -1;
    let still = 0;
    await expect
      .poll(
        async () => {
          const n = await page.evaluate(
            () => document.querySelectorAll('[data-mounted="1"]').length,
          );
          still = n > 0 && n === last ? still + 1 : 0;
          last = n;
          return still;
        },
        { timeout: 20_000, intervals: [250] },
      )
      .toBeGreaterThanOrEqual(3);
  };
  await page.goto("/#/all");
  await page.waitForSelector("[data-tile]");
  await mountsSettle();
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.evaluate(() => {
    (window as unknown as { __watch: boolean }).__watch = true;
    scrollTo(0, 0.55 * document.documentElement.scrollHeight);
  });
  expect(h).toBeGreaterThan(3000);
  const order = () =>
    page.evaluate(
      () => (window as unknown as { __order: boolean[][] }).__order,
    );
  await expect
    .poll(async () => (await order()).flat().length, { timeout: 20_000 })
    .toBeGreaterThan(3);
  await mountsSettle();
  // The first frame's worth of mounts (MOUNT_BATCH in work.ts) holds a tile
  // in view. Judged over that many tiles, not over the first batch alone: a
  // tile joins the queue once its code has loaded, so one tile beside the
  // viewport whose code was already there can make a batch of its own before
  // the tiles in view arrive. A queue in document order would spend this
  // many mounts on the margin above the viewport.
  expect((await order()).flat().slice(0, 12)).toContain(true);
  // And the viewport ends up full.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          [...document.querySelectorAll<HTMLElement>("[data-tile]")].filter(
            (t) => {
              const b = t.getBoundingClientRect();
              return (
                b.bottom > 0 &&
                b.top < innerHeight &&
                t.getAttribute("data-mounted") !== "1"
              );
            },
          ).length,
      ),
    )
    .toBe(0);
});

test("Back to the wall mounts the loaded tiles over frames, not in the first one", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __perFrame: number[];
      __watch: boolean;
      __n: number;
    };
    w.__perFrame = [];
    w.__n = 0;
    document.addEventListener("DOMContentLoaded", () => {
      new MutationObserver((records) => {
        if (!w.__watch) return;
        const mounted = new Set<Element>();
        for (const r of records) {
          const tile = r.target as HTMLElement;
          if (r.type === "attributes") {
            if (tile.getAttribute("data-mounted") === "1") mounted.add(tile);
            continue;
          }
          if (tile.closest("[data-tile]")) continue;
          // Tiles that arrive mounted: the wall rendered them in the same task.
          const arrived = '[data-tile][data-mounted="1"]';
          for (const node of r.addedNodes)
            if (node instanceof Element) {
              if (node.matches(arrived)) mounted.add(node);
              for (const el of node.querySelectorAll(arrived)) mounted.add(el);
            }
        }
        // One record batch is one task: what mounted before the next frame paints.
        if (mounted.size) w.__perFrame.push(mounted.size);
      }).observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["data-mounted"],
      });
    });
  });
  await page.goto("/#/all");
  await page.waitForSelector("[data-tile]");
  // Walk the wall so every code chunk is loaded (a tile whose entry is loaded used to mount at once).
  for (let y = 0; y < (await pageHeight(page)); y += 700) {
    await page.mouse.wheel(0, 700);
    await drawn(page);
    await page.waitForTimeout(80);
  }
  await page.waitForTimeout(1500);
  await page.evaluate(() =>
    scrollTo(0, 0.6 * document.documentElement.scrollHeight),
  );
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const w = window as unknown as { __watch: boolean };
    location.hash = "#/c/button";
    w.__watch = false;
  });
  await page.waitForSelector("[data-stage-canvas]");
  await page.evaluate(() => {
    const w = window as unknown as { __watch: boolean; __perFrame: number[] };
    w.__perFrame.length = 0;
    w.__watch = true;
  });
  await page.goBack();
  await page.waitForSelector("[data-tile]");
  // Counted in the page, frame by frame: a count from here would come some
  // frames later, when every tile near the viewport is mounted.
  await page.waitForTimeout(2500);
  const perBatch = await page.evaluate(
    () => (window as unknown as { __perFrame: number[] }).__perFrame,
  );
  expect(perBatch.length).toBeGreaterThan(0);
  expect(Math.max(...perBatch)).toBeLessThanOrEqual(MOUNTS_PER_FRAME);
  expect(
    await page.locator('[data-tile][data-mounted="1"]').count(),
  ).toBeGreaterThan(0);
});
