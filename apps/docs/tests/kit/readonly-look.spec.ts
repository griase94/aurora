/**
 * The one read-only look, as the cascade draws it: `boxed` is the editable
 * field's box with a quieter edge and a lock, the same in every field kind;
 * `plain` is the value as a line of text that starts where its label starts;
 * forced colours show the box whatever the scope says.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

interface Field {
  name: string;
  hero: boolean;
  multiline: boolean;
  height: number;
  edgeWidth: number;
  edge: string;
  /** Width of the lock, rendered or painted. */
  lock: number;
  /** A rendered lock: from the box's end edge to the lock's. */
  toEnd: number | null;
  /** In a hero: from the lock to the figure's input, and off its middle. */
  toFigure: number | null;
  offMiddle: number;
  /** From the label's inline start to the value's, its currency included. */
  indent: number;
}

async function open(page: Page, look: "boxed" | "plain") {
  await page.goto(
    `${storyUrl("components-fields-field--read-only")}&args=look:${look}`,
    { waitUntil: "load" },
  );
  await page
    .locator(`[data-testid="field-readonly"][data-aurora-readonly="${look}"]`)
    .waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** Every read-only field of the story, and the height of the editable one. */
function read(page: Page): Promise<{ fields: Field[]; editable: number }> {
  return page.evaluate(() => {
    const root = document.querySelector('[data-testid="field-readonly"]')!;
    // The element that draws the edge: a frame, a shell, or the field itself.
    const boxes = [
      ...root.querySelectorAll<HTMLElement>(
        [
          '[data-slot="input"][data-readonly]',
          '[data-slot="number-field"][data-readonly]',
          '[data-slot="textarea"][data-readonly]',
          '[data-slot="combobox-trigger"][data-readonly]',
          '[data-slot="smart-shell"][data-state="readonly"]',
          "[data-hero-shell]",
          '[data-slot="date-field"]:not([data-hero-shell]) > input[readonly]',
          '[data-slot="postcode-city-town-input"][readonly]',
        ].join(),
      ),
    ];
    const px = (v: string) => Number.parseFloat(v) || 0;
    const fields = boxes.map((box) => {
      const cs = getComputedStyle(box);
      const control = box.matches("input, button")
        ? box
        : box.querySelector<HTMLElement>("input:not([type=hidden]), textarea")!;
      const label = root.querySelector(`label[for="${control.id}"]`)!;
      const text = document.createRange();
      text.selectNodeContents(label);
      let start: number;
      if (control.matches("button"))
        start = control.firstElementChild!.getBoundingClientRect().left;
      else {
        const own = getComputedStyle(control);
        start =
          control.getBoundingClientRect().left +
          px(own.borderLeftWidth) +
          px(own.paddingLeft);
      }
      const currency = box.querySelector('[data-slot="money-currency"]');
      if (currency)
        start = Math.min(start, currency.getBoundingClientRect().left);
      const mark = box.querySelector('[data-slot="field-lock"]');
      const lock = mark?.getBoundingClientRect();
      const hero = box.matches('[data-size="hero"], [data-hero-shell]');
      const figure = control.getBoundingClientRect();
      const edge = box.getBoundingClientRect();
      return {
        name: label.textContent!.trim(),
        hero,
        multiline: box.matches('[data-slot="textarea"]'),
        height: box.getBoundingClientRect().height,
        edgeWidth: px(cs.borderTopWidth),
        edge: cs.borderTopColor,
        lock: lock ? lock.width : px(cs.backgroundSize),
        toEnd: lock ? edge.right - lock.right : null,
        toFigure: hero && lock ? figure.left - lock.right : null,
        offMiddle: lock
          ? Math.abs((lock.top + lock.bottom - edge.top - edge.bottom) / 2)
          : 0,
        indent: start - text.getBoundingClientRect().left,
      };
    });
    const editable = root.querySelector(
      '[data-slot="input"]:not([data-readonly])',
    )!;
    return { fields, editable: editable.getBoundingClientRect().height };
  });
}

/** Input, NumberField, Textarea, Combobox, three smart fields, two dates, the
    address's two, and the three figures. */
const KINDS = 14;

function expectBoxed(fields: Field[], editable: number) {
  expect(fields).toHaveLength(KINDS);
  for (const f of fields) {
    expect(f.edgeWidth, `${f.name}: edge`).toBe(1);
    expect(f.lock, `${f.name}: lock`).toBeCloseTo(f.hero ? 18 : 14, 0);
    if (!f.multiline)
      expect(f.offMiddle, `${f.name}: lock in the middle`).toBeLessThan(2);
    if (f.hero) {
      // A figure is right-aligned: its lock stands at the other end.
      expect(f.toFigure, `${f.name}: lock beside the figure`).not.toBeNull();
      expect(
        f.toFigure!,
        `${f.name}: lock beside the figure`,
      ).toBeGreaterThanOrEqual(0);
      continue;
    }
    if (f.toEnd !== null)
      expect(f.toEnd, `${f.name}: lock at the end`).toBeLessThan(18);
    if (!f.multiline)
      expect(f.height, `${f.name}: height`).toBeCloseTo(editable, 0);
  }
  const heroes = fields.filter((f) => f.hero).map((f) => Math.round(f.height));
  expect(new Set(heroes)).toEqual(new Set([56]));
}

test("boxed: every field has the editable box, one edge and a lock", async ({
  page,
}) => {
  await open(page, "boxed");
  const { fields, editable } = await read(page);
  expectBoxed(fields, editable);
  expect(new Set(fields.map((f) => f.edge)).size).toBe(1);
});

test("plain: the value starts where its label starts, with no box and no lock", async ({
  page,
}) => {
  await open(page, "plain");
  const { fields, editable } = await read(page);
  expect(fields).toHaveLength(KINDS);
  for (const f of fields) {
    expect(Math.abs(f.indent), `${f.name}: indent`).toBeLessThanOrEqual(1);
    expect(f.edgeWidth, `${f.name}: edge`).toBe(0);
    expect(f.edge, `${f.name}: edge colour`).toMatch(/[/,] 0\)$/);
    expect(f.lock, `${f.name}: lock`).toBe(0);
    if (!f.multiline)
      expect(f.height, `${f.name}: height`).toBeLessThan(editable - 8);
  }
});

/* The system picks the edge's colour there, one for an input and one for a frame. */
test("forced colours: a plain scope is boxed", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "plain");
  const { fields, editable } = await read(page);
  expectBoxed(fields, editable);
});
