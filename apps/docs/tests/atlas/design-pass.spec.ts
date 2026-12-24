/**
 * The design pass (atlas-design.md D-*), held where a rendered check is
 * the honest proof. Runs on the internal build like the rest of this lane;
 * the public build's own checks are the last block, which runs only when
 * ATLAS_PUBLIC=1 points the suite at a KIT_PUBLIC=1 build
 * (`pnpm kit:showcase:public`, then
 * ATLAS_STATIC_DIR=storybook-static/showcase-public). CI runs it in the atlas
 * job (shard 2) right after the static check scripts/check-atlas-public.mjs.
 */
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { go, trackRequests } from "./_helpers/route";
import { scrollStep } from "./_helpers/scroll";
import { privateConfig } from "../../scripts/private-names.mjs";

const PUBLIC = process.env["ATLAS_PUBLIC"] === "1";

test.describe("design pass", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#/");
  });

  test("the index carries no status or layer glyph per row", async ({
    page,
  }) => {
    const nav = page.locator("nav[data-chrome]").first();
    await expect(nav.locator("[data-mark-icon]")).toHaveCount(
      await nav.locator('[data-mark-icon="none"]').count(),
    );
    await expect(nav.locator("[data-layer]")).toHaveCount(0);
    await expect(nav.locator("[data-legend]")).toHaveCount(0);
  });

  test("a component page stands on the neutral ground and has an On this page bar", async ({
    page,
  }) => {
    const inflight = trackRequests(page);
    expect(await go(page, "#/c/button", "day", inflight)).toBe(true);
    const ground = await page
      .locator("[data-stage-canvas] [data-specimen]")
      .first()
      .evaluate((el) => el.className);
    expect(ground).toContain("sc-ground-neutral");
    // The matrix, the demos and the rules stand on it too: severity buttons
    // are judged on a neutral ground, never on the pink-lilac wash.
    for (const sel of [
      "[data-matrix]",
      "[data-specimen^=demo-]",
      "[data-specimen^=rule-]",
    ]) {
      const els = page.locator(sel);
      if (sel === "[data-matrix]") await expect(els.first()).toBeVisible();
      for (const cls of await els.evaluateAll((l) =>
        l.map((el) => el.className),
      )) {
        expect(cls, sel).toContain("sc-ground-neutral");
        expect(cls, sel).not.toContain("sc-ground-wash");
      }
    }
    const bar = page.locator("[data-on-this-page]");
    await expect(bar).toBeVisible();
    // Every link in the bar names a heading on the page.
    // A link is the page's own route plus `s=<section>`, so it works opened
    // anywhere (a new tab, a copied link), not only as an in-page anchor.
    const hrefs = await bar
      .locator("a")
      .evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
    expect(hrefs.length).toBeGreaterThan(3);
    for (const href of hrefs) {
      expect(href).toMatch(/^#\/c\/button\?.*\bs=[a-z0-9]+/);
      const s = /[?&]s=([a-z0-9]+)/.exec(href)![1];
      await expect(page.locator(`[id="sec-${s}"]`)).toHaveCount(1);
    }
    // The status is a text badge beside the h1, and the import is a chip.
    await expect(
      page.locator("[data-section=header] [data-status-badge]"),
    ).toHaveText(/^(Stable|Beta|Deprecated)$/);
    await expect(page.locator("[data-fact-import]")).toContainText(
      "@aurora/svelte/button",
    );
  });

  test("the wall is grouped by family and the breadcrumb lands on its family", async ({
    page,
  }) => {
    const inflight = trackRequests(page);
    expect(await go(page, "#/c/button", "day", inflight)).toBe(true);
    const crumb = page.locator("[data-crumb-family]");
    await expect(crumb).toHaveAttribute("href", "#/all?family=actions");
    await crumb.click();
    const head = page.locator(
      '[data-wall-family="actions"] [data-family-head]',
    );
    await expect(head).toBeVisible();
    await expect(page.locator("[data-family-head]")).not.toHaveCount(0);
    // The head sticks under the bar while its family scrolls by.
    expect(await head.evaluate((el) => getComputedStyle(el).position)).toBe(
      "sticky",
    );
    await expect
      .poll(
        async () =>
          (await page.locator("#family-actions").boundingBox())?.y ?? 9999,
      )
      .toBeLessThan(200);
  });

  test("a component page's sections run in the template's order (internal build)", async ({
    page,
  }) => {
    const inflight = trackRequests(page);
    expect(await go(page, "#/c/button", "day", inflight)).toBe(true);
    const order = await page
      .locator("[data-component-page] [data-section]")
      .evaluateAll((els) => els.map((e) => e.getAttribute("data-section")));
    expect(order[0]).toBe("header");
    for (const [before, after] of [
      ["usage", "a11y"],
      ["a11y", "props"],
      ["props", "provenance"],
    ] as const) {
      expect(order, `${before} before ${after}`).toContain(before);
      expect(order.indexOf(before)).toBeLessThan(order.indexOf(after));
    }
    expect(order).not.toContain("api");
  });

  test("no wall tile stands a small specimen in a tall stage", async ({
    page,
  }) => {
    // Round 1 of the review: closing a family's gaps stretched row-actions-menu
    // to a 1,039 px stage for 56 px of content (5 %). A stage over 200 px may
    // hold its specimen at no less than 1/3.5 of its height; the tall shapes
    // the entries ask for sit at 1/3 or better, the stretched tiles at 1/5 to
    // 1/18.
    await page.goto("/#/all");
    await page.waitForSelector("[data-tile]");
    const height = () =>
      page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < (await height()); y += 500) {
      await scrollStep(page, y);
      await page.waitForTimeout(120);
    }
    await page.waitForTimeout(1500);
    const tiles = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("main [data-tile]")].map(
        (t) => {
          const area = t.firstElementChild!.getBoundingClientRect();
          const sp = t.querySelector("[data-specimen]");
          let top = Infinity;
          let bottom = -Infinity;
          if (sp)
            for (const el of sp.querySelectorAll("*")) {
              const r = el.getBoundingClientRect();
              if (r.width < 2 || r.height < 2) continue;
              top = Math.min(top, r.top);
              bottom = Math.max(bottom, r.bottom);
            }
          const content =
            bottom > top
              ? Math.min(bottom, area.bottom) - Math.max(top, area.top)
              : 0;
          return {
            id: t.dataset["tile"]!,
            stage: Math.round(area.height),
            content: Math.round(content),
          };
        },
      ),
    );
    expect(tiles.length).toBeGreaterThan(60);
    const sparse = tiles.filter(
      (t) => t.stage > 200 && t.content > 0 && t.stage > 3.5 * t.content,
    );
    expect(sparse).toEqual([]);
  });

  test("a late family lands under the bar at phone and tablet widths, from the crumb, a chip and the address", async ({
    page,
  }) => {
    // The family head is held in place while the tiles above it settle
    // (anchor.ts): the old two timed scrolls landed 2,500 to 6,300 px off.
    const headTop = () =>
      page.evaluate(
        () =>
          document.getElementById("family-frames")?.getBoundingClientRect()
            .top ?? 99999,
      );
    // The scroll offset is counted once (the root's scroll-padding): the
    // family's head settles within a rem of the bar's bottom edge, and no
    // other family's head shows between the two.
    const seated = () =>
      page.evaluate(() => {
        const bar = document
          .querySelector("[data-chrome-bar], header")
          ?.getBoundingClientRect().bottom;
        const mine = document
          .getElementById("family-frames")
          ?.closest("[data-family-head]")
          ?.getBoundingClientRect().top;
        if (bar === undefined || mine === undefined) return null;
        const others = [
          ...document.querySelectorAll<HTMLElement>("[data-family-head]"),
        ].filter((h) => {
          const r = h.getBoundingClientRect();
          return (
            !h.contains(document.getElementById("family-frames")) &&
            r.top < mine &&
            r.bottom > bar + 1
          );
        }).length;
        return { gap: Math.round(mine - bar), others };
      });
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      // From the address.
      await page.goto("/#/all?family=frames");
      await expect.poll(headTop, { timeout: 15_000 }).toBeLessThan(200);
      // From a chip: and focus follows only once the head is in view.
      await page.goto("/#/all");
      await page
        .locator('[data-family-nav] a[href="#/all?family=frames"]')
        .click();
      await expect.poll(headTop, { timeout: 15_000 }).toBeLessThan(200);
      await expect
        .poll(async () => (await seated())?.gap ?? 999, { timeout: 15_000 })
        .toBeLessThanOrEqual(18);
      expect((await seated())?.gap).toBeGreaterThanOrEqual(0);
      expect((await seated())?.others).toBe(0);
      await expect
        .poll(() => page.evaluate(() => document.activeElement?.id), {
          timeout: 15_000,
        })
        .toBe("family-frames");
      // From a component page's breadcrumb (StickyActionBar is in Frames).
      await page.goto("/#/c/sticky-action-bar");
      await page.locator("[data-crumb-family]").click();
      await expect.poll(headTop, { timeout: 15_000 }).toBeLessThan(200);
    }
  });

  test("On this page marks what is in view, lands under the bars, and its links open the section", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const inflight = trackRequests(page);
    expect(await go(page, "#/c/button", "day", inflight)).toBe(true);
    const bar = page.locator("[data-on-this-page]");
    const links = bar.locator("a");
    // At the top the first section is current, and again after a round trip.
    await expect(links.first()).toHaveAttribute("aria-current", "location");
    await page.evaluate(() => window.scrollTo(0, 4000));
    await expect(links.first()).not.toHaveAttribute("aria-current", "location");
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(links.first()).toHaveAttribute("aria-current", "location");
    // A jump lands with the heading below the sticky bar, not under it.
    await links.filter({ hasText: /Variants/ }).click();
    const gap = () =>
      page.evaluate(() => {
        const h = document
          .getElementById("sec-matrix")!
          .getBoundingClientRect().top;
        const b = document
          .querySelector("[data-on-this-page]")!
          .getBoundingClientRect().bottom;
        return h - b;
      });
    await expect.poll(gap, { timeout: 10_000 }).toBeGreaterThanOrEqual(0);
    await expect.poll(gap).toBeLessThan(150);
    // The link is a route: opened on its own it lands on the section.
    const fresh = await page.context().newPage();
    await fresh.setViewportSize({ width: 1440, height: 900 });
    await fresh.emulateMedia({ reducedMotion: "reduce" });
    const href = await links
      .filter({ hasText: /Variants/ })
      .getAttribute("href");
    await fresh.goto(`${page.url().split("#")[0]}${href}`);
    await expect(fresh.locator("main h1")).toBeVisible();
    await expect
      .poll(
        () =>
          fresh.evaluate(
            () =>
              document.getElementById("sec-matrix")?.getBoundingClientRect()
                .top ?? 9999,
          ),
        { timeout: 15_000 },
      )
      .toBeLessThan(300);
    await fresh.close();
  });

  test("the tools keep their labels beside a frame at 1440, and sit behind one Tools button on a phone", async ({
    page,
  }) => {
    const inflight = trackRequests(page);
    expect(await go(page, "#/c/dialog?vp=390", "day", inflight)).toBe(true);
    const tools = page.locator('[role="group"][aria-label="Tools"] button');
    await expect(tools.first()).toBeVisible();
    for (const b of await tools.all()) {
      await expect(b).toBeVisible();
      expect(((await b.innerText()) ?? "").trim().length).toBeGreaterThan(2);
    }
    // The frame's size is on a line of its own, under the buttons.
    const readout = page.locator("[data-frame-readout]");
    await expect(readout).toBeVisible();
    const r = (await readout.boundingBox())!;
    const t = (await tools.first().boundingBox())!;
    expect(r.y).toBeGreaterThanOrEqual(t.y + t.height - 1);
    // A phone: one labelled Tools button; its tools are labelled once open.
    await page.setViewportSize({ width: 390, height: 844 });
    await go(page, "#/c/button", "day", inflight);
    const toggle = page.locator("[data-tools-toggle]");
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveText(/Tools/);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(tools.first()).toBeHidden();
    await toggle.click();
    await expect(tools.first()).toBeVisible();
    await expect(tools.filter({ hasText: "Inspect" })).toBeVisible();
  });

  test("the Icons chapter draws the icons the kit uses", async ({ page }) => {
    const inflight = trackRequests(page);
    expect(await go(page, "#/f/icons", "day", inflight)).toBe(true);
    const icons = page.locator("[data-icon-grid] [data-icon]");
    expect(await icons.count()).toBeGreaterThan(50);
    await expect(icons.first().locator("svg")).toBeVisible();
  });

  test("the palette opens on suggestions, never blank", async ({ page }) => {
    await page.locator("header button", { hasText: "Search" }).first().click();
    await expect(page.locator("[data-palette-group]").first()).toBeVisible();
    expect(
      await page.locator('#sc-palette-list [role="option"]').count(),
    ).toBeGreaterThan(2);
  });

  test("the quick start's install line names the published packages under the import aliases", async ({
    page,
  }) => {
    const inflight = trackRequests(page);
    expect(await go(page, "#/adopt", "day", inflight)).toBe(true);
    await expect(page.locator("[data-step]")).toHaveCount(4);
    // The name in step 1 is the one in the package's own manifest.
    const manifest = (dir: string) =>
      JSON.parse(
        readFileSync(
          new URL(`../../../../packages/${dir}/package.json`, import.meta.url),
          "utf8",
        ),
      ).name as string;
    await expect(page.locator('[data-step="1"]')).toContainText(
      `@aurora/svelte@npm:${manifest("svelte")}`,
    );
    await expect(page.locator('[data-step="1"]')).toContainText(
      `@aurora/tokens@npm:${manifest("tokens")}`,
    );
    await expect(
      page.locator("[data-specimen=adopt-first] button"),
    ).toBeVisible();
  });
});

