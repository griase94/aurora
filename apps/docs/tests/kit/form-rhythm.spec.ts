/**
 * One pitch for every field of a form: the way from a field's frame to the
 * next label is the same for every kind of field, and what a field says while
 * someone types moves nothing. A hint, there from the start, keeps the
 * container's whole gap below it. Only a layout can prove it.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const FORM_RHYTHMS = ["auto", "dense", "tight", "snug", "regular", "roomy"];

const STORY = "components-fields-fieldgroup--form-rhythm";
const KINDS = "components-fields-fieldgroup--form-rhythm-kinds";
const GROUP = '[data-slot="field-group"]';
/** A field with a one-line hint: 6 px, a text row, the container's gap. */
const HINTED = 6 + 16.8 + 16;
/** The same at 12 px, where the label comes closer too. */
const HINTED_DENSE = 4.8 + 16.8 + 12;

async function open(page: Page, args: string, story = STORY) {
  await page.goto(`${storyUrl(story)}&args=${args}`, { waitUntil: "load" });
  await page.locator(GROUP).first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** Frame to next label, px, for every field that has a row of the form below it. */
const pitches = (page: Page) =>
  page.evaluate(() => {
    const rows = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-slot="field-group"], [data-slot="field"]',
      ),
    ];
    // A group inside the form begins with its legend.
    const legends = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-slot="fieldset"] [data-slot="fieldset"] > [data-slot="fieldset-legend"]',
      ),
    ];
    const labelled = (g: HTMLElement) =>
      g.matches('[data-slot="field-group"]') ||
      !!g.querySelector('[data-slot="field-label"]');
    // A checkbox without a label of its own is a row to keep away from.
    const tops = [...rows, ...legends].map((g) => {
      const r = g.getBoundingClientRect();
      return { left: r.left, top: r.top };
    });
    const fields = rows.filter(labelled).map((g) => {
      const label = g.querySelector("label")!;
      const control = document.getElementById(label.htmlFor)!;
      const frame =
        control.closest<HTMLElement>(
          '[data-slot="smart-shell"], [data-slot="input"], [data-slot="textarea"]',
        ) ?? control;
      return {
        left: g.getBoundingClientRect().left,
        bottom: frame.getBoundingClientRect().bottom,
      };
    });
    return fields.flatMap((f) => {
      const below = tops.filter(
        (n) => n.top > f.bottom && Math.abs(n.left - f.left) < 1,
      );
      return below.length
        ? [Math.min(...below.map((n) => n.top)) - f.bottom]
        : [];
    });
  });

const tops = (page: Page) =>
  page
    .locator(GROUP)
    .evaluateAll((els) =>
      els.map((e) => Math.round(e.getBoundingClientRect().top * 10) / 10),
    );

test("quick picks under a date keep a full gap to the next label", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(storyUrl("components-fields-datefield--quick-picks"), {
    waitUntil: "load",
  });
  const picks = page.locator('[data-slot="date-field-quick"]').first();
  await picks.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const gap = await picks.evaluate((row) => {
    const bottom = Math.max(
      ...[...row.querySelectorAll("button")].map(
        (b) => b.getBoundingClientRect().bottom,
      ),
    );
    const below = [...document.querySelectorAll("label")]
      .map((l) => l.getBoundingClientRect().top)
      .filter((top) => top > bottom);
    return Math.min(...below) - bottom;
  });
  // 12 px, less what a row of text loses to whole device pixels (16.8 px a row).
  expect(gap).toBeGreaterThanOrEqual(11.5);
});

