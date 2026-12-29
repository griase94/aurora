/**
 * What only the cascade decides about a field's states: an invalid field shows
 * one alert icon (its own, or the line's), a narrowed Select keeps its chevron
 * inside, a pinned form footer lets the form fade into it, and a hero field wears
 * the other fields' ground except on a card.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

async function open(page: Page, story: string) {
  await page.goto(storyUrl(story), { waitUntil: "load" });
  await page.locator("#storybook-root > *").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

test("an invalid Input in a Field shows one alert icon", async ({ page }) => {
  await open(page, "components-fields-field--states");
  const counts = await page.evaluate(() =>
    [...document.querySelectorAll('[data-slot="field"]')]
      .filter((f) => f.querySelector('[data-slot="input"][data-invalid]'))
      .map((f) => {
        const line = f.querySelector('[data-slot="field-error-icon"]');
        return line ? getComputedStyle(line).display : "missing";
      }),
  );
  expect(counts.length).toBeGreaterThan(0);
  expect(new Set(counts)).toEqual(new Set(["none"]));
});

/* The rule reads attributes only, so one invalid Input stands in for each
   control, here inside one wrapper. */
for (const slot of ["input", "textarea", "combobox-trigger"])
  test(`an invalid ${slot} inside a wrapper hides the line's icon`, async ({
    page,
  }) => {
    await open(page, "components-fields-field--states");
    const display = await page.evaluate((name) => {
      const frame = document.querySelector(
        '[data-slot="field"] > [data-slot="input"][data-invalid]',
      )!;
      const field = frame.parentElement!;
      const wrapper = document.createElement("div");
      frame.replaceWith(wrapper);
      wrapper.append(frame);
      frame.setAttribute("data-slot", name);
      if (name === "combobox-trigger") {
        frame.removeAttribute("data-invalid");
        frame.setAttribute("aria-invalid", "true");
      }
      const icon = field.querySelector('[data-slot="field-error-icon"]')!;
      return getComputedStyle(icon).display;
    }, slot);
    expect(display).toBe("none");
  });

/* A pending Input shows its spinner where the alert icon was. */
for (const wrapped of [false, true])
  test(`an invalid and pending Input leaves the line its icon, ${wrapped ? "wrapped" : "direct"}`, async ({
    page,
  }) => {
    await open(page, "components-fields-field--states");
    const display = await page.evaluate((wrap) => {
      const frame = document.querySelector(
        '[data-slot="field"] > [data-slot="input"][data-invalid]',
      )!;
      const field = frame.parentElement!;
      if (wrap) {
        const wrapper = document.createElement("div");
        frame.replaceWith(wrapper);
        wrapper.append(frame);
      }
      frame.setAttribute("data-pending", "");
      const icon = field.querySelector('[data-slot="field-error-icon"]')!;
      return getComputedStyle(icon).display;
    }, wrapped);
    expect(display).not.toBe("none");
  });

/* "0." is no number yet: the browser reports an empty or an unchanged value
   for it, and writing that back would take the characters away. */
for (const typed of ["0.05", "10.50"])
  test(`a number field keeps ${typed} while it is typed`, async ({ page }) => {
    await page.goto(
      `${storyUrl("components-fields-input--playground")}&args=type:number`,
      { waitUntil: "load" },
    );
    const input = page.locator('#storybook-root input[type="number"]');
    await input.click();
    await input.pressSequentially(typed, { delay: 20 });
    await expect(input).toHaveValue(typed);
  });

for (const dir of ["ltr", "rtl"] as const) {
  test(`a narrowed Select keeps its chevron inside, ${dir}`, async ({
    page,
  }) => {
    await open(page, "components-fields-select--playground");
    const box = await page.evaluate((d) => {
      document.documentElement.dir = d;
      const select = document.querySelector<HTMLElement>("select")!;
      select.parentElement!.style.setProperty("--au-field-width", "10rem");
      const s = select.getBoundingClientRect();
      const c = select.parentElement!.querySelector("svg")!;
      const g = c.getBoundingClientRect();
      return {
        width: s.width,
        end: d === "ltr" ? s.right - g.right : g.left - s.left,
      };
    }, dir);
    expect(box.width).toBeCloseTo(160, 0);
    expect(box.end).toBeCloseTo(12, 0);
  });
}

test("a unit after the text ends on the inset the text begins on, a button reaches into it", async ({
  page,
}) => {
  await open(page, "components-fields-input--long-content");
  const trailing = page.locator('[data-slot="input-trailing"]').first();
  const ends = () =>
    trailing.evaluate((el) => {
      const frame = el.parentElement!.getBoundingClientRect();
      const text = el
        .parentElement!.querySelector("input")!
        .getBoundingClientRect();
      return {
        start: text.left - frame.left,
        end: frame.right - el.getBoundingClientRect().right,
      };
    });
  const unit = await ends();
  expect(unit.end).toBeCloseTo(unit.start, 0);
  await trailing.evaluate((el) =>
    el.replaceChildren(
      Object.assign(document.createElement("button"), {
        type: "button",
        textContent: "x",
      }),
    ),
  );
  expect((await ends()).end).toBeCloseTo(unit.end - 8, 0);
});

