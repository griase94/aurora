/**
 * An icon alone in a box of its own stands in the middle of it (R-CENTRE-1).
 *
 * A glyph two pixels off its tile is the kind of fault nobody reports and
 * everybody sees. No class name tells it (a missing line height, a margin from
 * a neighbour rule, a transform), so it is measured on the rendered story.
 *
 * What counts as such a box: one of the icon's three nearest ancestors that
 * shows nothing but the icon, is at least 4px larger than it on both sides and
 * at most 96px, and can be told from its surroundings: it is square (within
 * 1px), or it paints a ground or a frame. The search ends at the first box that
 * paints: a wrapper nobody sees does not hide that it stands off centre in its
 * button, and the thumb of a switch may stand at the end of its track. An icon
 * in a line of text, beside a label or in a table cell has no such box.
 *
 * STORIES: every All variants story, and the stories of TILES, where a box
 * shows that no such grid draws. No list of exceptions: a box that is off by
 * design does not exist here.
 */
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { finishWebAnimations, watchSettle } from "./_helpers/settle";
import { storyUrl } from "./_helpers/story-url";

const STATIC_DIR = process.env["KIT_STATIC_DIR"] ?? "storybook-static";
/** Half a pixel, the most an odd rest between two whole sizes can leave, and room for its rounding. */
const TOLERANCE = 0.55;

/**
 * Stories outside the grids that draw an icon in a box of its own, each with
 * the boxes it is here for: the test asks for those, so a story that stops
 * drawing one fails instead of measuring something else. A box goes by its
 * `data-slot` (or the nearest one above it).
 */
const TILES: Record<string, string[]> = {
  "components-actions-closebutton--sizes": ["close-button"],
  "components-actions-iconbutton--sizes": ["icon-button"],
  "components-actions-selectionbar--mixed-select-all": ["selection-exit"],
  "components-choice-switch--states": ["switch-thumb"],
  "components-choice-tabs--overflow": ["tabs-scroll"],
  "components-data-display-list-query-facet-bodies--entity": ["entity-mark"],
  "components-data-display-list-query-facettrigger--states": [
    "facet-trigger-clear",
  ],
  "components-data-display-list-query-searchfield--states": ["search-clear"],
  "components-feedback-callout--densities": ["callout-icon"],
  "components-feedback-emptystate--characters": ["empty-state-icon"],
  "components-feedback-result--marks": ["result-mark"],
  "components-feedback-toast--faces": ["data-icon", "toaster"],
  "components-fields-datefield--states": ["date-field-glyph"],
  "components-fields-emailfield--states-sheet": ["field-hint"],
  "components-fields-moneyfield--moments": ["money-plus", "smart-status"],
  "components-fields-numberfield--sizes": [
    "number-field-decrease",
    "number-field-increase",
  ],
  "components-fields-postcodecity--moments": [
    "postcode-city-mismatch",
    "postcode-city-sentence",
  ],
  "components-overlays-bottomsheet--tiles": ["sheet-tile"],
  "components-overlays-confirmdialog--failure": ["confirm-dialog-badge"],
  "components-overlays-toggletip--sizes": ["toggletip-trigger"],
  "components-page-frames-appshell--nav-mark": [
    "app-shell-actions",
    "app-shell-collapse-toggle",
  ],
  "components-page-frames-bottomnav--states": [
    "bottom-nav-cell",
    "bottom-nav-icon",
  ],
  "components-page-frames-breadcrumbs--states": [
    "breadcrumbs-overflow-trigger",
  ],
  "components-page-frames-pageheader--states": ["page-header-leading"],
  "components-page-frames-sidenav--rail": ["side-nav-icon"],
  "components-status-identity-avatar--names": ["avatar"],
  "patterns-entry-page--overview": ["entry-head"],
};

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
    (/^(components|composites)-.*--all-variants$/.test(e.id) || e.id in TILES),
);

type Boxed = { box: string; size: string; dx: number; dy: number };

