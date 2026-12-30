/**
 * Every smart field's refusal fits its line in the narrowest field it ships
 * in (the Playground cut „… ‚a‘ passt …“ before its
 * „nicht“). The line then clamped a refusal that did not fit its reserved
 * rows, and a clamped refusal can lose its negation. What ships now
 * (`grow`): a sentence that does not fit first takes its
 * short form, and only then grows by the rows it needs. Each field is held
 * at 288px (a 390 phone card less its gutters and padding), a character it
 * refuses is typed, and no line may be clamped or have grown past the rows
 * it holds: at this width every refusal's short form fits.
 *
 * Runs in the desktop `chromium` project at a phone width of its own.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const CASES: { story: string; input: string; keys: string }[] = [
  {
    story: "components-fields-smartfield--playground",
    input: "#smartfield-playground",
    keys: "2026a",
  },
  {
    story: "components-fields-emailfield--playground",
    input: "[data-slot='smart-input']",
    keys: "julia<",
  },
  {
    story: "components-fields-ibanfield--playground",
    input: "[data-slot='smart-input']",
    keys: "DE89a",
  },
  {
    story: "components-fields-moneyfield--playground",
    input: "[data-slot='smart-input']",
    keys: "12a",
  },
  {
    story: "components-fields-datefield--smart-playground",
    input: "[data-slot='smart-input']",
    keys: "15.3.x",
  },
  {
    story: "components-fields-postcodecity--playground",
    input: "input[id$='-postcode']",
    keys: "80a",
  },
];

test.use({ viewport: { width: 390, height: 844 } });

for (const c of CASES) {
  test(`${c.story}: a refusal at 288px is never clamped`, async ({ page }) => {
    await page.goto(storyUrl(c.story), {
      waitUntil: "load",
    });
    const root = page.locator("#storybook-root");
    await root.waitFor();
    await root.evaluate((el) => {
      (el as HTMLElement).style.width = "288px";
    });
    const input = page.locator(c.input).first();
    await input.click();
    await page.keyboard.type(c.keys, { delay: 30 });
    // The refusal shows at once; give the line a frame to measure itself.
    await page.waitForTimeout(250);
    // The refusal is on screen: the check below is about a real sentence.
    await expect(
      page.locator("[data-smart-line]").filter({ hasText: /\S/ }).first(),
    ).toBeVisible();
    // Neither cut (clamped) nor grown past the rows it holds (line-overflow
    // grows a line whose sentence does not fit even in its short form): a
    // refusal at 288px fits the line as it stands.
    const misfits = await page.locator("[data-smart-line]").evaluateAll((els) =>
      els
        .map((e) => {
          const st = (e as HTMLElement).style;
          const rows = Number(st.getPropertyValue("--smart-line-rows") || 1);
          const fit = Number(st.getPropertyValue("--smart-line-fit") || 0);
          return {
            text: e.textContent?.trim() ?? "",
            clamped: e.hasAttribute("data-clamped"),
            rows,
            fit,
          };
        })
        .filter((l) => l.clamped || l.fit > l.rows),
    );
    expect(misfits, "a refusal that does not fit its line").toEqual([]);
  });
}

/**
 * Half a phone column: a date beside a Betrag at 137,
 * 152 and 173 px. A sentence typed and left takes its short form before it
 * grows, so every one of these stands on one row.
 */
const HALF: { field: "max" | "free"; keys: string; what: string }[] = [
  { field: "max", keys: "morgen", what: "a day after the bound" },
  { field: "free", keys: "12.03.2028", what: "a far future year" },
  { field: "free", keys: "12.03.2024", what: "a far past year" },
  { field: "free", keys: "15", what: "only a day" },
  { field: "free", keys: "morgen früh", what: "words it cannot read" },
];

for (const w of [137, 152, 173]) {
  for (const c of HALF) {
    test(`date at ${w}px: ${c.what} fits one row after leave`, async ({
      page,
    }) => {
      await page.goto(
        storyUrl("components-fields-datefield-engine--half-column-lines"),
        {
          waitUntil: "load",
        },
      );
      const input = page.locator(`#hc-${w}-${c.field}`);
      await input.click();
      await page.keyboard.type(c.keys, { delay: 30 });
      // Leave the field (the calendar trigger is inside it, so not Tab).
      await input.evaluate((el) => (el as HTMLInputElement).blur());
      await page.waitForTimeout(500);
      const line = page.locator(
        `[data-smart-line][data-smart-for="hc-${w}-${c.field}"]`,
      );
      await expect(line).toHaveText(/\S/);
      const rows = await line.evaluate((el) => {
        const lh = parseFloat(getComputedStyle(el).lineHeight) || 16.8;
        const cell = [
          ...el.querySelectorAll(".smart-line-cell:not([inert])"),
        ].at(-1);
        // A chip row is one chip tall; a sentence counts its text rows.
        const text = cell?.querySelector<HTMLElement>(
          ".smart-line-text > span",
        );
        if (!text)
          return cell && cell.getBoundingClientRect().height <= 34 ? 1 : 2;
        return Math.round(text.getBoundingClientRect().height / lh);
      });
      expect(rows, (await line.textContent()) ?? "").toBe(1);
      // The chip's lead words („Meintest du") are whole or absent, never „M…".
      const cutLead = await line.evaluate((el) => {
        const lead = el.querySelector<HTMLElement>(
          ".smart-line-cell:not([inert]) .smart-sugg-frame",
        );
        if (!lead || lead.getClientRects().length === 0) return null;
        return lead.scrollWidth > lead.clientWidth + 0.5
          ? lead.textContent
          : null;
      });
      expect(cutLead, "a lead cut by an ellipsis").toBeNull();
    });
  }
}