test("an empty ErrorSummary takes no room in a form", async ({ page }) => {
  await open(page, "components-feedback-errorsummary--before-refusal");
  for (const layout of ["flex", "grid", "block"]) {
    const [withOne, without] = await Promise.all(
      ["with", "without"].map((which) =>
        page.getByTestId(`${layout}-${which}-summary`).evaluate((form) => {
          const field = form.querySelector('[data-slot="field-group"]')!;
          return (
            field.getBoundingClientRect().top - form.getBoundingClientRect().top
          );
        }),
      ),
    );
    expect(withOne, layout).toBeCloseTo(without!, 1);
  }
});

test("an ErrorSummary's rows are 44px targets that read as one list", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await open(page, "components-feedback-errorsummary--all-variants");
  const rows = await page
    .locator('[data-slot="error-summary-link"]')
    .evaluateAll((links) =>
      links.map((link) => {
        const box = link.getBoundingClientRect();
        const text = document.createRange();
        text.selectNodeContents(link);
        const lines = text.getBoundingClientRect();
        const line = parseFloat(getComputedStyle(link).lineHeight);
        // The glyphs' box is lower than the line: half the difference each side.
        const rest = (line - (text.getClientRects()[0]?.height ?? line)) / 2;
        return {
          wraps: lines.height > line * 1.5,
          height: box.height,
          above: lines.top - rest - box.top,
          below: box.bottom - lines.bottom - rest,
        };
      }),
    );
  expect(rows.some((row) => row.wraps)).toBe(true);
  expect(rows.some((row) => !row.wraps)).toBe(true);
  for (const row of rows) {
    expect(row.height).toBeGreaterThanOrEqual(44);
    expect(Math.abs(row.above - row.below)).toBeLessThanOrEqual(1);
  }
  await context.close();
});

test("the error mark of a smart field is the plain field's: 16 px, 12 px from the edge", async ({
  page,
}) => {
  await page.goto(
    `${storyUrl("components-fields-fieldgroup--form-rhythm")}&args=says:errors`,
    { waitUntil: "load" },
  );
  const mark = page.locator('.smart-status[data-s="alert"] .smart-alert svg');
  await mark.first().waitFor();
  // The mask's own calendar keeps the edge of a date: the mark is a badge there.
  const marks = await page.evaluate(() =>
    [...document.querySelectorAll('.smart-status[data-s="alert"]')]
      .filter((status) => !status.closest(".smart-trail, [data-status-at]"))
      .map((status) => {
        const svg = status
          .querySelector(".smart-alert svg")!
          .getBoundingClientRect();
        const shell = status
          .closest('[data-slot="smart-shell"]')!
          .getBoundingClientRect();
        return { size: svg.width, inset: shell.right - 1 - svg.right };
      }),
  );
  expect(marks.length).toBeGreaterThan(0);
  for (const { size, inset } of marks) {
    expect(size).toBeCloseTo(16, 0);
    expect(inset).toBeCloseTo(12, 0);
  }
});

for (const width of [390, 1440])
  test(`at ${width} px the error marks of plain, large amount and large date fields end on one line`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const story of [
      "components-fields-fieldgroup--form-rhythm&args=says:errors",
      "components-fields-amountfield--states",
      "components-fields-moneyfield--states-sheet",
      "components-fields-moneyfield--hero-state-matrix",
      "components-fields-datefield--smart-states",
      "components-fields-datefield--states",
    ]) {
      const [id, args] = story.split("&");
      await page.goto(`${storyUrl(id!)}${args ? `&${args}` : ""}`, {
        waitUntil: "load",
      });
      const alert =
        '.smart-shell > .smart-status[data-s="alert"]:last-child .smart-alert svg, [data-slot="hero-invalid-icon"]';
      await page.locator(alert).first().waitFor({ state: "attached" });
      // A mark that has just come shakes: asked until it stands.
      const insets = () =>
        page.locator(alert).evaluateAll((marks) => [
          ...new Set(
            marks.flatMap((mark) => {
              let frame = mark.parentElement;
              while (
                frame &&
                getComputedStyle(frame).borderInlineEndWidth !== "1px"
              )
                frame = frame.parentElement;
              const box = frame!.getBoundingClientRect();
              // Half a phone's column keeps the room for the figure.
              return box.width < 194
                ? []
                : [
                    Math.round(
                      box.right - 1 - mark.getBoundingClientRect().right,
                    ),
                  ];
            }),
          ),
        ]);
      await expect.poll(insets, story).toEqual([12]);
    }
  });

test("a disabled or read-only field shows no example, an empty open one does", async ({
  page,
}) => {
  await open(page, "components-fields-input--states");
  const shown = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLInputElement>("input[placeholder]")].map(
      (el) => ({
        locked: el.disabled || el.readOnly,
        shows: getComputedStyle(el, "::placeholder").opacity !== "0",
      }),
    ),
  );
  expect(shown.some((field) => field.locked)).toBe(true);
  expect(shown.some((field) => !field.locked)).toBe(true);
  for (const { locked, shows } of shown) expect(shows).toBe(!locked);
});

