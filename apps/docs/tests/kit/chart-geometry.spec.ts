/**
 * Chart geometry in the built Handbuch.
 *
 * Raised text size (WCAG 1.4.4): at 150 % and 200 % no two text lines of a
 * StatCard specimen overlap. The text size is raised after the story has
 * mounted, so this also proves the card follows a live change. The probe
 * reads every visible text line's box, clipped by its scrolling ancestors;
 * overlaps it found in charts were missed by a right-edge sweep.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

async function open(page: Page, story: string, width: number, scale = 100) {
  await page.setViewportSize({ width, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(storyUrl(story, "Light"), {
    waitUntil: "load",
  });
  await page.locator("#storybook-root").waitFor();
  if (scale !== 100)
    await page.addStyleTag({ content: `html{font-size:${scale}% !important}` });
  await page.waitForTimeout(400);
}

/** Pairs of visible text lines that overlap (> 2px across, > 35 % of a line high). */
function overlaps(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const root = document.querySelector("#storybook-root")!;
    const boxes: {
      l: number;
      r: number;
      t: number;
      b: number;
      s: string;
      n: Node;
    }[] = [];
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n: Node | null;
    while ((n = tw.nextNode())) {
      const txt = (n.textContent ?? "").trim();
      const el = n.parentElement;
      if (
        !txt ||
        !el ||
        el.closest(".sr-only,[hidden],details:not([open]) > :not(summary)")
      )
        continue;
      let clip = { l: -1e9, r: 1e9, t: -1e9, b: 1e9 };
      let hidden = false;
      for (
        let a: HTMLElement | null = el;
        a && a !== root;
        a = a.parentElement
      ) {
        const cs = getComputedStyle(a);
        if (
          cs.display === "none" ||
          cs.visibility === "hidden" ||
          cs.opacity === "0"
        )
          hidden = true;
        if (cs.overflowX !== "visible" || cs.overflowY !== "visible") {
          const ar = a.getBoundingClientRect();
          clip = {
            l: Math.max(clip.l, ar.left),
            r: Math.min(clip.r, ar.right),
            t: Math.max(clip.t, ar.top),
            b: Math.min(clip.b, ar.bottom),
          };
        }
      }
      if (hidden) continue;
      const rg = document.createRange();
      rg.selectNodeContents(n);
      for (const q of rg.getClientRects()) {
        const box = {
          l: Math.max(q.left, clip.l),
          r: Math.min(q.right, clip.r),
          t: Math.max(q.top, clip.t),
          b: Math.min(q.bottom, clip.b),
        };
        if (box.r - box.l < 2 || box.b - box.t < 2) continue;
        boxes.push({ ...box, s: txt.slice(0, 24), n });
      }
    }
    const hits: string[] = [];
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!;
        const c = boxes[j]!;
        if (a.n === c.n) continue;
        const ox = Math.min(a.r, c.r) - Math.max(a.l, c.l);
        const oy = Math.min(a.b, c.b) - Math.max(a.t, c.t);
        if (ox > 2 && oy > Math.min(a.b - a.t, c.b - c.t) * 0.35)
          hits.push(`"${a.s}" × "${c.s}"`);
      }
    return hits;
  });
}

for (const story of ["components-data-display-statcard--all-variants"]) {
  for (const scale of [150, 200]) {
    for (const width of [390, 768]) {
      test(`${story} at ${scale} % text, ${width}: no two text lines overlap`, async ({
        page,
      }) => {
        await open(page, story, width, scale);
        expect(await overlaps(page)).toEqual([]);
      });
    }
  }
}