test("the nearest scope names the pitch: a rhythm, a density, a length of the form's own", async ({
  page,
}) => {
  await open(page, "formRhythm:regular;says:nothing");
  const at = (html: string) =>
    page.evaluate((markup) => {
      const host = document.createElement("div");
      host.innerHTML = markup;
      document.body.append(host);
      const form = host.querySelector("[data-form]")!;
      const pitch = getComputedStyle(form)
        .getPropertyValue("--_form-rows")
        .trim();
      host.remove();
      // A minified sheet writes ".625rem".
      return pitch.replace(/^\./, "0.");
    }, html);
  const app =
    'data-aurora-density="comfortable" data-aurora-form-rhythm="snug"';
  const set = 'data-form data-slot="fieldset" data-app-form-rhythm="snug"';
  // Inside the app's root the Fieldset inherits; a length on the way wins.
  expect(await at(`<div ${app}><div ${set}></div></div>`)).toBe("1.25rem");
  expect(
    await at(
      `<div ${app}><form style="--au-form-row-gap: 3rem"><div ${set}></div></form></div>`,
    ),
  ).toBe("3rem");
  // In a popover it stands outside that root, and still follows the app.
  expect(await at(`<div ${set}></div>`)).toBe("1.25rem");
  // A dialog carries both, in the root or outside; a length inside it wins.
  expect(
    await at(`<div ${app}><div ${app}><div ${set}></div></div></div>`),
  ).toBe("1.25rem");
  expect(
    await at(
      `<div ${app}><form style="--au-form-row-gap: 3rem"><div ${set}></div></form></div>`,
    ),
  ).toBe("3rem");
  // A brand names a pitch where the density only starts one.
  expect(
    await at(
      `<style>@layer aurora.tokens { [data-probe] { --au-form-row-gap: 1.75rem } }</style><div data-probe data-aurora-density="comfortable"><div data-form class="form-rows"></div></div>`,
    ),
  ).toBe("1.75rem");
  // A rhythm of its own, and the app's beside a density of its own.
  expect(
    await at(
      `<div ${app}><div ${set} data-aurora-form-rhythm="roomy"></div></div>`,
    ),
  ).toBe("2.5rem");
  expect(
    await at(
      `<div ${app}><div ${set} data-aurora-density="compact"></div></div>`,
    ),
  ).toBe("1.25rem");
  // `auto` follows the screen, named or as what a form starts from.
  for (const [w, px] of [
    [390, "0.75rem"],
    [767, "0.75rem"],
    [768, "1.25rem"],
    [3440, "1.25rem"],
  ] as const) {
    await page.setViewportSize({ width: w, height: 900 });
    for (const scope of [
      'data-aurora-density="comfortable"',
      'data-aurora-density="compact" data-aurora-form-rhythm="auto"',
      'data-aurora-density="touch"',
    ])
      expect(
        await at(`<div ${scope}><div data-form class="form-rows"></div></div>`),
        `${w}: ${scope}`,
      ).toBe(px);
  }
  // In a Dialog or Sheet as on a page on a phone, then closer.
  for (const [w, px] of [
    [390, "0.75rem"],
    [767, "0.75rem"],
    [768, "1rem"],
    [3440, "1rem"],
  ] as const) {
    await page.setViewportSize({ width: w, height: 900 });
    const form = '<div data-form class="form-rows"></div>';
    for (const [over, want] of [
      [`<div data-slot="dialog-content">${form}</div>`, px],
      [`<div data-slot="sheet-content">${form}</div>`, px],
      // Its own density, the app's `auto`, a form's own `auto`.
      [
        `<div data-slot="dialog-content" data-aurora-density="comfortable">${form}</div>`,
        px,
      ],
      [
        `<div data-slot="dialog-content" data-aurora-density="compact" data-aurora-form-rhythm="auto"><div data-form data-slot="fieldset" data-app-form-rhythm="auto"></div></div>`,
        px,
      ],
      [
        `<div data-slot="sheet-content" data-aurora-form-rhythm="snug"><div data-form data-slot="fieldset" data-aurora-form-rhythm="auto"></div></div>`,
        px,
      ],
      [
        `<div data-slot="sheet-content"><div data-aurora-density="touch">${form}</div></div>`,
        px,
      ],
      // A rhythm the app names holds there: the dialog carries it itself.
      [
        `<div data-slot="dialog-content" data-aurora-form-rhythm="snug">${form}</div>`,
        "1.25rem",
      ],
      // Named on the page's element alone it ends at the dialog's own density.
      [
        `<div data-aurora-form-rhythm="regular"><div data-slot="dialog-content" data-aurora-density="comfortable">${form}</div></div>`,
        px,
      ],
      [
        `<div data-slot="dialog-content" data-aurora-form-rhythm="regular"><div data-form data-slot="fieldset" data-app-form-rhythm="regular" data-aurora-density="compact"></div></div>`,
        "2rem",
      ],
      // A length on the form wins.
      [
        `<div data-slot="dialog-content"><div data-form class="form-rows" style="--au-form-row-gap: 3rem"></div></div>`,
        "3rem",
      ],
    ] as const)
      expect(await at(over), `${w}: ${over}`).toBe(want);
  }
  // A compact scope stops at tight, whatever stands around it.
  for (const [w, px] of [
    [390, "0.75rem"],
    [768, "1rem"],
  ] as const) {
    await page.setViewportSize({ width: w, height: 900 });
    expect(
      await at(
        `<div ${app}><div data-aurora-density="compact"><div data-form class="form-rows"></div></div></div>`,
      ),
      `${w}`,
    ).toBe(px);
  }
});