/**
 * problem-tone q1 (SUGG_LEAD_ON_INVALID): a bare day left under a red
 * field. The lead words wear the shipped choice (ink), and an ancestor's
 * data-sugg-lead shows the other option on the same field (the red rule once
 * matched nothing).
 */
test("a red field's chip-row lead: ink as shipped, critical on request", async ({
  page,
}) => {
  await page.goto(
    storyUrl("components-fields-datefield-engine--half-column-lines"),
    { waitUntil: "load" },
  );
  const input = page.locator(`#hc-173-free`);
  await input.click();
  await page.keyboard.type("15", { delay: 30 });
  await input.evaluate((el) => (el as HTMLInputElement).blur());
  const line = page.locator(`[data-smart-line][data-smart-for="hc-173-free"]`);
  await expect(line).toHaveAttribute("data-tone", "critical");
  const colours = () =>
    line.evaluate((el) => {
      const lead = el.querySelector<HTMLElement>(
        ".smart-line-cell:not([inert]) .smart-sugg-prompt",
      )!;
      const probe = (v: string) => {
        const p = document.createElement("span");
        p.style.color = `var(${v})`;
        el.appendChild(p);
        const c = getComputedStyle(p).color;
        p.remove();
        return c;
      };
      return {
        lead: getComputedStyle(lead).color,
        ink: probe("--ink-700"),
        critical: probe("--sev-critical-text"),
      };
    });
  const a = await colours();
  expect(a.lead).toBe(a.ink);
  await page.evaluate(() =>
    document.body.setAttribute("data-sugg-lead", "critical"),
  );
  const b = await colours();
  expect(b.lead).toBe(b.critical);
  expect(b.critical).not.toBe(b.ink);
});

/**
 * The fit is measured again when what it measured changes under a sentence
 * already on screen: the field's width (rotation,
 * split view, zoom) and text spacing a reader applies after load (WCAG
 * 1.4.12, the way the bookmarklet and reader extensions do it). The refusal
 * is shown first, then the change comes; the sentence must stay whole.
 */
const SPACING =
  "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }";

async function wholeLines(page: import("@playwright/test").Page) {
  // Two frames: the change is seen, then the line measures itself.
  await page.waitForTimeout(300);
  return page.locator("[data-smart-line]").evaluateAll((els) =>
    els
      .map((e) => {
        const span = e.querySelector<HTMLElement>(
          ".smart-line-cell:not([inert]) .smart-line-text > span",
        );
        return {
          text: e.textContent?.trim() ?? "",
          clamped: e.hasAttribute("data-clamped"),
          cut: !!span && span.scrollHeight > span.clientHeight + 1,
        };
      })
      .filter((l) => l.text && (l.clamped || l.cut)),
  );
}

test("a refusal shown wide, then the field narrows to 260px: measured again, never cut", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 844 });
  await page.goto(storyUrl("components-fields-smartfield--playground"), {
    waitUntil: "load",
  });
  const input = page.locator("#smartfield-playground");
  await input.click();
  await page.keyboard.type("2026a", { delay: 30 });
  await page.waitForTimeout(250);
  await page.locator("#storybook-root").evaluate((el) => {
    (el as HTMLElement).style.width = "260px";
  });
  expect(await wholeLines(page), "a refusal cut after a resize").toEqual([]);
});

test("text spacing applied after the refusal shows (WCAG 1.4.12): measured again, never cut", async ({
  page,
}) => {
  await page.goto(storyUrl("components-fields-smartfield--playground"), {
    waitUntil: "load",
  });
  // 330px: the long refusal just fits one row, so the spacing is what pushes it over.
  await page.locator("#storybook-root").evaluate((el) => {
    (el as HTMLElement).style.width = "330px";
  });
  const input = page.locator("#smartfield-playground");
  await input.click();
  await page.keyboard.type("2026a", { delay: 30 });
  await page.waitForTimeout(250);
  await page.evaluate((css) => {
    const s = document.createElement("style");
    s.textContent = css;
    document.head.appendChild(s);
  }, SPACING);
  expect(await wholeLines(page), "a refusal cut after text spacing").toEqual(
    [],
  );
});

