/**
 * Field family on its Handbuch pages: nothing clips, every forced Focus cell
 * shows its ring, and a matrix specimen stays inside its panel.
 *
 * Three defects a class-string test cannot see once shipped:
 *  - the hero shell's `@container` gave it no intrinsic width, so in a
 *    shrink-to-fit matrix cell an AmountField was a 41px box around its sign
 *    and a hero DateField read „12.1(";
 *  - the forced Focus cells of AmountField drew no ring (the hero keys its
 *    ring to the text input's real :focus-visible);
 *  - the Tabs and SegmentedControl matrices ran past their panel at 390.
 * Each is measured here on the built pages, at a phone and a desktop width.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

// The Handbook files the field family under Components/Fields; an
// application's own fields are measured by that application's tests.
// tests/unit/kit-spec-story-ids.test.ts fails a name that no stories file holds.
const FIELD_STORIES = [
  "components-fields-input",
  "components-fields-textarea",
  "components-fields-select",
  "components-fields-combobox",
  "components-fields-datefield",
  "components-fields-amountfield",
  "components-fields-fieldgroup",
];

const WIDTHS = [390, 1440];

async function open(page: Page, id: string, width: number, extra = "") {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`${storyUrl(id)}${extra}`, {
    waitUntil: "load",
  });
  await page.locator("#storybook-root").waitFor();
  // Fonts decide every width measured below.
  await page.evaluate(() => document.fonts.ready);
}

for (const width of WIDTHS) {
  for (const base of FIELD_STORIES) {
    for (const story of ["states", "all-variants"]) {
      test(`${base}--${story} at ${width}: no field clips its value`, async ({
        page,
      }) => {
        await open(page, `${base}--${story}`, width);
        const clipped = await page.evaluate(() => {
          const sel =
            'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), select, [data-slot="combobox-trigger"]';
          return [...document.querySelectorAll<HTMLElement>(sel)]
            .filter((el) => el.getClientRects().length > 0)
            .filter((el) => el.scrollWidth > el.clientWidth + 1)
            .map(
              (el) =>
                `${el.id || el.tagName}: ${el.scrollWidth} > ${el.clientWidth}`,
            );
        });
        expect(clipped).toEqual([]);
        // A hero shell is never narrower than its floor (the collapse case).
        const narrowHeroes = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>("[data-hero-shell]")]
            .map((el) => el.getBoundingClientRect().width)
            .filter((w) => w < 150),
        );
        expect(narrowHeroes).toEqual([]);
      });
    }

    test(`${base}--states at ${width}: every forced Focus cell paints a ring`, async ({
      page,
    }) => {
      await open(page, `${base}--states`, width);
      const bare = await page.evaluate(() => {
        const cells = [...document.querySelectorAll("figure")].filter((f) => {
          const cap = f.querySelector("figcaption")?.textContent?.trim();
          return cap === "Focus" || cap === "Focus + invalid";
        });
        return cells
          .filter(
            (f) =>
              ![...f.querySelectorAll<HTMLElement>("*")].some((el) => {
                const cs = getComputedStyle(el);
                return (
                  cs.outlineStyle !== "none" &&
                  Number.parseFloat(cs.outlineWidth) >= 2
                );
              }),
          )
          .map(
            (f) => f.querySelector("figcaption")?.textContent?.trim() ?? "?",
          );
      });
      expect(bare).toEqual([]);
    });
  }
}

for (const id of [
  "components-choice-tabs--all-variants",
  "components-choice-segmentedcontrol--all-variants",
]) {
  test(`${id} at 390: every specimen stays inside its panel`, async ({
    page,
  }) => {
    await open(page, id, 390);
    const outside = await page.evaluate(() => {
      const out: string[] = [];
      for (const panel of document.querySelectorAll<HTMLElement>(
        "[data-kit-theme]",
      )) {
        const edge = panel.getBoundingClientRect().right;
        const specimens = panel.querySelectorAll<HTMLElement>(
          '[role="tablist"], [data-slot="tabs"], [role="radiogroup"]',
        );
        for (const s of specimens) {
          const r = s.getBoundingClientRect().right;
          if (r > edge + 0.5)
            out.push(
              `${s.getAttribute("aria-label") ?? s.tagName}: ${Math.round(r)} > ${Math.round(edge)}`,
            );
        }
      }
      return out;
    });
    expect(outside).toEqual([]);
  });
}

test("at rest a whole German IBAN shows on the narrowest phone, hardly smaller", async ({
  page,
}) => {
  // Fields of 272 and 288 px: a page's and a card's column at 320.
  await open(page, "components-fields-ibanfield--more-states", 320);
  const cut = await page.locator("input").evaluateAll((inputs) =>
    (inputs as HTMLInputElement[])
      .filter((el) => /^DE[\d ]{25}$/.test(el.value))
      .map((el) => ({
        cut: el.scrollWidth - el.clientWidth,
        size: parseFloat(getComputedStyle(el).fontSize),
      })),
  );
  expect(cut.length).toBeGreaterThan(1);
  expect(Math.max(...cut.map((c) => c.cut))).toBeLessThanOrEqual(1);
  // 14 px and more on a phone; a browser that rounds each letter to whole pixels needs half a pixel less.
  expect(Math.min(...cut.map((c) => c.size))).toBeGreaterThanOrEqual(13.5);
});

// The empty IBAN hero:
// its structural ghost („DE·· ···· …") is exactly as wide as the IBAN it
// stands for and steps down with the rest-fit, so it fits wherever the
// typed value does: whole at every phone width, no fade needed.
for (const width of [320, 360, 390]) {
  test(`components-fields-ibanfield--hero at ${width}: an empty hero's ghost fits whole`, async ({
    page,
  }) => {
    await open(page, "components-fields-ibanfield--hero", width);
    await expect
      .poll(async () =>
        page.evaluate(() =>
          [
            ...document.querySelectorAll<HTMLElement>(
              ".smart-shell[data-size=hero]",
            ),
          ]
            .filter((shell) => shell.querySelector("input")?.value === "")
            .map((shell) => {
              const ghost = shell.querySelector('[data-slot="smart-ghost"]');
              const overlay = shell.querySelector(".smart-overlay");
              if (!ghost || !overlay) return "no ghost";
              const past =
                ghost.getBoundingClientRect().right -
                overlay.getBoundingClientRect().right;
              return past <= 0.5 && !shell.hasAttribute("data-ghost-clip")
                ? "ok"
                : `past the edge by ${Math.round(past)}px`;
            }),
        ),
      )
      .toEqual(["ok"]);
  });
}

// The 320 entry sheet's inner row is exactly 17.5rem: the Betrag and its date
// stack there, as HeroPair says, so a seven-digit Betrag shows every digit at
// rest (paired at 320, „1.234.567,89" read „1.234.567,8").
test("HeroPair at a 17.5rem row (the 320 sheet) stacks and a 1.234.567,89 fits", async ({
  page,
}) => {
  // The bare frame (`kit-bare=1`): the Overview Stage puts its specimen in
  // iframes otherwise.
  await open(
    page,
    "components-fields-amountfield--overview",
    320,
    "&kit-bare=1",
  );
  const pair = page.locator('[data-slot="hero-pair"]').first();
  await pair.evaluate((el) => {
    (el as HTMLElement).style.width = "280px";
  });
  const columns = await pair.evaluate(
    (el) =>
      getComputedStyle(
        el.firstElementChild as HTMLElement,
      ).gridTemplateColumns.split(" ").length,
  );
  expect(columns).toBe(1);
  const amount = page.locator("#amount-stage");
  await amount.fill("1234567,89");
  await amount.blur();
  await page.waitForTimeout(300);
  const clip = await amount.evaluate((el) => {
    const shell = el.closest<HTMLElement>(".smart-shell")!;
    const overlay = shell.querySelector<HTMLElement>(".smart-overlay")!;
    return {
      input: (el as HTMLElement).scrollWidth - (el as HTMLElement).clientWidth,
      overlay: overlay.scrollWidth - overlay.clientWidth,
    };
  });
  expect(clip.input).toBeLessThanOrEqual(1);
  expect(clip.overlay).toBeLessThanOrEqual(1);
});

test("a field beside a taller one keeps its control under its label", async ({
  page,
}) => {
  await open(page, "components-fields-field--states", 1440);
  const rows = await page
    .locator('[data-slot="field"]:has(> [data-slot="field-label"])')
    .evaluateAll((fields) =>
      fields.map((field) => {
        const [label, control] = [...field.children].map((el) =>
          el.getBoundingClientRect(),
        );
        const select = field.querySelector("select")?.getBoundingClientRect();
        const chevron = field
          .querySelector("select ~ svg")
          ?.getBoundingClientRect();
        const middle = (r: DOMRect) => r.top + r.height / 2;
        return {
          free:
            field.getBoundingClientRect().bottom -
            field.lastElementChild!.getBoundingClientRect().bottom,
          gap: control!.top - label!.bottom,
          chevron: select && chevron ? middle(chevron) - middle(select) : 0,
        };
      }),
    );
  // The story has such rows, or this test says nothing.
  expect(Math.max(...rows.map((row) => row.free))).toBeGreaterThan(10);
  for (const { gap, chevron } of rows) {
    expect(gap).toBeCloseTo(6, 0);
    expect(Math.abs(chevron)).toBeLessThan(1);
  }
});

test("beside its control a label stands on the first line of text", async ({
  page,
}) => {
  await open(page, "components-fields-field--orientation", 1440);
  const off = await page
    .locator('[data-slot="field"]:not([data-orientation="vertical"])')
    .evaluateAll((els) =>
      els.flatMap((field) => {
        const words = field.querySelector('[data-slot="field-label"] > span')!;
        const control = field.querySelector<HTMLElement>(
          '[data-slot="input"]',
        )!;
        const middle = (el: Element) => {
          const r = el.getBoundingClientRect();
          return (r.top + r.bottom) / 2;
        };
        // Still above it: too narrow for two columns.
        if (
          words.getBoundingClientRect().right >
          control.getBoundingClientRect().left
        )
          return [];
        const line = middle(words) - middle(control);
        // A control of many lines: the label stays where the text begins.
        const top = words.getBoundingClientRect().top;
        control.style.blockSize = "120px";
        return [line, words.getBoundingClientRect().top - top];
      }),
    );
  // The story has such rows, or this test says nothing.
  expect(off.length).toBeGreaterThan(4);
  for (const px of off) expect(Math.abs(px), off.join(", ")).toBeLessThan(1);
});

// A size container has no width of its content: each names the one it needs.
for (const [story, part, least] of [
  [
    "components-fields-ibanfield--hero",
    '[data-slot="smart-shell"].iban-shell',
    240,
  ],
  [
    "components-fields-field--orientation",
    '[data-slot="field"][data-orientation="horizontal"]',
    200,
  ],
] as const) {
  test(`${story}: in a parent as wide as its content the field keeps a width`, async ({
    page,
  }) => {
    await open(page, story, 1440);
    const width = await page
      .locator(part)
      .first()
      .evaluate((el) => {
        const box = document.createElement("div");
        box.style.cssText = "display: inline-flex";
        document.querySelector("#storybook-root")!.append(box);
        box.append(el);
        return el.getBoundingClientRect().width;
      });
    expect(width).toBeGreaterThan(least);
  });
}

test("in an auto grid on the narrowest phone that width never widens the page", async ({
  page,
}) => {
  for (const [story, part] of [
    [
      "components-fields-ibanfield--hero",
      '[data-slot="field-group"]:has(.iban-shell)',
    ],
    [
      "components-fields-field--orientation",
      '[data-slot="field"][data-orientation="horizontal"]',
    ],
  ] as const) {
    await open(page, story, 320);
    // 200 % text: a width in rem doubles, the phone does not.
    for (const text of ["100%", "200%"]) {
      const over = await page
        .locator(part)
        .first()
        .evaluate((el, size) => {
          document.documentElement.style.fontSize = size;
          const card = document.createElement("div");
          card.style.cssText = "padding: 0 16px; width: 100vw";
          const grid = document.createElement("div");
          grid.style.display = "grid";
          // Once as the grid's own item, once with an element around it.
          const wrap = document.createElement("div");
          document.body.append(card);
          card.append(grid);
          grid.append(el);
          const alone = grid.scrollWidth - grid.clientWidth;
          grid.append(wrap);
          wrap.append(el);
          const wrapped = grid.scrollWidth - grid.clientWidth;
          document.querySelector("#storybook-root")!.prepend(el);
          card.remove();
          return Math.max(alone, wrapped);
        }, text);
      expect(over, `${story} at ${text}`).toBeLessThanOrEqual(1);
    }
  }
});

test("a long name of a gap wraps on a phone, one that fits stays whole", async ({
  page,
}) => {
  await open(page, "components-feedback-formgateline--gaps-that-jump", 320);
  const line = page
    .locator('[data-slot="form-gate-line"][data-mode="count"]:has(button)')
    .first();
  const [before, after, room] = await line.evaluate((el) => {
    const gap = el.querySelector<HTMLElement>('[data-slot="form-gate-gap"]')!;
    const short = gap.getClientRects().length && gap.offsetHeight;
    gap.textContent =
      "Umsatzsteueridentifikationsnummer des Rechnungsempfängers";
    return [
      short,
      gap.offsetHeight,
      el.getBoundingClientRect().right - gap.getBoundingClientRect().right,
    ];
  });
  expect(after).toBeGreaterThan(before * 1.5);
  expect(room).toBeGreaterThanOrEqual(-1);
});

test("a text area is as tall as its rows, and never lower than two", async ({
  page,
}) => {
  await open(page, "components-fields-textarea--all-variants", 1440);
  const areas = await page
    .locator('textarea[data-slot="textarea-input"]')
    .evaluateAll((els) =>
      (els as HTMLTextAreaElement[]).map((el) => {
        const line = parseFloat(getComputedStyle(el).lineHeight);
        return { tall: el.offsetHeight, asked: el.rows * line + 20 };
      }),
    );
  expect(areas.length).toBeGreaterThan(2);
  for (const { tall, asked } of areas)
    expect(Math.abs(tall - Math.max(80, asked))).toBeLessThanOrEqual(1);
});