test("two sections of a form come closer with its fields, and stay the larger step", async ({
  page,
}) => {
  await page.goto(storyUrl("components-fields-fieldset--section"), {
    waitUntil: "load",
  });
  const sections = page.locator('[data-slot="fieldset"]');
  await sections.nth(1).waitFor();
  const between = (rhythm: string, rows = true) =>
    page.evaluate(
      ([name, rows]) => {
        const [first, second] = [
          ...document.querySelectorAll<HTMLElement>('[data-slot="fieldset"]'),
        ];
        const form = first!.closest("form")!;
        form.setAttribute("data-aurora-form-rhythm", name);
        form.classList.toggle("form-rows", rows);
        // The frame, not the input inside its border.
        const last = [
          ...first!.querySelectorAll<HTMLElement>('[data-slot="input"]'),
        ].at(-1)!;
        return (
          second!.getBoundingClientRect().top -
          last.getBoundingClientRect().bottom
        );
      },
      [rhythm, rows] as const,
    );
  for (const [width, px, gap] of [
    [320, 32, 12],
    [390, 32, 12],
    [768, 48, 16],
    [1440, 48, 16],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    expect(await between("auto"), `${width}`).toBeCloseTo(px, 0);
    expect(await between("regular"), `${width}`).toBeCloseTo(64, 0);
    // A column without the class has no gap here; the room under the first
    // section's last field stays, for that field is not the end of the form.
    expect(await between("auto", false), `${width}`).toBeCloseTo(px - gap, 0);
    expect(await between("regular", false), `${width}`).toBeCloseTo(48, 0);
  }
});

test("in a dialog a section's heading stands close to its fields, with a line beside it", async ({
  page,
}) => {
  await page.goto(storyUrl("components-fields-fieldset--in-dialog"), {
    waitUntil: "load",
  });
  await page.locator('[data-slot="fieldset"]').nth(1).waitFor();
  await page.evaluate(() => document.fonts.ready);
  const measure = () =>
    page.evaluate(() => {
      const [first, second] = [
        ...document.querySelectorAll<HTMLElement>('[data-slot="fieldset"]'),
      ];
      const heading = second!.querySelector<HTMLElement>(
        '[data-slot="fieldset-heading"]',
      )!;
      const last = [...first!.querySelectorAll('[data-slot="input"]')].at(-1)!;
      const field = second!.querySelector('[data-slot="field"]')!;
      return {
        before:
          second!.getBoundingClientRect().top -
          last.getBoundingClientRect().bottom,
        after:
          field.getBoundingClientRect().top -
          heading.getBoundingClientRect().bottom,
        line: parseFloat(getComputedStyle(heading, "::after").width),
      };
    });
  for (const [width, before, after] of [
    [320, 28, 8],
    [390, 28, 8],
    [700, 32, 12],
    [1440, 32, 12],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    const m = await measure();
    expect(m.before, `${width}`).toBeCloseTo(before, 0);
    expect(m.after, `${width}`).toBeCloseTo(after, 0);
    expect(m.line, `${width}`).toBeGreaterThan(40);
  }
  // Words that wrap take the whole row: no line is left beside them.
  await page
    .locator('[data-slot="fieldset-heading"] > span')
    .nth(1)
    .evaluate((el) => (el.textContent = "Where we send it ".repeat(8)));
  expect((await measure()).line).toBeCloseTo(0, 0);
});

test("a Field.Root beside a FieldGroup stands on its line, label and frame", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(storyUrl("patterns-form--long-form"), { waitUntil: "load" });
  await page.locator(GROUP).first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  // The long form stacks the two; here they share a row, as an app may lay them.
  await page.evaluate(() => {
    const row = document.createElement("div");
    row.className = "form-rows grid gap-x-4 sm:grid-cols-2";
    const [mail, phone] = ["E-Mail", "Telefon"].map(
      (name) =>
        [...document.querySelectorAll("label")]
          .find((l) => l.textContent!.trim().startsWith(name))!
          .closest('[data-slot="field-group"], [data-slot="field"]')!,
    );
    mail!.before(row);
    row.append(mail!, phone!);
  });
  const [mail, phone] = await page.evaluate(() =>
    ["E-Mail", "Telefon"].map((name) => {
      const label = [...document.querySelectorAll("label")].find((l) =>
        l.textContent!.trim().startsWith(name),
      )!;
      const frame = document
        .getElementById(label.htmlFor)!
        .closest('[data-slot="smart-shell"], [data-slot="input"]')!;
      return {
        group: !!label.closest('[data-slot="field-group"]'),
        label: label.firstElementChild!.getBoundingClientRect().top,
        frame: frame.getBoundingClientRect().top,
      };
    }),
  );
  expect([mail!.group, phone!.group]).toEqual([true, false]);
  expect(Math.abs(mail!.label - phone!.label)).toBeLessThan(0.1);
  expect(Math.abs(mail!.frame - phone!.frame)).toBeLessThan(0.1);
});

test("on the narrowest phone a smart field stands at the pitch of a plain one", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 1000 });
  await open(page, "formRhythm:auto;says:nothing");
  const all = await pitches(page);
  expect(all.length).toBeGreaterThan(3);
  for (const p of all)
    expect(Math.abs(p - 12), all.join(", ")).toBeLessThanOrEqual(1);
  // Nor does one that asks for more rows than one keep them empty.
  await page
    .locator("[data-smart-line]")
    .evaluateAll((els) =>
      els.forEach((e) =>
        (e as HTMLElement).style.setProperty("--smart-line-rows", "2.4"),
      ),
    );
  expect(await pitches(page)).toEqual(all);
  // Where the form keeps room for a sentence, a smart field keeps two rows
  // there: its longest sentence, so nothing moves.
  await open(page, "formRhythm:regular;says:nothing");
  expect(Math.max(...(await pitches(page)))).toBeCloseTo(32 + 16.8, 0);
});

