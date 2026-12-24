/**
 * How a waiting (gated) Button is painted, which only the cascade decides: the
 * two looks of `data-aurora-gated`, a scope inside another and a fill of the
 * caller's.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const NONE = "rgba(0, 0, 0, 0)";

interface Painted {
  look: string;
  own: boolean;
  ground: string;
  edge: string;
  line: string;
  label: string;
}

async function open(page: Page) {
  await page.goto(storyUrl("components-actions-button--waiting"), {
    waitUntil: "load",
  });
  await page.locator("[data-aurora-gated] [data-gate]").first().waitFor();
}

/** Every waiting button under one look, its colours as the browser paints them. */
const read = (page: Page, scope: string): Promise<Painted[]> =>
  page
    .locator(`[data-aurora-gated="${scope}"] [data-button-size][data-gate]`)
    .evaluateAll((all) => {
      const ctx = document
        .createElement("canvas")
        .getContext("2d", { willReadFrequently: true })!;
      const paint = (color: string) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        return `rgba(${r}, ${g}, ${b}, ${Math.round((a! / 255) * 100) / 100})`;
      };
      return all.map((el) => {
        const s = getComputedStyle(el);
        return {
          look: el.getAttribute("data-look")!,
          own: (el.getAttribute("style") ?? "").includes("--au-button-fill"),
          ground: paint(s.backgroundColor),
          edge: paint(s.borderTopColor),
          line: s.borderTopStyle,
          label: paint(s.color),
        };
      });
    });

const BORDERED = ["secondary", "critical-subtle", "warn-subtle"];
const filled = (all: Painted[]) =>
  all.filter((b) => !BORDERED.includes(b.look));

test("tint is a ground without an edge, outline a dashed edge without a ground", async ({
  page,
}) => {
  await open(page);
  const tint = await read(page, "tint");
  const outline = await read(page, "outline");
  expect(filled(tint).map((b) => b.look)).toEqual([
    "primary",
    "success",
    "critical",
    "primary",
  ]);
  for (const b of filled(tint)) {
    expect(b.ground, b.look).toMatch(/, 1\)$/);
    expect(b.edge, b.look).toBe(NONE);
  }
  for (const b of filled(outline)) {
    expect(b.ground, b.look).toBe(NONE);
    expect(b.edge, b.look).toMatch(/, 1\)$/);
    expect(b.line, b.look).toBe("dashed");
  }
  // The label is the same in both, and each act has its own colour: a fill of
  // the caller's too.
  expect(outline.map((b) => b.label)).toEqual(tint.map((b) => b.label));
  expect(new Set(filled(tint).map((b) => b.ground)).size).toBe(4);
  // A bordered button is not on the axis. One with a tone waits on the ground
  // and edge of the neutral one, never on its tint: only its label has a colour.
  const bordered = (all: Painted[]) =>
    all.filter((b) => BORDERED.includes(b.look));
  expect(bordered(outline)).toEqual(bordered(tint));
  const [neutral, critical, warn] = bordered(tint);
  expect([neutral, critical, warn].map((b) => b?.look)).toEqual(BORDERED);
  for (const toned of [critical!, warn!])
    expect({ ...toned, look: "", label: "" }, toned.look).toEqual({
      ...neutral,
      look: "",
      label: "",
    });
  expect(critical!.label).toBe(filled(tint)[2]!.label);
  expect(
    new Set([neutral, critical, warn].map((b) => b!.label)).size,
    "each has a label of its own",
  ).toBe(3);
});

test("a look on a part of the page beats the page's own", async ({ page }) => {
  await open(page);
  const before = await read(page, "tint");
  await page.evaluate(() =>
    document.documentElement.setAttribute("data-aurora-gated", "outline"),
  );
  // The root's own scope holds every button now: read the inner one alone.
  const inner = await read(page, "tint");
  expect(inner).toEqual(before);
});
