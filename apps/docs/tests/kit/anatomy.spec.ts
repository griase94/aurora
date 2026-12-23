/**
 * Every Anatomy shows its whole specimen, a pin for every part it lists,
 * and pins that point at their part instead of hiding it.
 *
 * The Anatomy region became a sideways scroller, and the clip
 * it brought cut the focus ring, the duo button's glow and the pins (all
 * five on the SelectionBar at 390, which sat on the viewport instead of the
 * region). The overflow sweep only read `scrollWidth`, so it saw nothing.
 * Round 3: pins centred on small parts hid them (Select's chevron, the
 * OptionGrid radio dot), a portalled Dialog was listed as "not rendered"
 * while it was open on screen, and the SelectionBar cut its commit button
 * on its docs page at 1440, where the column is narrower than in the story
 * view this spec used to visit alone. Per story and width it checks:
 *
 *  - the page never scrolls sideways;
 *  - no clipping box around the Anatomy (the region itself, a Canvas) cuts a
 *    pin, or the outline of the specimen's first control when it has focus;
 *  - every legend entry has a pin, or says why it has none, and the reason
 *    is true: a part listed as not rendered or not shown is not visible
 *    anywhere on the page. A selector the component no longer emits at all
 *    fails earlier, in tests/unit/kit-parameters-staleness.test.ts;
 *  - a pin covers at most a quarter of a part smaller than 32px, and no pin
 *    lies on its own part's words.
 * On every docs page that holds an Anatomy, at 1440: the same checks, and
 * no Anatomy is wider than the docs column.
 *
 * Runs in the `chromium` project, at 390, 768 and 1440, Light only: the
 * geometry does not change with the theme.
 */
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyUrl } from "./_helpers/story-url";

const STATIC_DIR = process.env["KIT_STATIC_DIR"] ?? "storybook-static";

type Entry = { id: string; type: string };
const ENTRIES = Object.values(
  (
    JSON.parse(readFileSync(join(STATIC_DIR, "index.json"), "utf8")) as {
      entries: Record<string, Entry>;
    }
  ).entries,
);
const ANATOMIES = ENTRIES.filter(
  (e) => e.type === "story" && e.id.endsWith("--anatomy"),
);
const DOCS_IDS = new Set(
  ENTRIES.filter((e) => e.type === "docs").map((e) => e.id),
);
const ANATOMY_DOCS = ANATOMIES.map((a) =>
  a.id.replace(/--anatomy$/, "--docs"),
).filter((id) => DOCS_IDS.has(id));

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  // Anatomy measures after fonts load and on resize: one ResizeObserver
  // round trip plus the effect that tracks off-screen pins.
  await page.waitForTimeout(300);
}

/**
 * What a reader would call wrong with the Anatomy blocks on this page.
 * Runs in the page (page.evaluate), so it closes over nothing.
 */
