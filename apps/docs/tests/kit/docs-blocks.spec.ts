/**
 * The doc blocks of a component page (apps/docs/.storybook/blocks) and the
 * page chrome they rely on, read in the built Handbuch.
 *
 *  - The table of contents stands at a laptop preview (1140) on a
 *    Foundations page and on a component page, each opened cold: the rule
 *    lives in preview.css, which every docs page loads, not in a stylesheet
 *    that arrives with the first page that uses a block.
 *  - The API chapter lists Aurora's own props with no category row,
 *    folds the rest, and keeps the deprecated names in a closed fold; the
 *    Playground's knobs list Aurora's own props first.
 *  - The Controls table is hidden by column position (blocks.css hides the
 *    description and the default). This pins the order it assumes: if
 *    Storybook reorders or adds a column, this fails instead of the page
 *    quietly showing the wrong columns.
 *  - On a phone: an inline Stage fits its column at 390, and
 *    so does the API table (page and cell content).
 *  - The Stage toolbar keeps one row at 390 and folds Width, Inspect
 *    and Open isolated behind "More"; a laptop Stage puts Inspect on a second
 *    row; a wide one holds everything in one.
 *  - The page header is a 32px/700 title, one purpose line and a meta
 *    row that opens with the status badge.
 *
 * Runs in the `chromium` project (the Stage check sets its own width).
 */
import { expect, test } from "@playwright/test";
import { openDocsPage } from "./_helpers/docs-checks";
import { DOCS } from "./_helpers/docs-links";

const BUTTON = "components-actions-button--docs";
const has = (id: string) => DOCS.some((d) => d.id === id);

