/**
 * Every link and every source citation on the built Kit-Handbuch, checked.
 *
 * The site's whole claim is that its rules are READ FROM THE SOURCE rather than
 * typed out beside it. That claim is worth exactly as much as the
 * citations are accurate, and a citation rots silently: the page keeps saying
 * `button.svelte:58` long after the line moved.
 *
 * WHAT THIS SPEC CAN AND CANNOT SAY ABOUT CITATIONS. It sees the rendered page,
 * so it checks only citations written from the repo root (`src/…:58`), and only
 * that the file exists and the line is in bounds. A bare `button.svelte:58` it
 * does not match, and a citation that moved INSIDE its file stays in bounds and
 * passes. Rot is caught elsewhere: tests/unit/kit-citations.test.ts reads every
 * citation in the page sources, bare names included, and compares the cited
 * lines with what they held when the citation was pinned
 * (apps/docs/tests/kit/citations.lock.json, apps/docs/scripts/kit-citations.ts).
 *
 * Five kinds of target, four of them blocking:
 *
 *   in-page anchor    `#zustaende`   → an element with that id must exist on
 *                                      the page that links to it. Storybook
 *                                      slugifies headings, so the id can be
 *                                      non-ASCII (`#zustände`, measured).
 *   storybook target  `?path=/docs/…`→ the story or docs id must exist in
 *                     `iframe.html?id=…`  index.json.
 *   published file    `/llms.txt`, `./c/button.md` → the build must contain
 *                                      it (a page's Markdown twin sits next
 *                                      to the docs iframe).
 *   repo citation     `src/…/button.svelte:58` in prose or code → the file
 *                                      must exist, and if a line is named the
 *                                      file must be at least that long.
 *   external          `https://…`    → HEAD-checked with a short timeout and
 *                                      REPORTED, never failed. A flaky third
 *                                      party must not be able to redden this
 *                                      repo's merge gate.
 *
 * WHAT IT DOES NOT CRAWL, decided rather than overlooked: the `!dev` block
 * stories. Those are in `index.json` and reachable at `iframe.html?id=…` (the
 * axe spec scans them, and should — they are rendered surface), but they carry
 * no authored prose. Their file paths come out of `kit-*.json`, so a wrong path
 * there is a generator bug that `kit-gen.ts` must answer for, not a citation
 * somebody typed. Crawling them would check the generator's output against the
 * generator's own input.
 *
 * Repo citations are found in the rendered TEXT, not only in `<a href>`,
 * because that is how they are written: `docs/design/kit/README.md:42`
 * inside a `<code>`, not as a link. The pattern is anchored to the repo's real
 * top-level directories plus a short list of top-level files, so ordinary prose
 * and Tailwind class names cannot masquerade as paths.
 */

import { expect, test } from "@playwright/test";
import { checkDocLinks, DOCS, openDocs } from "./_helpers/docs-links";
import { KIT_MECHANICS } from "./_helpers/mechanics";
import { record } from "./_helpers/ab-ledger";

const STATIC_DIR = process.env["KIT_STATIC_DIR"] ?? "storybook-static";

test.describe("Kit-Handbuch — links and source citations", () => {
  // Each test opens a whole docs page; docs-axe.spec.ts gives the same pages
  // 90 s. The smart-field pages keep the main thread busy for seconds while
  // their fields measure themselves (app#633, item 3): EmailField's took 7 s
  // locally and 33.5 s on a loaded runner, past the default 30 (Nightly
  // 41412136427). Bring both back down with app#633.
  test.describe.configure({ timeout: 90_000 });
  test("the built index contains docs pages at all", () => {
    // Same reason as in axe-stories.spec.ts: a generated suite cannot report
    // that it generated nothing.
    expect(
      DOCS.length,
      `${STATIC_DIR}/index.json declares no docs pages — did \`pnpm kit:build\` run?`,
    ).toBeGreaterThan(0);
  });

  // Under KIT_MECHANICS docs-pages.spec.ts runs this check on the page load
  // it shares with the desktop Light axe pass.
  if (!KIT_MECHANICS) {
    for (const doc of DOCS) {
      test(`${doc.title} · links`, async ({ page }, info) => {
        const broken = await checkDocLinks(await openDocs(page, doc.id), info);
        record({
          kind: "docs-links",
          project: test.info().project.name,
          id: doc.id,
          pass: "Light",
          rule: "",
          value: broken,
        });
        expect(
          broken,
          `broken links or citations on ${doc.title} (${doc.id}):\n  ${broken.join("\n  ")}`,
        ).toEqual([]);
      });
    }
  }
});