test("a text longer than its field ends in an ellipsis, plain and smart", async ({
  page,
}) => {
  await open(page, "components-fields-input--long-content");
  const fields = page.getByTestId("input-long").locator("input");
  const cut = await fields.evaluateAll((all) =>
    all.map((el) => ({
      long: el.scrollWidth > el.clientWidth,
      end: getComputedStyle(el).textOverflow,
    })),
  );
  expect(cut.filter((field) => field.long).length).toBeGreaterThan(3);
  for (const { end } of cut) expect(end).toBe("ellipsis");

  await open(page, "components-fields-emailfield--playground");
  const smart = page.locator(".smart-shell:not([data-numeric]) .smart-input");
  await smart
    .first()
    .fill("foerderverein.der.grundschule.am.lindenplatz@example.org");
  await smart.first().blur();
  await expect(smart.first()).toHaveCSS("text-overflow", "ellipsis");
});

test("a pinned form footer has no line and no shadow; the form fades into it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await open(page, "components-page-frames-formfooter--sticky");
  const footer = page.locator('[data-testid="form-footer"]').first();
  await expect(footer).toHaveAttribute("data-scrolled", "");
  await expect
    .poll(() =>
      footer.evaluate((el) => getComputedStyle(el, "::before").opacity),
    )
    .toBe("1");
  const look = await footer.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { line: cs.borderTopWidth, shadow: cs.boxShadow };
  });
  expect(look.line).toBe("0px");
  // The layers for a colour of its own and for an overlay's step are there;
  // on a page every one of them is transparent.
  for (const layer of look.shadow.split(/,(?![^(]*\))/))
    expect(layer.trim()).toMatch(/^(none|rgba\(0, 0, 0, 0\) .*)$/);
});

/** Computed grounds in the Grounds story, and two tokens resolved beside them. */
async function grounds(page: Page) {
  return page.evaluate(() => {
    const ground = (el: Element) => getComputedStyle(el).backgroundColor;
    const at = (name: string) => {
      const box = document.querySelector(`[data-ground="${name}"]`)!;
      return {
        amount: ground(
          box.querySelector('[data-slot="amount-field"] .smart-shell')!,
        ),
        date: ground(
          box.querySelector('[data-testid="date-field"] .smart-shell')!,
        ),
        plain: ground(box.querySelector('[data-slot="input"]')!),
      };
    };
    const probe = document.createElement("div");
    document.querySelector('[data-ground="card"]')!.append(probe);
    probe.style.background = "var(--au-field-hero-well)";
    const well = ground(probe);
    probe.remove();
    return {
      page: at("page"),
      card: at("card"),
      tinted: at("tinted"),
      dark: at("dark"),
      well,
    };
  });
}

for (const theme of ["Light", "Dark"] as const) {
  test(`a hero field wears the other fields' ground, and the well on a card, ${theme}`, async ({
    page,
  }) => {
    await page.goto(storyUrl("components-fields-amountfield--grounds", theme), {
      waitUntil: "load",
    });
    await page.locator('[data-ground="tinted"] .smart-shell').first().waitFor();
    const g = await grounds(page);
    // In Dark every field is a step off its surface, so the well is that ground.
    if (theme === "Light") expect(g.well).not.toBe(g.page.plain);
    else expect(g.well).toBe(g.page.plain);
    for (const at of [g.page, g.tinted, g.dark]) {
      expect(at.amount).toBe(at.plain);
      expect(at.date).toBe(at.plain);
    }
    expect(g.card.amount).toBe(g.well);
    expect(g.card.date).toBe(g.well);
    // The Dark scope inside the card really is Dark.
    if (theme === "Light") expect(g.dark.plain).not.toBe(g.card.plain);
  });
}

test("data-aurora-fields in a card turns a hero field with the plain ones, Dark", async ({
  page,
}) => {
  await page.goto(storyUrl("components-fields-amountfield--grounds", "Dark"), {
    waitUntil: "load",
  });
  await page.locator('[data-ground="card"] .smart-shell').first().waitFor();
  const before = await grounds(page);
  await page.evaluate(() => {
    for (const field of document.querySelectorAll('[data-ground="card"] > *'))
      field.setAttribute("data-aurora-fields", "recessed");
  });
  const after = await grounds(page);
  expect(after.card.plain).not.toBe(before.card.plain);
  expect(after.card.amount).toBe(after.card.plain);
  expect(after.card.date).toBe(after.card.plain);
  expect(after.page.amount).toBe(before.page.amount);
});

test("--au-field-hero-surface is the hero fields' colour on the page and on a card", async ({
  page,
}) => {
  await open(page, "components-fields-amountfield--grounds");
  const before = await grounds(page);
  await page.evaluate(() =>
    document.documentElement.style.setProperty(
      "--au-field-hero-surface",
      "rgb(1, 2, 3)",
    ),
  );
  const g = await grounds(page);
  for (const name of ["page", "card", "tinted", "dark"] as const) {
    expect(g[name].amount).toBe("rgb(1, 2, 3)");
    expect(g[name].date).toBe("rgb(1, 2, 3)");
    expect(g[name].plain).toBe(before[name].plain);
  }
});