test.describe("Handbuch doc blocks", () => {
  test.describe.configure({ timeout: 90_000 });

  for (const id of ["foundations-color--docs", BUTTON, "start-welcome--docs"]) {
    test(`${id}: the table of contents shows at a 1140 preview on a cold load`, async ({
      page,
    }) => {
      test.skip(!has(id), `${id} is not in this build`);
      await page.setViewportSize({ width: 1140, height: 900 });
      await openDocsPage(page, id, "Light");
      const toc = page.locator(".sbdocs-toc--custom");
      await expect(toc).toBeVisible();
      expect(await toc.locator("li").count()).toBeGreaterThan(2);
    });
  }

  for (const id of [
    "foundations-data-visualization--docs",
    "workshop-changelog--docs",
  ]) {
    test(`${id}: a page without two headings has no empty rail at 1140`, async ({
      page,
    }) => {
      test.skip(!has(id), `${id} is not in this build`);
      await page.setViewportSize({ width: 1140, height: 900 });
      await openDocsPage(page, id, "Light");
      const rails = await page
        .locator(".sbdocs-toc--custom")
        .evaluateAll((els) =>
          els.map((el) => ({
            shown: getComputedStyle(el).display !== "none",
            items: el.querySelectorAll("li").length,
          })),
        );
      for (const rail of rails)
        expect(rail.shown && rail.items < 2).toBe(false);
    });
  }

  test("a phone's page has no table of contents rail", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openDocsPage(page, BUTTON, "Light");
    await expect(page.locator(".sbdocs-toc--custom")).toBeHidden();
  });

  test("the API chapter: own props without a category row, the rest folded, old names closed", async ({
    page,
  }) => {
    await openDocsPage(page, BUTTON, "Light");
    const props = page.locator('[data-kit-block="props"]');
    await expect(props).toBeVisible();
    // Own rows only in the first table, and no collapsible category row.
    const firstTable = props.locator("table.docblock-argstable").first();
    await expect(firstTable.locator("tbody tr").first()).toBeVisible();
    expect(await firstTable.locator("tbody tr[title]").count()).toBe(0);
    expect(await firstTable.getByText("variant", { exact: true }).count()).toBe(
      1,
    );
    // The inherited args and the old names are closed folds.
    const inherited = props.locator("details.kit-props-inherited");
    await expect(inherited).toHaveJSProperty("open", false);
    await expect(inherited.locator("summary")).toContainText("other arg");
    const aliases = props.locator("details.kit-props-aliases");
    await expect(aliases).toHaveJSProperty("open", false);
    await aliases.locator("summary").click();
    await expect(aliases.locator("tbody tr").first()).toContainText("variant");
  });

  test("the Playground lists Aurora's props before the inherited ones", async ({
    page,
  }) => {
    await openDocsPage(page, BUTTON, "Light");
    const names = await page
      .locator(".kit-controls tbody tr:not(:has(td[colspan])) td:first-child")
      .allTextContents();
    const own = names.indexOf("variant");
    expect(own, `knobs: ${names.join(", ")}`).toBeGreaterThanOrEqual(0);
    expect(names.indexOf("disabled")).toBeGreaterThan(own);
    // `href` has a default in Button's destructuring: kit-gen lists it as
    // Button's own prop, so it is among the knobs.
    expect(names).toContain("href");
  });

  test("the Playground shows one reset button and labels the second table", async ({
    page,
  }) => {
    await openDocsPage(page, BUTTON, "Light");
    const resets = page.locator(
      '.kit-controls button[aria-label^="Reset controls"]',
    );
    expect(await resets.count()).toBeGreaterThan(0);
    let visible = 0;
    for (const button of await resets.all())
      if (await button.isVisible()) visible += 1;
    expect(visible).toBe(1);
    await expect(page.locator(".kit-controls-caption")).toContainText(
      "Other args",
    );
  });

  test("the API chapter leads with Aurora's props, not type and ref", async ({
    page,
  }) => {
    await openDocsPage(page, BUTTON, "Light");
    const names = await page
      .locator('[data-kit-block="props"] table.docblock-argstable')
      .first()
      .locator("tbody tr td:first-child")
      .allTextContents();
    expect(names.indexOf("variant")).toBeGreaterThanOrEqual(0);
    for (const platform of ["type", "ref"]) {
      const at = names.findIndex((n) => n.trim().startsWith(platform));
      if (at >= 0) expect(at).toBeGreaterThan(names.indexOf("variant"));
    }
  });

  test("a family's API chapter shows every part's props, not only the Root's", async ({
    page,
  }) => {
    const dialog = "components-overlays-dialog--docs";
    test.skip(!has(dialog), `${dialog} is not in this build`);
    await openDocsPage(page, dialog, "Light");
    const parts = page.locator('[data-kit-block="parts"]');
    await expect(parts).toBeVisible();
    // The Root's own table keeps `open` and `onOpenChange`: they are the Root's
    // props, not "HTML attributes the element takes" folded away (the
    // dataset's `declared` is the Root's, not Content's, whose file the page's
    // `source` names).
    const rootTable = page
      .locator(".sbdocs-content table")
      .filter({ has: page.getByRole("cell", { name: /^open\b/ }) })
      .first();
    await expect(rootTable).toBeVisible();
    await expect(rootTable).toContainText("onOpenChange");
    // `open` is `$bindable(false)`: the docgen prints "...", the page says false.
    const openRow = rootTable.locator("tbody tr", {
      has: page.getByRole("cell", { name: /^open\b/ }),
    });
    await expect(openRow.first()).toContainText("false");
    await expect(openRow.first()).not.toContainText("...");
    const content = parts.locator('[data-kit-part="Dialog.Content"]');
    // In source order: `portal` is the prop, `portalProps` its deprecated alias after it.
    await expect(content.locator("tbody tr td:first-child")).toContainText([
      "children",
      "size",
      "placement",
      "showCloseButton",
      "pending",
      "dismissible",
      "portal",
      "portalProps",
    ]);
    // Dialog.Title declares its heading `level`, so it gets a table of its own.
    await expect(
      parts
        .locator('[data-kit-part="Dialog.Title"]')
        .locator("tbody tr td:first-child"),
    ).toContainText(["level"]);
    // The parts that only pass a primitive's props through are listed once, with their type.
    await expect(
      parts
        .locator('[data-kit-part="passthrough"]')
        .getByText("Dialog.Description"),
    ).toBeVisible();
  });

  test("Storybook's Controls table keeps the column order blocks.css hides by", async ({
    page,
  }) => {
    await openDocsPage(page, BUTTON, "Light");
    const head = await page
      .locator(".kit-controls table")
      .first()
      .locator("thead th")
      .allTextContents();
    expect(head.map((h) => h.trim())).toEqual([
      "Name",
      "Description",
      "Default",
      "Control",
    ]);
  });

  for (const width of [1140, 390]) {
    test(`the API table gives Description at least 1.5x the Default column at ${width}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await openDocsPage(page, BUTTON, "Light");
      const widths = await page
        .locator('[data-kit-block="props"] table.docblock-argstable')
        .first()
        .locator("thead th")
        .evaluateAll((ths) =>
          ths.map((th) => th.getBoundingClientRect().width),
        );
      expect(widths.length, "Name | Description | Default").toBe(3);
      const [name = 0, description = 0, fallback = Infinity] = widths;
      expect(description).toBeGreaterThanOrEqual(fallback * 1.5);
      expect(description).toBeGreaterThan(name);
    });
  }

  // The API table on a phone: Storybook's flex wrapper around a
  // default value has its own minimum width, which pushed the whole page
  // sideways (410 at a 390 viewport) while the Default column was 80px.
  for (const id of [BUTTON, "components-fields-amountfield--docs"]) {
    test(`${id}: the API table fits a 390 phone, page and cells`, async ({
      page,
    }) => {
      test.skip(!has(id), `${id} is not in this build`);
      await page.setViewportSize({ width: 390, height: 900 });
      await openDocsPage(page, id, "Light");
      const table = page
        .locator('[data-kit-block="props"] table.docblock-argstable')
        .first();
      await expect(table).toBeVisible();
      const widest = await table.evaluate((t) => {
        const out: string[] = [];
        for (const cell of t.querySelectorAll("td, th")) {
          const edge = cell.getBoundingClientRect().right + 1;
          for (const inner of cell.querySelectorAll("*")) {
            const box = inner.getBoundingClientRect();
            if (box.width > 0 && box.right > edge)
              out.push(`${inner.tagName} ${box.right} > ${edge}`);
          }
        }
        return out;
      });
      expect(widest, "content wider than its cell").toEqual([]);
      const scroll = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(scroll).toBeLessThanOrEqual(390);
    });
  }

  test("at 390 a prop name and a default are never broken in the middle of a word", async ({
    page,
  }) => {
    const dialog = "components-overlays-dialog--docs";
    test.skip(!has(dialog), `${dialog} is not in this build`);
    await page.setViewportSize({ width: 390, height: 900 });
    await openDocsPage(page, dialog, "Light");
    const broken = await page
      .locator('[data-kit-block="props"] table.docblock-argstable')
      .first()
      .evaluate((t) => {
        const out: string[] = [];
        for (const code of t.querySelectorAll(
          "tbody td:first-of-type code, tbody td:first-of-type span",
        )) {
          // A name with no space is one word: it must sit on one line.
          const text = (code.textContent ?? "").trim();
          if (text && !/\s/.test(text) && code.getClientRects().length > 1)
            out.push(text);
        }
        return out;
      });
    expect(broken, "names wrapped inside the word").toEqual([]);
  });

  test("the Playground's Name column is not Storybook's 25%, at 1140", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1140, height: 900 });
    await openDocsPage(page, BUTTON, "Light");
    const [name = Infinity, control = 0] = await page
      .locator(".kit-controls table.docblock-argstable")
      .first()
      .locator("thead th:visible")
      .evaluateAll((ths) => ths.map((th) => th.getBoundingClientRect().width));
    expect(control).toBeGreaterThan(name * 1.5);
  });

  test("an inline Stage fits its column at 390", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openDocsPage(page, BUTTON, "Dark");
    const stage = page.locator("[data-kit-stage-inline]").first();
    await expect(stage).toBeVisible();
    const [inline, region] = await stage.evaluate((el) => {
      const box = el.closest<HTMLElement>("[data-kit-block=stage]");
      const scroller = el.closest<HTMLElement>('[tabindex], [role="region"]');
      return [el.getBoundingClientRect().width, (scroller ?? box)!.clientWidth];
    });
    expect(inline).toBeLessThanOrEqual(region);
  });

  test("the Stage toolbar keeps one row at 390 and folds the rest behind More", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openDocsPage(page, BUTTON, "Light");
    const stage = page.locator("[data-kit-block=stage]").first();
    const more = stage.getByRole("button", { name: "More", exact: true });
    await expect(more).toBeVisible();
    await expect(more).toHaveAttribute("aria-expanded", "false");
    const row = stage.locator("div.flex-nowrap").first();
    const closed = await row.evaluate((el) => ({
      height: el.getBoundingClientRect().height,
      overflow: el.scrollWidth - el.clientWidth,
    }));
    // One row of 44px targets plus padding, not three stacked rows.
    expect(closed.height).toBeLessThan(80);
    expect(closed.overflow).toBeLessThanOrEqual(0);
    // Width, Inspect and Open isolated are folded away until More opens them.
    await expect(
      stage.getByRole("button", { name: "Open isolated" }),
    ).toHaveCount(0);
    await more.click();
    await expect(more).toHaveAttribute("aria-expanded", "true");
    await expect(
      stage.getByRole("button", { name: /Open isolated/ }),
    ).toBeVisible();
    // Every control of the toolbar sits inside the Stage, none past its edge.
    const outside = await stage.evaluate((box) => {
      const edge = box.getBoundingClientRect();
      const toolbar = box.querySelector("div.border-b");
      return [...(toolbar?.querySelectorAll("button, a") ?? [])]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.width > 0 && (r.left < edge.left - 1 || r.right > edge.right + 1)
          );
        })
        .map((el) => el.textContent?.trim());
    });
    expect(outside).toEqual([]);
  });

  test("the page header: a 32px title, one purpose line, the status badge first", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openDocsPage(page, BUTTON, "Light");
    const header = page.locator("[data-kit-block=header]");
    const h1 = header.locator("h1");
    await expect(h1).toHaveText("Button");
    expect(
      await h1.evaluate((el) => {
        const c = getComputedStyle(el);
        return [c.fontSize, c.fontWeight];
      }),
    ).toEqual(["32px", "700"]);
    await expect(header.locator(".kit-header-purpose")).toHaveCount(1);
    const meta = header.locator(".kit-header-meta");
    await expect(
      meta.locator("li").first().locator(".kit-badge"),
    ).toBeVisible();
    // The words readers know: never the internal rungs.
    await expect(meta.locator("li").first()).toHaveText(
      /Stable|Beta|Deprecated/,
    );
  });

  test("an inline Stage contains a position:fixed specimen at 390", async ({
    page,
  }) => {
    // Its decision is a fixed foot on a phone.
    const id = "patterns-detail-page--docs";
    test.skip(!has(id), `${id} is not in this build`);
    await page.setViewportSize({ width: 390, height: 844 });
    await openDocsPage(page, id, "Light");
    await expect(page.locator("[data-kit-stage-inline]").first()).toBeVisible();
    await page
      .locator('[data-kit-stage-inline] [data-slot="sticky-action-bar"]')
      .first()
      .waitFor();
    const { fixed, strays } = await page.evaluate(() => {
      const out: string[] = [];
      let fixed = 0;
      for (const root of document.querySelectorAll<HTMLElement>(
        "[data-kit-stage-inline]",
      )) {
        const box = root.getBoundingClientRect();
        for (const el of root.querySelectorAll<HTMLElement>("*")) {
          if (getComputedStyle(el).position !== "fixed") continue;
          fixed += 1;
          const r = el.getBoundingClientRect();
          if (
            r.left < box.left - 1 ||
            r.right > box.right + 1 ||
            r.top < box.top - 1 ||
            r.bottom > box.bottom + 1
          )
            out.push(
              `${el.tagName.toLowerCase()} ${Math.round(r.top)}-${Math.round(r.bottom)} vs ${Math.round(box.top)}-${Math.round(box.bottom)}`,
            );
        }
      }
      return { fixed, strays: out };
    });
    expect(fixed, "the Stage shows no fixed specimen").toBeGreaterThan(0);
    expect(strays, "a fixed specimen escaped the Stage").toEqual([]);
  });

  test("in Dark the blocks keep their semantic colours: 'no gap' is the success green", async ({
    page,
  }) => {
    const id = "components-overlays-dialog--docs";
    test.skip(!has(id), `${id} is not in this build`);
    await openDocsPage(page, id, "Dark");
    const ok = page.locator(".kit-block .kit-ok").first();
    await expect(ok).toBeVisible();
    const [got, want] = await ok.evaluate((el) => {
      const probe = document.createElement("span");
      probe.style.color = "var(--sev-success-text)";
      el.parentElement!.append(probe);
      const want = getComputedStyle(probe).color;
      probe.remove();
      return [getComputedStyle(el).color, want];
    });
    expect(got).toBe(want);
  });

  test("in Dark plain block text is the chapter prose's ink-700, not ink-900", async ({
    page,
  }) => {
    const id = "components-actions-button--docs";
    test.skip(!has(id), `${id} is not in this build`);
    await openDocsPage(page, id, "Dark");
    // The header's meta row is quiet meta (ink-500) on purpose; the lists this
    // holds are the maintainer chapter's (rulings, guards, commits), which
    // stands closed until opened.
    await page.locator(".kit-maintainer-details > summary").click();
    const item = page
      .locator('.kit-block:not([data-kit-block="header"]) li:visible')
      .first();
    await expect(item).toBeVisible();
    const [got, want] = await item.evaluate((el) => {
      const probe = document.createElement("span");
      probe.style.color = "var(--ink-700)";
      el.parentElement!.append(probe);
      const want = getComputedStyle(probe).color;
      probe.remove();
      return [getComputedStyle(el).color, want];
    });
    expect(got).toBe(want);
  });

  test("a token name keeps its hyphens: the block's nowrap beats preview.css's code rule", async ({
    page,
  }) => {
    const id = "components-overlays-dialog--docs";
    test.skip(!has(id), `${id} is not in this build`);
    await openDocsPage(page, id, "Light");
    const names = page.locator('[data-kit-block="tokens"] code.kit-nowrap');
    test.skip((await names.count()) === 0, "this page lists no tokens");
    const whiteSpace = await names.evaluateAll((els) =>
      els.map((el) => getComputedStyle(el).whiteSpace),
    );
    expect([...new Set(whiteSpace)]).toEqual(["nowrap"]);
  });

  // Round 4 of the gate-1 review: the Stage's Light/Dark buttons changed only
  // the caption, because the click went to a raw postMessage nothing consumed.
  // Opened in the MANAGER, where the toolbar is the second reader of the
  // global, as a reader meets it.
  for (const [from, to] of [
    ["Light", "Dark"],
    ["Dark", "Light"],
  ] as const) {
    test(`the Stage's ${to} button renders the specimen ${to}, starting from ${from}`, async ({
      page,
    }) => {
      await page.goto(`/?path=/docs/${BUTTON}&globals=theme:${from}`, {
        waitUntil: "load",
      });
      const frame = page.frameLocator("#storybook-preview-iframe");
      const stage = frame.locator("[data-kit-block=stage]").first();
      await expect(stage.locator("[data-kit-stage-inline]")).toBeVisible({
        timeout: 30_000,
      });
      const button = (name: string) =>
        stage.getByRole("button", { name, exact: true });
      await expect(button(from)).toHaveAttribute("aria-pressed", "true");
      await button(to).click();
      await expect(button(to)).toHaveAttribute("aria-pressed", "true");
      // What the specimen is painted in: the theme class on the <html> that
      // holds it (inline: the docs page; framed: the frame's own document).
      const specimenDark = () =>
        stage.evaluate((box) => {
          const inline = box.querySelector("[data-kit-stage-inline]");
          const doc = inline
            ? document
            : (box.querySelector("iframe") as HTMLIFrameElement | null)
                ?.contentDocument;
          return doc ? doc.documentElement.classList.contains("dark") : null;
        });
      await expect.poll(specimenDark, { timeout: 15_000 }).toBe(to === "Dark");
      await expect(stage.locator("figcaption").first()).toContainText(to);
      // The page, and so the toolbar's global, followed.
      await expect
        .poll(() =>
          frame.locator("html").evaluate((el) => el.classList.contains("dark")),
        )
        .toBe(to === "Dark");
    });
  }
});
