/**
 * The one read-only look, as the cascade draws it: `boxed` is the editable
 * field's box with a quieter edge and a lock, the same in every field kind;
 * `plain` is the value as a line of text that starts where its label starts;
 * forced colours show the box whatever the scope says. A Select has no such
 * state in HTML: its keys and its pointer are pressed for real here.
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
  /** The ground as painted, red, green, blue and alpha from 0 to 255. */
  ground: number[];
}

/** A hero figure's places, measured in its box. */
interface Figure {
  name: string;
  readonly: boolean;
  /** From the end of the digits' room to the box's end edge. */
  end: number;
  /** From the box's start edge to the middle of the glyph or lock there. */
  mark: number | null;
  ground: number[];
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

/** Every read-only field of the story, the editable one, and each hero figure with its editable twin. */
function read(page: Page): Promise<{
  fields: Field[];
  editable: number;
  ground: number[];
  figures: Figure[];
}> {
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
          '[data-slot="select"][data-readonly]',
          '[data-slot="smart-shell"][data-state="readonly"]',
          "[data-hero-shell]:has(input[readonly])",
          '[data-slot="date-field"]:not([data-hero-shell]) > input[readonly]',
          '[data-slot="postcode-city-town-input"][readonly]',
        ].join(),
      ),
    ];
    const px = (v: string) => Number.parseFloat(v) || 0;
    const canvas = document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true })!;
    const paint = (color: string) => {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      return [...canvas.getImageData(0, 0, 1, 1).data];
    };
    const fields = boxes.map((box) => {
      const cs = getComputedStyle(box);
      const control = box.matches("input, button, select")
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
      // A select cannot hold its lock; it lies beside it, in the wrapper.
      const mark = (
        box.matches("select") ? box.parentElement! : box
      ).querySelector('[data-slot="field-lock"]');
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
        ground: paint(cs.backgroundColor),
      };
    });
    const figures = [
      ...root.querySelectorAll<HTMLElement>(
        '[data-hero-shell], [data-slot="smart-shell"][data-size="hero"]',
      ),
    ].map((box) => {
      const edge = box.getBoundingClientRect();
      const input = box.querySelector<HTMLInputElement>(
        "input:not([type=hidden])",
      )!;
      const own = getComputedStyle(input);
      // The first drawn glyph; an amount has one only while it is locked.
      const mark = [...box.querySelectorAll("svg")]
        .filter(
          (svg) =>
            svg.getClientRects().length > 0 &&
            !svg.closest('[data-slot="smart-status"]:not([data-s="lock"])'),
        )
        .find(
          (svg) => svg.matches('[data-slot="field-lock"]') || !input.readOnly,
        )
        ?.getBoundingClientRect();
      return {
        name: input.id
          .replace(/^.*?-(money|date)-hero/, "$1")
          .replace("-editable", ""),
        readonly: input.readOnly,
        end:
          edge.right -
          input.getBoundingClientRect().right +
          px(own.paddingRight),
        mark: mark ? (mark.left + mark.right) / 2 - edge.left : null,
        ground: paint(getComputedStyle(box).backgroundColor),
      };
    });
    const editable = root.querySelector(
      '[data-slot="input"]:not([data-readonly])',
    )!;
    return {
      fields,
      editable: editable.getBoundingClientRect().height,
      ground: paint(getComputedStyle(editable).backgroundColor),
      figures,
    };
  });
}

/** Input, NumberField, Textarea, Combobox, Select, three smart fields, two dates,
    the address's two, and the three figures. */
const KINDS = 15;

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
  const { fields, editable, ground, figures } = await read(page);
  expectBoxed(fields, editable);
  expect(new Set(fields.map((f) => f.edge)).size).toBe(1);
  for (const f of fields.filter((f) => !f.hero))
    expect(f.ground, `${f.name}: ground`).toEqual(ground);

  // A figure stands where it does while it can be edited, and a date's lock where its calendar does.
  const locked = figures.filter((f) => f.readonly);
  expect(locked.map((f) => f.name)).toEqual([
    "money",
    "date-mask",
    "date-smart",
  ]);
  for (const f of locked) {
    const twin = figures.find((g) => g.name === f.name && !g.readonly)!;
    expect(
      Math.abs(f.end - twin.end),
      `${f.name}: figure's end`,
    ).toBeLessThanOrEqual(1);
    expect(f.ground, `${f.name}: ground`).toEqual(twin.ground);
    if (twin.mark !== null)
      expect(
        Math.abs(f.mark! - twin.mark),
        `${f.name}: lock's place`,
      ).toBeLessThanOrEqual(1);
  }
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
    expect(f.ground[3], `${f.name}: ground`).toBe(0);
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

test("a read-only Select is reached and keeps its value", async ({ page }) => {
  await open(page, "boxed");
  const field = page.locator('[data-testid="field-readonly"]');
  const select = field.locator("select");
  await field.locator('[data-slot="combobox-trigger"]').focus();
  await page.keyboard.press("Tab");
  await expect(select).toBeFocused();
  // The down arrow and a letter pick at once where the list is no menu; the
  // space bar, Enter and a press open it, and the next arrow picks from it.
  for (const key of ["ArrowDown", "r", "Space", "ArrowDown", "Enter", "End"])
    await page.keyboard.press(key);
  await expect(select).toHaveValue("fees");
  // No press reaches it: one that did would open the list, and a refused pick
  // alone would leave the value as it is.
  await expect(select).toHaveCSS("pointer-events", "none");
  const box = (await select.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(select).toHaveValue("fees");
  await field
    .locator(`label[for="${await select.getAttribute("id")}"]`)
    .click();
  await expect(select).toBeFocused();
  await expect(select).toHaveValue("fees");
});