/**
 * Every icon in a box of its own, with its distance from the box's centre.
 * Serialised into the page by page.evaluate: self-contained, no closures.
 */
const boxedIcons = (): Boxed[] => {
  const shown = (el: Element): boolean => {
    const s = getComputedStyle(el);
    // No box of its own, but what it holds shows.
    if (s.display === "contents")
      return !!el.textContent?.trim() || [...el.children].some(shown);
    const r = el.getBoundingClientRect();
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
  const paints = (el: Element) => {
    const s = getComputedStyle(el);
    const clear = /^transparent$|[,/]\s*0\)$/;
    const sides = ["Top", "Right", "Bottom", "Left"] as const;
    return (
      !clear.test(s.backgroundColor) ||
      s.backgroundImage !== "none" ||
      sides.every(
        (side) =>
          parseFloat(s[`border${side}Width`]) > 0 &&
          !clear.test(s[`border${side}Color`]),
      )
    );
  };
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
      const room =
        r.width >= icon.width + 4 &&
        r.height >= icon.height + 4 &&
        Math.max(r.width, r.height) <= 96;
      const square = Math.abs(r.width - r.height) <= 1;
      const seen = paints(box);
      if (
        room &&
        (square || seen) &&
        getComputedStyle(box).display !== "table-cell"
      ) {
        const named = box.closest("[data-slot], [data-icon]");
        out.push({
          box:
            named?.getAttribute("data-slot") ??
            (named ? "data-icon" : box.tagName.toLowerCase()),
          size: `${Math.round(r.width)} x ${Math.round(r.height)}px`,
          dx: icon.left + icon.width / 2 - (r.left + r.width / 2),
          dy: icon.top + icon.height / 2 - (r.top + r.height / 2),
        });
      }
      if (seen) break;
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
      (i) =>
        `${i.box} (${i.size}): ${i.dx.toFixed(1)}px across, ${i.dy.toFixed(1)}px down`,
    );

/** The icons of a story once its play has ended and nothing moves any more. */
const measure = async (page: Page, id: string, css?: string) => {
  await watchSettle(page);
  await page.goto(storyUrl(id), { waitUntil: "load" });
  // The first one that shows: a story may open with a line for phones only.
  await page.waitForSelector("#storybook-root > *:visible", {
    timeout: 15_000,
  });
  await finishWebAnimations(page, true);
  if (css) await page.addStyleTag({ content: css });
  return page.evaluate(boxedIcons);
};

test.describe("An icon in a box of its own is centred", () => {
  test("the grids and every story of TILES are in this build", () => {
    expect(STORIES.length).toBeGreaterThan(Object.keys(TILES).length + 10);
    expect(
      Object.keys(TILES).filter((id) => !STORIES.some((s) => s.id === id)),
      "a story was renamed or removed: name the one that draws the box now",
    ).toEqual([]);
  });

  for (const [axis, css] of [
    ["across", "svg { translate: 2px 0; }"],
    ["down", "svg { translate: 0 2px; }"],
  ] as const) {
    test(`the measurement sees an icon 2px ${axis}`, async ({ page }) => {
      const icons = await measure(
        page,
        "components-feedback-toast--faces",
        css,
      );
      expect(off(icons)).toHaveLength(icons.length);
      expect(icons.map((i) => i.box)).toContain("data-icon");
    });
  }

  for (const story of STORIES) {
    test(`${story.title} · ${story.name}`, async ({ page }) => {
      const icons = await measure(page, story.id);
      const tiles = TILES[story.id];
      if (tiles)
        expect(
          icons.map((i) => i.box),
          `${story.id} no longer draws these boxes: name the story that does in TILES`,
        ).toEqual(expect.arrayContaining(tiles));
      expect(
        off(icons),
        `${story.id}: centre the icon in its box (grid place-items-center on the box, no margin or line height on the icon)`,
      ).toEqual([]);
    });
  }
});