test("on the narrowest phone a postcode pair in one column keeps the pitch", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 1200 });
  await open(page, "disabled:!false;formRhythm:auto", KINDS);
  await expect(
    page.locator('[data-slot="postcode-city"][data-narrow]'),
  ).toBeVisible();
  const all = await pitches(page);
  expect(all.length).toBeGreaterThan(5);
  all.forEach((p, i) => {
    // The second field has a description, which opens its row.
    if (i === 1) expect(p, all.join(", ")).toBeGreaterThan(12 + 5);
    else expect(Math.abs(p - 12), all.join(", ")).toBeLessThanOrEqual(1);
  });
});

for (const width of [390, 1440]) {
  test.describe(`a Fieldset with every kind of field, ${width} px`, () => {
    test.use({ viewport: { width, height: 1200 } });

    for (const disabled of [false, true])
      test(`${disabled ? "disabled" : "enabled"}: one pitch, a list stays together`, async ({
        page,
      }) => {
        await open(page, `disabled:!${disabled};formRhythm:regular`, KINDS);
        const all = await pitches(page);
        expect(all.length).toBeGreaterThan(4);
        all.forEach((p, i) =>
          // The second field has a description, which keeps the whole gap.
          expect(
            Math.abs(p - (i === 1 ? HINTED : 32)),
            all.join(", "),
          ).toBeLessThanOrEqual(1),
        );
        const list = await page
          .locator('[data-slot="field"]:has([data-slot="checkbox"])')
          .evaluateAll((els) => els.map((e) => e.getBoundingClientRect()));
        expect(list[1]!.top - list[0]!.bottom).toBeCloseTo(16, 0);
        // What follows the list keeps the form's pitch, a tight row too.
        const row = await page.getByTestId("field-and-button").boundingBox();
        expect(row!.y - list[1]!.bottom).toBeCloseTo(32, 0);
      });

    test("auto: a silent field stands at the screen's pitch, whatever its kind", async ({
      page,
    }) => {
      await open(page, "disabled:!false;formRhythm:auto", KINDS);
      const all = await pitches(page);
      const px = width < 768 ? 12 : 20;
      const hinted = width < 768 ? HINTED_DENSE : HINTED;
      expect(all.length).toBeGreaterThan(4);
      all.forEach((p, i) => {
        // The second field has a description, which opens its row.
        expect(
          Math.abs(p - (i === 1 ? hinted : px)),
          all.join(", "),
        ).toBeLessThanOrEqual(1);
      });
    });

    test("the server's first tag and a late message move nothing", async ({
      page,
    }) => {
      await open(page, "disabled:!false;formRhythm:regular", KINDS);
      const before = await tops(page);
      // The server writes "empty" on a field whose smart field brings a line.
      await page
        .locator(`${GROUP}:has([data-smart-line])`)
        .evaluateAll((els) =>
          els.forEach((e) => e.setAttribute("data-line", "empty")),
        );
      expect(await tops(page)).toEqual(before);
      const since = page
        .locator(GROUP)
        .last()
        .locator("input:not([type=hidden])");
      await since.click();
      await since.pressSequentially("31.02.2026");
      await since.press("Tab");
      await expect(
        page.locator('[data-slot="date-field-error"]'),
      ).toBeVisible();
      expect(await tops(page)).toEqual(before);
    });

    test("a button beside a field ends on the field's line", async ({
      page,
    }) => {
      await open(page, "disabled:!false", KINDS);
      const row = page.getByTestId("field-and-button");
      // At the form's own pitch, and at one closer than the row's `tight`.
      for (const pitch of ["", "0.625rem"]) {
        const ends = await row.evaluate((el, gap) => {
          el.parentElement!.closest<HTMLElement>(
            '[data-slot="fieldset"], .form-rows',
          )!.style.setProperty("--au-form-row-gap", gap);
          return ['[data-slot="input"]', "button"].map(
            (s) => el.querySelector(s)!.getBoundingClientRect().bottom,
          );
        }, pitch);
        expect(ends[0], pitch).toBeCloseTo(ends[1]!, 0);
      }
    });
  });

  test.describe(`${width} px`, () => {
    test.use({ viewport: { width, height: 1000 } });

    test("auto: the box of a checkbox row stands at the pitch, not its padding", async ({
      page,
    }) => {
      await open(page, "formRhythm:auto;says:nothing");
      const gap = await page.evaluate(() => {
        const box = document.querySelector(
          '[data-slot="checkbox-row"] [data-slot="checkbox-box"]',
        )!;
        const frame = document.querySelector('[data-slot="textarea"]')!;
        return (
          box.getBoundingClientRect().top - frame.getBoundingClientRect().bottom
        );
      });
      const px = width < 768 ? 12 : 20;
      // The box is lower than its line of text by what the line is taller.
      expect(gap).toBeGreaterThanOrEqual(px);
      expect(gap).toBeLessThanOrEqual(px + 5);
    });

    for (const [rhythm, px] of [
      ["regular", 32],
      ["roomy", 40],
    ] as const) {
      test(`${rhythm}: ${px} px under every field, an error included; a hint keeps its own gap`, async ({
        page,
      }) => {
        const hinted = Math.max(px, HINTED);
        const at: Record<string, number[]> = {};
        for (const says of ["nothing", "hints", "errors"]) {
          await open(page, `formRhythm:${rhythm};says:${says}`);
          const all = await pitches(page);
          expect(all.length).toBeGreaterThan(3);
          for (const p of all)
            expect(
              Math.min(
                Math.abs(p - px),
                says === "nothing" ? Infinity : Math.abs(p - hinted),
              ),
              `${says}: ${all.join(", ")}`,
            ).toBeLessThanOrEqual(1);
          at[says] = await tops(page);
        }
        // An error stands where the hint stood, or in the room of a silent field.
        at.errors!.forEach((top, i) =>
          expect(Math.abs(top - at.hints![i]!)).toBeLessThanOrEqual(0.6),
        );
      });
    }

    for (const [rhythm, px] of [
      ["dense", 12],
      ["tight", 16],
      ["snug", 20],
    ] as const)
      test(`${rhythm}: ${px} px where a field is silent, a sentence opens its row`, async ({
        page,
      }) => {
        await open(page, `formRhythm:${rhythm};says:nothing`);
        for (const p of await pitches(page))
          expect(Math.abs(p - px)).toBeLessThanOrEqual(1);
        // The same row under a field with a hint and under one without:
        // the way from the sentence to the next label is one.
        const spoken = rhythm === "dense" ? HINTED_DENSE : HINTED;
        await open(page, `formRhythm:${rhythm};says:errors`);
        const all = await pitches(page);
        expect(
          all.filter((p) => Math.abs(p - spoken) <= 1).length,
          all.join(", "),
        ).toBeGreaterThan(1);
        for (const p of all)
          expect(
            Math.min(...[px, spoken].map((x) => Math.abs(p - x))),
            all.join(", "),
          ).toBeLessThanOrEqual(1);
      });

    test("a hint stands nearer to its own field than to the next label", async ({
      page,
    }) => {
      for (const rhythm of FORM_RHYTHMS) {
        await open(page, `formRhythm:${rhythm};says:hints`);
        // The e-mail field (a smart line) and the purpose (a plain one).
        const gaps = await page.evaluate(() => {
          const groups = [
            ...document.querySelectorAll<HTMLElement>(
              '[data-slot="field-group"][data-hint]',
            ),
          ];
          return groups.map((g) => {
            const hint = g
              .querySelector('[data-slot="field-hint"]')!
              .getBoundingClientRect();
            const frame = g
              .querySelector('[data-slot="smart-shell"], [data-slot="input"]')!
              .getBoundingClientRect();
            const below = [...document.querySelectorAll("label")]
              .map((l) => l.getBoundingClientRect())
              .filter((l) => l.top > hint.bottom && l.left <= frame.left + 1);
            return {
              above: hint.top - frame.bottom,
              below: Math.min(...below.map((l) => l.top)) - hint.bottom,
            };
          });
        });
        expect(gaps.length, rhythm).toBe(2);
        for (const g of gaps)
          expect(g.below, `${rhythm}: ${JSON.stringify(gaps)}`).toBeGreaterThan(
            2 * g.above - 1,
          );
      }
    });

    for (const rhythm of ["auto", "dense", "regular"])
      test(`${rhythm}: a question in a hint's place moves nothing`, async ({
        page,
      }) => {
        await open(page, `formRhythm:${rhythm};says:hints`);
        const before = await tops(page);
        const mail = page.locator(GROUP).nth(1);
        const input = mail.locator("input:not([type=hidden])").first();
        await input.click();
        await input.pressSequentially("max@gmial.com", { delay: 20 });
        await input.press("Tab");
        await expect(
          mail.locator("[data-smart-line] [data-smart-chip]").first(),
        ).toBeVisible();
        expect(await tops(page)).toEqual(before);
      });

    test("regular: a question that comes while someone types moves nothing", async ({
      page,
    }) => {
      await open(page, "formRhythm:regular;says:nothing");
      const before = await tops(page);
      const mail = page
        .locator(GROUP)
        .nth(1)
        .locator("input:not([type=hidden])")
        .first();
      await mail.click();
      await mail.pressSequentially("max@gmial.com", { delay: 20 });
      await mail.press("Tab");
      const chip = page
        .locator(GROUP)
        .nth(1)
        .locator("[data-smart-line] [data-smart-chip]")
        .first();
      await expect(chip).toBeVisible();
      expect(await tops(page)).toEqual(before);
      // The pill (2 px inside the chip's box above and below) is no farther
      // from its own field than from the letters of the next label, which
      // stand in the middle of theirs.
      const chipBox = (await chip.boundingBox())!;
      const frame = (await page
        .locator(GROUP)
        .nth(1)
        .locator('[data-slot="smart-shell"]')
        .boundingBox())!;
      const label = (await page
        .locator(GROUP)
        .nth(2)
        .locator("label")
        .boundingBox())!;
      // Capitals of 13 px text: 9.45 px.
      const letters = label.y + (label.height - 9.45) / 2;
      expect(letters - (chipBox.y + chipBox.height - 2)).toBeGreaterThanOrEqual(
        chipBox.y + 2 - (frame.y + frame.height) - 0.75,
      );
    });
  });
}

