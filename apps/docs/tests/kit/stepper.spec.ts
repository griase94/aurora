/**
 * The Stepper's measures: one line of 2 px between the marks with the same air
 * at both ends, the row pitch upright, the same limit for rail and bar on a very
 * wide page, and a resting sign on the steps that can be opened.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const LAYOUTS = "components-status-identity-stepper--layouts";
const SIZES = "components-status-identity-stepper--marks-and-sizes";
const INTERACTIVE = "components-status-identity-stepper--interactive";

const AIR = 4;

const open = async (page: Page, id: string, width: number) => {
  await page.setViewportSize({ width, height: 1000 });
  await page.goto(storyUrl(id), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
};

/** The marks and the lines of one stepper, start and end along its course. */
const course = (page: Page, name: string, axis: "x" | "y") =>
  page.getByRole("list", { name, exact: true }).evaluate((list, along) => {
    const boxes = (slot: string) =>
      [...list.querySelectorAll(`[data-slot="${slot}"]`)].map((el) => {
        const b = el.getBoundingClientRect();
        return along === "x"
          ? { start: b.left, end: b.right, across: b.height }
          : { start: b.top, end: b.bottom, across: b.width };
      });
    return { marks: boxes("stepper-mark"), lines: boxes("stepper-line") };
  }, axis);

test("upright: a pitch of 44 with a line of 12 between the marks", async ({
  page,
}) => {
  await open(page, LAYOUTS, 1440);
  const { marks, lines } = await course(page, "Closing March, upright", "y");
  expect(lines).toHaveLength(marks.length - 1);
  lines.forEach((line, i) => {
    expect(marks[i + 1]!.start - marks[i]!.start).toBeCloseTo(44, 0);
    expect(line.start - marks[i]!.end).toBeCloseTo(AIR, 0);
    expect(marks[i + 1]!.start - line.end).toBeCloseTo(AIR, 0);
    expect(line.end - line.start).toBeGreaterThanOrEqual(11.5);
    expect(line.across).toBeCloseTo(2, 0);
  });
});

test("side by side: the same air at both ends in every size", async ({
  page,
}) => {
  await open(page, SIZES, 1440);
  for (const size of ["sm", "md", "lg"]) {
    const { marks, lines } = await course(
      page,
      `Closing March, number, ${size}`,
      "x",
    );
    expect(lines).toHaveLength(marks.length - 1);
    lines.forEach((line, i) => {
      expect(line.start - marks[i]!.end).toBeCloseTo(AIR, 0);
      expect(marks[i + 1]!.start - line.end).toBeCloseTo(AIR, 0);
      expect(line.across).toBeCloseTo(2, 0);
    });
  }
});

test("a rail and a bar end at the same width on a very wide page", async ({
  page,
}) => {
  await open(page, LAYOUTS, 3440);
  for (const name of ["Closing March, rail", "New project, bar"]) {
    const box = await page
      .getByRole("list", { name, exact: true })
      .boundingBox();
    expect(box!.width).toBeCloseTo(56 * 16, 0);
  }
});

test("a step that can be opened is underlined at rest, a locked one is not", async ({
  page,
}) => {
  await open(page, INTERACTIVE, 1440);
  const list = page.getByRole("list", {
    name: "New project, every step",
    exact: true,
  });
  const line = (label: string) =>
    list
      .locator('[data-slot="stepper-label"]', { hasText: label })
      .evaluate((el) => {
        const style = getComputedStyle(el);
        return { line: style.textDecorationLine, color: style.color };
      });
  const [reachable, locked] = [await line("Budget"), await line("Review")];
  expect(reachable.line).toBe("underline");
  expect(locked.line).toBe("none");
  expect(reachable.color).not.toBe(locked.color);
});