test.describe("public build", () => {
  test.skip(!PUBLIC, "runs on the public build only (ATLAS_PUBLIC=1)");
  const ROUTES = [
    "#/",
    "#/all",
    "#/c/button",
    "#/c/dialog",
    "#/status",
    "#/adopt",
    "#/f/colour",
    "#/f/icons",
    "#/f/type",
    "#/f/shape",
    "#/f/motion",
    "#/f/density",
    "#/c/badge",
    "#/c/sticky-action-bar",
    "#/c/selection-bar",
    "#/c/stat-card-strip",
    // A chapter that is not built is not served in public.
    "#/f/states",
  ];
  // Maintainer words and "unfinished" markers.
  const BANNED = [
    "Unreviewed",
    "Not on show yet",
    "Not on this page",
    "Provenance",
    "Known gaps",
    "Props reference",
    " callers",
    // the maintainers' names: stand-ins, plus the repository's private list
    ...privateConfig().names,
    "Studio",
    "Proposed",
    "$lib/",
    "src/lib/",
    "tests/unit/",
    "showcase.svelte",
  ];
  // Phrases of a build log or a roadmap, whatever their case.
  const PHRASES = [
    "when the axis ships",
    "read at build time",
    "re-checked against main",
    "not in the kit yet",
    "dated gap",
    "known gap",
  ];
  for (const route of ROUTES)
    test(`${route} shows no maintainer content`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/#/");
      const inflight = trackRequests(page);
      expect(await go(page, route, "day", inflight)).toBe(true);
      const text = await page.locator("main").innerText();
      const found = BANNED.filter((w) => text.includes(w));
      for (const p of PHRASES)
        if (text.toLowerCase().includes(p)) found.push(p);
      // A line reference into the token file (aurora.css:42) is the maintainer's.
      if (/aurora\.css:\d/.test(text)) found.push("aurora.css:<line>");
      expect(found).toEqual([]);
      if (route === "#/c/button") {
        // A public component page ends on "API & usage" (a link to the
        // Handbook): the template order, rendered, with no maintainer chapter.
        const order = await page
          .locator("[data-component-page] [data-section]")
          .evaluateAll((els) => els.map((e) => e.getAttribute("data-section")));
        expect(order[0]).toBe("header");
        expect(order.at(-1)).toBe("api");
        expect(order).toEqual(
          expect.not.arrayContaining(["props", "provenance"]),
        );
      }
      // The maintainer chapters do not exist in the DOM at all.
      await expect(
        page.locator(
          "[data-section=provenance], [data-section=history], [data-section=props], [data-section=gaps]",
        ),
      ).toHaveCount(0);
    });
});