/** The way from a checkbox row, or a group of them, to what follows it in a form of 32 px. */
const steps = (page: Page, css = "") =>
  page.evaluate((css) => {
    const style = document.createElement("style");
    style.textContent = `@layer aurora.components { ${css} }`;
    document.head.append(style);
    const row = '<div class="checkbox-row" data-slot="checkbox-row">x</div>';
    const before = {
      row,
      group: `<div class="fieldset-group" data-slot="fieldset" data-variant="group">${row}</div>`,
      field: `<div data-slot="field">${row}</div>`,
    };
    const after = {
      text: "<p>x</p>",
      field:
        '<div data-slot="field"><span data-slot="field-label">x</span></div>',
      footer:
        '<div class="mt-(--_footer-gap,1.5rem)" data-slot="form-footer">x</div>',
      pinned: '<div class="form-footer-sticky" data-slot="form-footer">x</div>',
      row,
      hidden: '<input type="hidden">',
    };
    const out: Record<string, number> = {};
    for (const [a, first] of Object.entries(before))
      for (const [b, next] of Object.entries(after)) {
        const form = document.createElement("div");
        form.className = "form-rows";
        form.style.cssText =
          "display:flex;flex-direction:column;--au-form-row-gap:32px;--space-stack:16px";
        form.innerHTML = first + next;
        document.body.append(form);
        const [one, two] = [...form.children].map((el) =>
          el.getBoundingClientRect(),
        );
        out[`${a} > ${b}`] = Math.round(
          b === "hidden"
            ? form.getBoundingClientRect().bottom - one!.bottom
            : two!.top - one!.bottom,
        );
        form.remove();
      }
    style.remove();
    return out;
  }, css);