function inspect(vw: number): string[] {
  const out: string[] = [];
  if (document.documentElement.scrollWidth > vw)
    out.push(`page scrolls: ${document.documentElement.scrollWidth}`);

  const visible = (el: Element | null) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return (
      r.width > 1 &&
      r.height > 1 &&
      getComputedStyle(el).visibility !== "hidden"
    );
  };
  const find = (root: ParentNode, selector: string) => {
    try {
      return root.querySelector(selector);
    } catch {
      // An invalid selector fails the staleness test instead.
      return null;
    }
  };
  const lines = (el: Element) => {
    const rects: DOMRect[] = [];
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.textContent?.trim()) continue;
      // A visually hidden word is clipped to a 1px box: its glyphs reach
      // further but nobody sees them, and the pins pass over it too (pin-dom.ts).
      const box = n.parentElement!.getBoundingClientRect();
      if (box.width === 1 && box.height === 1) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects())
        if (r.width > 0 && r.height > 0) rects.push(r);
    }
    return rects;
  };
  const overlap = (a: DOMRect, b: DOMRect) =>
    Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
    Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

  for (const host of document.querySelectorAll<HTMLElement>(
    "[data-kit-anatomy-host]",
  )) {
    const legend = host.closest("[data-kit-anatomy]")?.nextElementSibling;
    const parts = [
      ...(legend?.querySelectorAll<HTMLElement>("[data-kit-anatomy-part]") ??
        []),
    ].map((li) => ({
      n: li.dataset["kitAnatomyPart"]!,
      selector: li.querySelector("code")?.textContent ?? "",
      reason: li
        .querySelector("[data-kit-not-shown]")
        ?.getAttribute("data-kit-not-shown"),
    }));

    // Clipping boxes that hold the whole Anatomy; the specimen's own
    // scrollers (FilterChips' row) are the component's business.
    const clips: HTMLElement[] = [];
    for (
      let p = host.parentElement;
      p && p !== document.documentElement;
      p = p.parentElement
    ) {
      const s = getComputedStyle(p);
      if (s.overflowX !== "visible" || s.overflowY !== "visible") clips.push(p);
    }
    const check = (
      r: { left: number; top: number; right: number; bottom: number },
      what: string,
    ) => {
      for (const c of clips) {
        const b = c.getBoundingClientRect();
        const left = b.left + c.clientLeft;
        const top = b.top + c.clientTop;
        const right = left + c.clientWidth;
        const bottom = top + c.clientHeight;
        // A region that scrolls sideways hides only what is above or
        // below it; left and right are reachable by scrolling.
        const sideways = c.scrollWidth > c.clientWidth;
        const cutX =
          !sideways && (r.left < left - 0.5 || r.right > right + 0.5);
        const cutY = r.top < top - 0.5 || r.bottom > bottom + 0.5;
        if (cutX || cutY)
          out.push(
            `${what} cut by ${c.tagName.toLowerCase()}.${String(c.className).slice(0, 40)}`,
          );
      }
    };

    const pins = [...host.querySelectorAll<HTMLElement>("[data-kit-pin]")];
    for (const pin of pins) {
      const n = pin.dataset["kitPin"]!;
      const tag = pin.getBoundingClientRect();
      check(tag, `pin ${n}`);
      const selector = parts.find((p) => p.n === n)?.selector ?? "";
      const part = selector ? find(host, selector) : null;
      if (!part) continue;
      const box = part.getBoundingClientRect();
      if (
        (box.width < 32 || box.height < 32) &&
        overlap(tag, box) / Math.max(1, box.width * box.height) > 0.25
      )
        out.push(
          `pin ${n} covers its ${Math.round(box.width)}x${Math.round(box.height)} part`,
        );
      // 1px of slack each way: a tag that touches a line box is not on it;
      // and a text run's box reaches 2px past its glyphs (ascent, descent).
      const inner = new DOMRect(
        tag.left + 1,
        tag.top + 1,
        tag.width - 2,
        tag.height - 2,
      );
      const glyphs = (l: DOMRect) =>
        new DOMRect(l.left, l.top + 2, l.width, Math.max(0, l.height - 4));
      if (lines(part).some((l) => overlap(inner, glyphs(l)) > 0))
        out.push(`pin ${n} lies on its part's text`);
    }

    const control = host.querySelector<HTMLElement>(
      "button:not([disabled]), a[href], input:not([type=hidden]):not(.sr-only), select, textarea",
    );
    if (control && control.getBoundingClientRect().width > 1) {
      control.focus({ focusVisible: true } as FocusOptions);
      const s = getComputedStyle(control);
      const reach =
        s.outlineStyle === "none"
          ? 0
          : (parseFloat(s.outlineWidth) || 0) +
            (parseFloat(s.outlineOffset) || 0);
      const r = control.getBoundingClientRect();
      check(
        {
          left: r.left - reach,
          top: r.top - reach,
          right: r.right + reach,
          bottom: r.bottom + reach,
        },
        "focus ring",
      );
      control.blur();
    }

    const shown = new Set(pins.map((p) => p.dataset["kitPin"]));
    for (const part of parts) {
      if (shown.has(part.n)) continue;
      if (!part.reason) {
        out.push(`legend ${part.n} has no pin`);
        continue;
      }
      // "portal": rendered, outside the specimen. "width" and "state":
      // visible nowhere, neither in the specimen nor portalled to the body.
      const here = find(host, part.selector);
      const page = find(document, part.selector);
      const portalled =
        !!page &&
        !host.contains(page) &&
        !page.closest("#storybook-root, #storybook-docs") &&
        visible(page);
      if (part.reason === "portal" && !portalled)
        out.push(`legend ${part.n} says "portal" but nothing renders outside`);
      if (part.reason !== "portal" && (visible(here) || portalled))
        out.push(`legend ${part.n} says "${part.reason}" but it is visible`);
    }
  }
  return out;
}

test.describe("Anatomy specimens", () => {
  test("the index has anatomy stories and their docs pages", () => {
    expect(ANATOMIES.length).toBeGreaterThan(40);
    expect(ANATOMY_DOCS.length).toBeGreaterThan(40);
  });

  for (const width of [390, 768, 1440]) {
    for (const story of ANATOMIES) {
      test(`${story.id} at ${width}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(storyUrl(story.id, "Light"), { waitUntil: "load" });
        await page.waitForFunction(
          () =>
            document.querySelector("[data-kit-anatomy-host]") !== null ||
            (document.querySelector("#storybook-root")?.childElementCount ??
              0) > 0,
          undefined,
          { timeout: 15_000 },
        );
        // A few anatomies are plates (PartTree), not the live Anatomy block.
        if ((await page.locator("[data-kit-anatomy-host]").count()) === 0) {
          test.skip(true, "not an Anatomy block");
        }
        await settle(page);
        expect(await page.evaluate(inspect, width)).toEqual([]);
      });
    }
  }

  // The docs column is narrower than the story view: at 1440 it is about
  // 940px, where SelectionBar's 61rem floor cut "Als bezahlt markieren".
  for (const id of ANATOMY_DOCS) {
    test(`${id} at 1440`, async ({ page }) => {
      test.setTimeout(60_000);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(
        `/iframe.html?viewMode=docs&id=${encodeURIComponent(id)}&globals=theme:Light`,
        { waitUntil: "load" },
      );
      // 40 s, as in docs-axe: a smart-field page's first paint can pass 15 s
      // on a loaded CI runner.
      await page.waitForSelector("#storybook-docs .sbdocs-content", {
        timeout: 40_000,
      });
      if ((await page.locator("[data-kit-anatomy-host]").count()) === 0) {
        test.skip(true, "no Anatomy block on this page");
      }
      await settle(page);
      const wide = await page.evaluate(() =>
        [...document.querySelectorAll("[data-kit-anatomy-scrolls]")].map(
          (p) => p.closest(".docs-story")?.id ?? "an Anatomy",
        ),
      );
      expect(wide, "an Anatomy wider than the 1440 docs column").toEqual([]);
      expect(await page.evaluate(inspect, 1440)).toEqual([]);
    });
  }
});