/**
 * The postcode's open list covers the line under the Ort: whatever the line
 * holds (the chip row that opened it, or a plain sentence) steps out of
 * sight, never cut mid-word by the popover.
 */
test("postcode: the open list hides the chip row under the Ort", async ({
  page,
}) => {
  await page.goto(storyUrl("components-fields-postcodecity--playground"), {
    waitUntil: "load",
  });
  await page.locator("input[id$='-postcode']").first().click();
  await page.keyboard.type("24594", { delay: 30 });
  // The playground speaks English (its story pins the locale): the chips
  // stand in the group that asks which town.
  await expect(page.getByRole("group", { name: "Which town?" })).toBeVisible();
  await page.locator("input[id$='-city']").first().click();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("listbox")).toBeVisible();
  // Read at once, while a swapped voice may still be fading in: the line is
  // out of sight from the moment the list opens, not once the fade has run
  // (the cell's fade beat the hide and showed 0.36 to 0.71 on CI, 31.10).
  const opacity = await page
    .locator(`[data-smart-line][data-pc-list-open]`)
    .last()
    .evaluate((el) => getComputedStyle(el).opacity);
  expect(opacity).toBe("0");
});

/**
 * The paired date's badge rule is measured, so it must not depend on the
 * load: a late font or the badge's own last answer once moved the status
 * between reloads.
 */
test("the paired date puts its status in the same place on every load", async ({
  page,
}) => {
  const places: string[] = [];
  for (let i = 0; i < 3; i++) {
    await page.goto(storyUrl("components-fields-datefield--pair-fit"), {
      waitUntil: "load",
    });
    // The story mounts after `load` (its module is a chunk of its own), and
    // on a slow runner not within the settle below: wait for the shells, so
    // the 600 ms measure the rule and not the mount (app#716).
    await expect(page.locator("[data-slot=smart-shell]").first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600);
    places.push(
      await page.evaluate(() =>
        [...document.querySelectorAll("[data-slot=smart-shell]")]
          .map((s) => s.getAttribute("data-status-at") ?? "edge")
          .join(","),
      ),
    );
  }
  expect(places[0]).toContain("badge");
  expect(new Set(places).size).toBe(1);
});

/**
 * Every still on a moments sheet settles (`data-still-settled`), and what
 * its line says then is what it keeps: a capture that waits on the marker
 * shows the final sentence, never one on its way.
 */
for (const id of [
  "components-fields-smartfield--moments",
  "components-fields-emailfield--moments",
  "components-fields-moneyfield--moments",
]) {
  test(`${id}: every still settles and its line holds`, async ({ page }) => {
    await page.goto(storyUrl(id), {
      waitUntil: "load",
    });
    await page.waitForFunction(
      () =>
        document.querySelectorAll("[data-smart-still]").length > 0 &&
        document.querySelectorAll(
          "[data-smart-still]:not([data-still-settled])",
        ).length === 0,
      null,
      { timeout: 20_000 },
    );
    const lines = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("[data-smart-still]")].map(
          (s) =>
            [
              ...s.querySelectorAll(
                "[data-smart-line] .smart-line-cell:not([inert])",
              ),
            ]
              .at(-1)
              ?.textContent?.replace(/\s+/g, " ")
              .trim() ?? "",
        ),
      );
    const first = await lines();
    await page.waitForTimeout(1000);
    expect(await lines()).toEqual(first);
  });
}

/**
 * The postcode's one documented zero-shift exception: a submit with half a
 * PLZ and an empty Ort puts two problem sentences beside each other, and the
 * action moves by one text line and its 6 px under the fields, never by a chip
 * row's reserve (it had grown from 17 to 28 px).
 */
test("postcode: a submit with half a PLZ and no Ort moves the action by one text line", async ({
  page,
}) => {
  await page.goto(storyUrl("components-fields-postcodecity--prefilled"), {
    waitUntil: "load",
  });
  await page.waitForSelector("#demo-postcode");
  const submit = page.locator("button[type=submit]").first();
  await page.waitForTimeout(600);
  const before = (await submit.boundingBox())!.y;
  const clear = async (sel: string) => {
    await page.click(sel);
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("Backspace");
  };
  await clear("#demo-city");
  await clear("#demo-postcode");
  await page.keyboard.type("803");
  await page.waitForTimeout(900);
  await clear("#demo-city");
  await submit.click();
  await expect(page.locator(".pc-line-row[data-stacked]")).toBeVisible();
  await page.waitForTimeout(600);
  const moved = (await submit.boundingBox())!.y - before;
  expect(moved).toBeGreaterThan(0);
  expect(moved).toBeLessThanOrEqual(24);
});