test("what follows a checkbox row or a group of them stands a pitch away", async ({
  page,
}) => {
  await open(page, "says:nothing");
  // A row lies 8 px in the gap on either side. The footer in the flow brings 12 px of its own.
  expect(await steps(page)).toEqual({
    "row > text": 24,
    "row > field": 24,
    "row > footer": 20,
    "row > pinned": 24,
    "row > row": 0,
    "row > hidden": -8,
    "group > text": 32,
    "group > field": 32,
    "group > footer": 28,
    "group > pinned": 32,
    "group > row": 8,
    "group > hidden": 0,
    "field > text": 32,
    "field > field": 32,
    "field > footer": 28,
    "field > pinned": 32,
    "field > row": 8,
    "field > hidden": 0,
  });
});

test("the kept look of an app takes the step after a group away, and the row out of the gap", async ({
  page,
}) => {
  const note = readFileSync(
    resolve(
      import.meta.dirname,
      "../../../../packages/svelte/upgrade-notes/form-defaults.md",
    ),
    "utf8",
  );
  const entry = JSON.parse(
    /```json aurora-entry\n([\s\S]*?)\n```/.exec(note)![1]!,
  ) as { changes: { was?: string; keep?: { css?: string | string[] } }[] };
  const recipe = entry.changes.find((c) =>
    c.was?.startsWith("A CheckboxRow in a form kept its padding"),
  )!.keep!.css as string[];
  await open(page, "says:nothing");
  expect(await steps(page, recipe.join("\n"))).toMatchObject({
    "row > text": 32,
    "row > field": 32,
    "row > row": 16,
    "group > text": 16,
    "group > field": 16,
  });
});
