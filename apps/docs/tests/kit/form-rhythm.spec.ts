/**
 * One pitch for every field of a form: the way from a field's frame to the
 * next label is the same whatever the fields say, and what a field says while
 * someone types moves nothing. Only a layout can prove it.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const STORY = "components-fields-fieldgroup--form-rhythm";
const KINDS = "components-fields-fieldgroup--form-rhythm-kinds";
const GROUP = '[data-slot="field-group"]';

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
  expect(gap).toBeGreaterThanOrEqual(12);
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
      return pitch;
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
    [390, "1rem"],
    [767, "1rem"],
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
  // A dense scope starts at tight, whatever stands around it.
  expect(
    await at(
      `<div ${app}><div data-aurora-density="compact"><div data-form class="form-rows"></div></div></div>`,
    ),
  ).toBe("1rem");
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
  for (const [width, px] of [
    [320, 40],
    [390, 40],
    [768, 48],
    [1440, 48],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    expect(await between("auto"), `${width}`).toBeCloseTo(px, 0);
    expect(await between("regular"), `${width}`).toBeCloseTo(64, 0);
    // A column without the class has no gap here; the room under the first
    // section's last field stays, for that field is not the end of the form.
    expect(await between("auto", false), `${width}`).toBeCloseTo(px - 16, 0);
    expect(await between("regular", false), `${width}`).toBeCloseTo(48, 0);
  }
});

test("on the narrowest phone a smart field stands at the pitch of a plain one", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 1000 });
  await open(page, "formRhythm:auto;says:nothing");
  const all = await pitches(page);
  expect(all.length).toBeGreaterThan(3);
  for (const p of all)
    expect(Math.abs(p - 16), all.join(", ")).toBeLessThanOrEqual(1);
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
    if (i === 1) expect(p, all.join(", ")).toBeGreaterThan(16 + 5);
    else expect(Math.abs(p - 16), all.join(", ")).toBeLessThanOrEqual(1);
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
        for (const p of all)
          expect(Math.abs(p - 32), all.join(", ")).toBeLessThanOrEqual(1);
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
      const px = width < 768 ? 16 : 20;
      expect(all.length).toBeGreaterThan(4);
      all.forEach((p, i) => {
        // The second field has a description, which opens its row.
        if (i === 1) expect(p, all.join(", ")).toBeGreaterThan(px + 5);
        else expect(Math.abs(p - px), all.join(", ")).toBeLessThanOrEqual(1);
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
      const ends = await row.evaluate((el) =>
        ['[data-slot="input"]', "button"].map(
          (s) => el.querySelector(s)!.getBoundingClientRect().bottom,
        ),
      );
      expect(ends[0]).toBeCloseTo(ends[1]!, 0);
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
      const px = width < 768 ? 16 : 20;
      // The box is lower than its line of text by what the line is taller.
      expect(gap).toBeGreaterThanOrEqual(px);
      expect(gap).toBeLessThanOrEqual(px + 5);
    });

    for (const [rhythm, px] of [
      ["regular", 32],
      ["roomy", 40],
    ] as const) {
      test(`${rhythm}: ${px} px under every field, whatever it says`, async ({
        page,
      }) => {
        for (const says of ["nothing", "hints", "errors"]) {
          await open(page, `formRhythm:${rhythm};says:${says}`);
          const all = await pitches(page);
          expect(all.length).toBeGreaterThan(3);
          for (const p of all)
            expect(
              Math.abs(p - px),
              `${says}: ${all.join(", ")}`,
            ).toBeLessThanOrEqual(1);
        }
      });
    }

    for (const [rhythm, px] of [
      ["tight", 16],
      ["snug", 20],
    ] as const)
      test(`${rhythm}: ${px} px where a field is silent, a sentence opens its row`, async ({
        page,
      }) => {
        await open(page, `formRhythm:${rhythm};says:nothing`);
        for (const p of await pitches(page))
          expect(Math.abs(p - px)).toBeLessThanOrEqual(1);
        await open(page, `formRhythm:${rhythm};says:errors`);
        const all = await pitches(page);
        expect(
          all.some((p) => Math.abs(p - 32) <= 1),
          all.join(", "),
        ).toBe(true);
        for (const p of all)
          expect(
            Math.min(Math.abs(p - px), Math.abs(p - 32)),
            all.join(", "),
          ).toBeLessThanOrEqual(1);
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
      // The question stands nearer to its own field than to the next label.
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
      expect(label.y - (chipBox.y + chipBox.height)).toBeGreaterThan(
        chipBox.y - (frame.y + frame.height),
      );
    });
  });
}
