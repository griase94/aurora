/**
 * How a waiting (gated) Button is painted, which only the cascade decides: the
 * two looks of `data-aurora-gated`, a scope inside another, a fill of the
 * caller's, and the kept look of the upgrade note where an app's stylesheet
 * stands before the component's.
 */
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const NOTE = new URL(
  "../../../../packages/svelte/upgrade-notes/waiting-button-look.md",
  import.meta.url,
);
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

const filled = (all: Painted[]) => all.filter((b) => b.look !== "secondary");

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
  // A bordered button is not on the axis.
  const bordered = (all: Painted[]) => all.find((b) => b.look === "secondary");
  expect(bordered(outline)).toEqual(bordered(tint));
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

test("the look the upgrade note keeps holds before the component's stylesheet", async ({
  page,
}) => {
  await open(page);
  const entry = JSON.parse(
    /```json aurora-entry\n([\s\S]*?)\n```/.exec(
      readFileSync(NOTE, "utf8"),
    )![1]!,
  ) as { changes: { keep?: { css?: string } }[] };
  const kept = entry.changes.find((c) => c.keep?.css)!.keep!.css!;
  await page.evaluate((css) => {
    const sheet = document.createElement("style");
    sheet.textContent = `@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;\n@layer aurora.components { ${css} }`;
    document.head.prepend(sheet);
  }, kept);
  const [primary, , critical] = filled(await read(page, "tint"));
  // The faded fills behind a white label.
  expect(primary!.ground).toMatch(/, 0\.7\)$/);
  expect(primary!.label).toBe("rgba(255, 255, 255, 1)");
  expect(critical!.ground).toMatch(/, 0\.5\)$/);
});