/**
 * Links inside Svelte blocks are FOLLOWED, not only well-formed.
 *
 * @storybook/sveltekit's MockProvider calls preventDefault() on every click
 * on an <a> in the preview; every href above was valid while every door,
 * Choose and Status board link was dead. preview.ts routes `target="_top"`
 * and `target="_blank"` links through the provider's `hrefs` parameter. This
 * clicks from the manager, as a reader does, and asserts where the window
 * went.
 */
test.describe("links in Handbuch blocks navigate", () => {
  const cases: { from: string; link: string; to: string }[] = [
    {
      from: "start-welcome--docs",
      link: "a:has-text('Read the pattern') >> nth=0",
      to: "patterns-list-page--docs",
    },
    {
      from: "start-welcome--docs",
      // Start's ledger sentence links the board by its name.
      link: "a:text-is('Status board')",
      to: "workshop-status-board--docs",
    },
    {
      from: "start-choose-a-component--docs",
      link: "section li a >> nth=0",
      to: "--docs",
    },
  ];
  for (const c of cases) {
    test(`${c.from}: ${c.link}`, async ({ page }) => {
      await page.goto(`/?path=/docs/${c.from}`, { waitUntil: "load" });
      const frame = page.frameLocator("#storybook-preview-iframe");
      const link = frame.locator(c.link).first();
      await link.waitFor({ timeout: 20_000 });
      const href = await link.getAttribute("href");
      await link.click();
      await expect
        .poll(() => page.url(), { timeout: 10_000 })
        .not.toContain(`path=/docs/${c.from}`);
      expect(page.url()).toContain(c.to);
      expect(href).toMatch(/^\/\?path=\/docs\//);
    });
  }

  test("an agent file opens in exactly one new tab", async ({
    page,
    context,
  }) => {
    await page.goto("/?path=/docs/start-welcome--docs", { waitUntil: "load" });
    const frame = page.frameLocator("#storybook-preview-iframe");
    const link = frame.locator("a[href='/kit.json']").first();
    await link.waitFor({ timeout: 20_000 });
    const before = context.pages().length;
    const [tab] = await Promise.all([
      context.waitForEvent("page", { timeout: 10_000 }),
      link.click(),
    ]);
    await tab.waitForLoadState();
    expect(tab.url()).toMatch(/\/kit\.json$/);
    // Every story on the page mounts its own link listener; one click must
    // still open ONE tab (round 2 measured two here, fourteen on Button).
    await page.waitForTimeout(1000);
    expect(context.pages().length - before).toBe(1);
    for (const p of context.pages().slice(before)) await p.close();
  });

  test("a modifier click on a page with many stories opens one tab", async ({
    page,
    context,
  }) => {
    await page.goto("/?path=/docs/components-actions-button--docs", {
      waitUntil: "load",
    });
    const frame = page.frameLocator("#storybook-preview-iframe");
    // Button's page renders a dozen Svelte stories, each with a listener.
    const link = frame.locator("a[target='_top'][href^='/?path=']").first();
    await link.waitFor({ timeout: 20_000 });
    const before = context.pages().length;
    const [tab] = await Promise.all([
      context.waitForEvent("page", { timeout: 10_000 }),
      link.click({
        modifiers: [process.platform === "darwin" ? "Meta" : "Control"],
      }),
    ]);
    await tab.waitForLoadState();
    await page.waitForTimeout(1000);
    expect(context.pages().length - before).toBe(1);
    // The reader's own tab stays where it was.
    expect(page.url()).toContain("components-actions-button--docs");
    for (const p of context.pages().slice(before)) await p.close();
  });
});

// Fence sentinel for tests/unit/kit-app-css-leak.test.ts (the apps/docs/tests/kit fence
// in src/app.css). This file is its only writer and the app's CSS must never
// contain it: rotate-[19deg]
