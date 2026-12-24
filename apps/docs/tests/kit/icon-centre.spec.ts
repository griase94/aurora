/**
 * An icon alone in a box of its own stands in the middle of it (R-CENTRE-1).
 *
 * A glyph two pixels off its tile is the kind of fault nobody reports and
 * everybody sees. No class name tells it (a missing line height, a margin from
 * a neighbour rule, a transform), so it is measured on the rendered story.
 *
 * What counts as such a box: the nearest of the icon's three ancestors that is
 * square (within 1px), at least 4px larger than the icon and at most 96px, and
 * shows nothing but the icon. An icon in a line of text, beside a label or in a
 * table cell has no such box and is not measured.
 *
 * STORIES: every All variants story, and the stories of TILES, where a box
 * shows that no such grid draws. No list of exceptions: a box that is off by
 * design does not exist here.
 */
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyUrl } from "./_helpers/story-url";

const STATIC_DIR = process.env["KIT_STATIC_DIR"] ?? "storybook-static";
/** Half a pixel: the most an odd rest between two whole sizes can leave. */
const TOLERANCE = 0.5;

/** Stories outside the grids that draw an icon in a box of its own. */
const TILES = [
  "components-feedback-toast--faces",
  "components-actions-button--sizes",
  "components-actions-closebutton--sizes",
  "components-actions-closebutton--do-dont",
  "components-actions-selectionbar--mixed-select-all",
  "components-choice-tabs--looks-compared",
  "components-choice-tabs--zoom",
  "components-feedback-callout--densities",
  "components-fields-datefield--states",
  "components-fields-moneyfield--moments",
  "components-fields-numberfield--sizes",
  "components-fields-postcodecity--english-stills",
  "components-overlays-bottomsheet--tiles",
  "components-overlays-confirmdialog--failure",
  "components-status-identity-avatar--names",
];

type Entry = { id: string; title: string; name: string; type: string };
const STORIES = Object.values(
  (
    JSON.parse(readFileSync(join(STATIC_DIR, "index.json"), "utf8")) as {
      entries: Record<string, Entry>;
    }
  ).entries,
).filter(
  (e) =>
    e.type === "story" &&
    (/^(components|composites)-.*--all-variants$/.test(e.id) ||
      TILES.includes(e.id)),
);

type Boxed = { box: string; dx: number; dy: number };

/**
 * Every icon in a box of its own, with its distance from the box's centre.
 * Serialised into the page by page.evaluate: self-contained, no closures.
 */
const boxedIcons = (): Boxed[] => {
  const shown = (el: Element) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return (
      r.width > 1 &&
      r.height > 1 &&
      s.visibility !== "hidden" &&
      s.position !== "absolute" &&
      s.position !== "fixed"
    );
  };
  const holdsOnly = (box: Element, inner: Element) =>
    [...box.childNodes].every((n) =>
      n instanceof Element
        ? n === inner || !shown(n)
        : n.nodeType !== Node.TEXT_NODE || !n.textContent?.trim(),
    );
  const out: Boxed[] = [];
  for (const svg of document.querySelectorAll<SVGElement>("body svg")) {
    // Storybook's own error and loading screens.
    if (svg.closest(".sb-wrapper, .sb-errordisplay, .sb-nopreview")) continue;
    const icon = svg.getBoundingClientRect();
    if (icon.width < 8 || icon.height < 8) continue;
    if (getComputedStyle(svg).visibility === "hidden") continue;
    let inner: Element = svg;
    let box = svg.parentElement;
    for (let up = 0; up < 3 && box && holdsOnly(box, inner); up++) {
      const r = box.getBoundingClientRect();
      const square =
        Math.abs(r.width - r.height) <= 1 &&
        r.width >= icon.width + 4 &&
        r.width <= 96;
      if (square && getComputedStyle(box).display !== "table-cell") {
        const named = box.closest("[data-slot]")?.getAttribute("data-slot");
        out.push({
          box: `${named ?? box.tagName.toLowerCase()} (${Math.round(r.width)}px)`,
          dx: icon.left + icon.width / 2 - (r.left + r.width / 2),
          dy: icon.top + icon.height / 2 - (r.top + r.height / 2),
        });
        break;
      }
      inner = box;
      box = box.parentElement;
    }
  }
  return out;
};

const off = (icons: Boxed[]) =>
  icons
    .filter((i) => Math.max(Math.abs(i.dx), Math.abs(i.dy)) > TOLERANCE)
    .map(
      (i) => `${i.box}: ${i.dx.toFixed(1)}px across, ${i.dy.toFixed(1)}px down`,
    );

test.describe("An icon in a box of its own is centred", () => {
  test("the stories exist, and each of TILES still draws a box", async ({
    page,
  }) => {
    expect(STORIES.length).toBeGreaterThan(10);
    for (const id of TILES) {
      await page.goto(storyUrl(id), { waitUntil: "load" });
      await page.waitForSelector("#storybook-root > *", { timeout: 15_000 });
      await page.waitForTimeout(300);
      expect(
        (await page.evaluate(boxedIcons)).length,
        `${id}: no icon in a box any more, take it off TILES`,
      ).toBeGreaterThan(0);
    }
  });

  test("the measurement sees an icon that is 2px off", async ({ page }) => {
    await page.goto(storyUrl(TILES[0]!), { waitUntil: "load" });
    await page.waitForSelector("#storybook-root > *", { timeout: 15_000 });
    await page.waitForTimeout(300);
    await page.addStyleTag({ content: "svg { translate: 2px 0; }" });
    expect(off(await page.evaluate(boxedIcons)).length).toBeGreaterThan(0);
  });

  for (const story of STORIES) {
    test(`${story.title} · ${story.name}`, async ({ page }) => {
      await page.goto(storyUrl(story.id), { waitUntil: "load" });
      await page.waitForSelector("#storybook-root > *", { timeout: 15_000 });
      await page.waitForTimeout(300);
      expect(
        off(await page.evaluate(boxedIcons)),
        `${story.id}: centre the icon in its box (grid place-items-center on the box, no margin or line height on the icon)`,
      ).toEqual([]);
    });
  }
});
