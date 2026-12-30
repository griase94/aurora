/**
 * The heights of the segmented control, where only a layout can tell: a
 * segment that stands alone is as tall as a button and the track grows round
 * it, in a line the track is as tall as the control beside it, and under a
 * finger the segment itself answers a 44px strip.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const SIZES = "components-choice-segmentedcontrol--sizes";
const VIEW_SWITCH = "components-choice-segmentedcontrol--view-switch";
const GATE = "components-fields-gateline--all-variants";
const LONG_WORDS = "components-choice-segmentedcontrol--long-words";

async function open(page: Page, story: string) {
  await page.goto(storyUrl(story), { waitUntil: "load" });
  await page.locator('[data-indicator="ready"]').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

const coarse = (page: Page) =>
  page.evaluate(() => matchMedia("(pointer: coarse)").matches);

const height = async (part: Locator) =>
  Math.round((await part.boundingBox())!.height);

/** The heights of a track and of its first segment. */
async function heights(track: Locator) {
  return {
    track: await height(track),
    segment: await height(track.locator("[data-state]").first()),
  };
}

const alone = (page: Page) =>
  page.getByRole("radiogroup", { name: "Ansicht, md" });
const inRow = (page: Page) =>
  page.getByRole("radiogroup", { name: "Ansicht, row" });
// At the default size, with nothing but the scope round them: whether the
// scoped height beats the one for standing alone is the cascade's to say.
const scoped = (page: Page) =>
  page.getByRole("radiogroup", { name: "Ansicht, in einer Zeile" });
const scopedTabs = (page: Page) =>
  page.locator('[data-slot="tabs"]').filter({
    has: page.getByRole("tablist", { name: "Reiter, in einer Zeile" }),
  });

const gate = (page: Page) => page.getByRole("radiogroup").first();

test.describe("with a mouse at 1440", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("md alone: segment 40 in a track of 50; row: a track of 40", async ({
    page,
  }) => {
    await open(page, SIZES);
    expect(await coarse(page)).toBe(false);
    expect(await heights(alone(page))).toEqual({ track: 50, segment: 40 });
    expect(await height(inRow(page))).toBe(40);
  });

  test("a row scope makes the track 40, also in a narrow window", async ({
    page,
  }) => {
    for (const width of [1440, 700]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, SIZES);
      expect(await heights(scoped(page)), `at ${width}`).toEqual({
        track: 40,
        segment: 30,
      });
      expect(await height(inRow(page)), `row at ${width}`).toBe(40);
      expect(await height(scopedTabs(page)), `Tabs at ${width}`).toBe(40);
    }
  });

  test("a gate is a segmented control standing alone: 40 in 50", async ({
    page,
  }) => {
    await open(page, GATE);
    expect(await heights(gate(page))).toEqual({ track: 50, segment: 40 });
  });

  test("a view switch above a list: 40 in 50, as wide as its words", async ({
    page,
  }) => {
    await open(page, VIEW_SWITCH);
    const track = page.getByRole("tablist", { name: "Ansicht über der Liste" });
    expect(await heights(track)).toEqual({ track: 50, segment: 40 });
    const column = await page.locator("[data-view-switch]").boundingBox();
    const box = await track.boundingBox();
    expect(box!.width).toBeLessThan(column!.width / 2);
  });
});

test.describe("under a finger at 390", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("md alone: segment 44 in a track of 54; row: a track of 44", async ({
    page,
  }) => {
    await open(page, SIZES);
    expect(await coarse(page)).toBe(true);
    expect(await heights(alone(page))).toEqual({ track: 54, segment: 44 });
    expect(await height(inRow(page))).toBe(44);
    expect(await height(scoped(page))).toBe(44);
    expect(await height(scopedTabs(page))).toBe(44);
  });

  test("row: each segment itself is hit across a 44px strip", async ({
    page,
  }) => {
    await open(page, SIZES);
    const segments = inRow(page).getByRole("radio");
    const count = await segments.count();
    expect(count).toBe(2);
    for (let i = 0; i < count; i++) {
      const hit = await segments.nth(i).evaluate((segment) => {
        segment.scrollIntoView({ block: "center" });
        const box = segment.getBoundingClientRect();
        const x = box.left + box.width / 2;
        const y = box.top + box.height / 2;
        return [-21, 21].map((off) =>
          segment.contains(document.elementFromPoint(x, y + off)),
        );
      });
      expect(hit, `segment ${i}: above, below`).toEqual([true, true]);
    }
  });

  test("a view switch above a list: 44 in 54, the full width", async ({
    page,
  }) => {
    await open(page, VIEW_SWITCH);
    const track = page.getByRole("tablist", { name: "Ansicht über der Liste" });
    expect(await heights(track)).toEqual({ track: 54, segment: 44 });
    const column = await page.locator("[data-view-switch]").boundingBox();
    const box = await track.boundingBox();
    expect(Math.abs(box!.width - column!.width)).toBeLessThan(1);
    // Three words keep to one line.
    const three = page.getByRole("tablist", { name: "Drei Ansichten" });
    expect(await height(three)).toBe(54);
  });

  test("a stretched pair in a card keeps two words on one line", async ({
    page,
  }) => {
    await open(page, GATE);
    expect(await heights(gate(page))).toEqual({ track: 54, segment: 44 });
    const label = page
      .getByRole("radio", { name: "Verzicht begründen" })
      .first()
      .locator('[data-slot="segment-label"]');
    // One line of 14px text is 20px high, two are 40.
    expect(await height(label)).toBeLessThan(24);
  });

  test("a gate with icons never sets a label in two lines, whatever its width", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 844 });
    await open(page, GATE);
    const seen = new Set<string>();
    // From one option in a line, over a row without its icons, to one with them.
    for (let width = 280; width <= 460; width += 6) {
      const gates = await page
        .locator('[data-slot="gate-line"]:has([role="radio"] svg)')
        .evaluateAll((all, w) => {
          const lines = (label: Element) => {
            const words = document.createRange();
            words.selectNodeContents(label);
            return new Set(
              [...words.getClientRects()].map((r) => Math.round(r.top)),
            ).size;
          };
          return all.map((el) => {
            (el as HTMLElement).style.width = `${w}px`;
            const radios = [...el.querySelectorAll('[role="radio"]')];
            const row =
              new Set(radios.map((r) => r.getBoundingClientRect().top)).size ===
              1;
            const icons = radios[0]!.querySelector("svg")!.clientWidth > 0;
            return {
              form: `${row ? "row" : "stack"}${icons ? " with icons" : ""}`,
              most: Math.max(
                ...radios.map((r) =>
                  lines(r.querySelector('[data-slot="segment-label"]')!),
                ),
              ),
            };
          });
        }, width);
      expect(gates.length).toBeGreaterThan(0);
      for (const { form, most } of gates) {
        seen.add(form);
        expect(most, `${form} at ${width}`).toBe(1);
      }
    }
    expect([...seen]).toEqual(
      expect.arrayContaining(["stack", "row", "row with icons"]),
    );
  });

  test("a glyph stands beside its words, on one line and on two", async ({
    page,
  }) => {
    await open(page, LONG_WORDS);
    const track = page.getByRole("radiogroup", { name: "Ansicht mit Zeichen" });
    for (const [width, lines] of [
      [420, 1],
      [256, 2],
    ] as const) {
      const segments = await track.evaluate((el, w) => {
        // The specimen decides the width, not the phone round it.
        el.parentElement!.style.cssText = `width: ${w}px; max-width: none`;
        return [...el.querySelectorAll('[role="radio"]')].map((segment) => {
          const words = document.createRange();
          words.selectNodeContents(
            segment.querySelector('[data-slot="segment-label"]')!,
          );
          const rects = [...words.getClientRects()];
          const left = Math.min(...rects.map((r) => r.left));
          const right = Math.max(...rects.map((r) => r.right));
          const box = segment.getBoundingClientRect();
          const glyph = segment.querySelector("svg")!.getBoundingClientRect();
          return {
            lines: new Set(rects.map((r) => Math.round(r.top))).size,
            gap: left - glyph.right,
            aside: glyph.left - box.left - (box.right - right),
          };
        });
      }, width);
      expect(segments).toHaveLength(2);
      for (const { lines: drawn, gap, aside } of segments) {
        expect(drawn, `at ${width}`).toBe(lines);
        expect(gap, `at ${width}`).toBeGreaterThan(4);
        expect(gap, `at ${width}`).toBeLessThan(14);
        // Glyph and words together stand in the middle of the segment.
        expect(Math.abs(aside), `at ${width}`).toBeLessThan(12);
      }
    }
  });

  test("a long word takes the room its neighbours leave over", async ({
    page,
  }) => {
    await open(page, LONG_WORDS);
    const widths = (name: string) =>
      page
        .getByRole("radiogroup", { name, exact: true })
        .getByRole("radio")
        .evaluateAll((all) =>
          all.map((el) => Math.round(el.getBoundingClientRect().width)),
        );
    // Words that fit an equal share keep it.
    expect(new Set(await widths("Ansicht")).size).toBe(1);
    for (const track of ["Turnus", "Turnus in einer Leiste"]) {
      const [month, quarter, year] = await widths(track);
      expect(quarter, track).toBeGreaterThan(month!);
      expect(month, track).toBeGreaterThanOrEqual(year!);
      for (const name of ["Monatlich", "Vierteljährlich", "Jährlich"])
        expect(
          await height(
            page
              .getByRole("radiogroup", { name: track, exact: true })
              .getByRole("radio", { name, exact: true })
              .locator('[data-slot="segment-label"]'),
          ),
          `${track}: ${name}`,
        ).toBeLessThan(24);
    }
    // Two words of twenty letters have no such room: divided into two lines
    // each, and still inside. The short one beside them stays whole.
    const track = page.getByRole("radiogroup", { name: "Beleg" });
    const label = (name: string) =>
      track.getByRole("radio", { name }).locator('[data-slot="segment-label"]');
    expect(await height(label("Keiner"))).toBeLessThan(24);
    for (const name of ["Zuwendungsbestätigung", "Aufwandsentschädigung"])
      expect(await height(label(name)), name).toBeLessThan(44);
    expect(
      await track.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(0);
    const outside = await track.getByRole("radio").evaluateAll(
      (all) =>
        all.filter((el) => {
          const label = el.querySelector('[data-slot="segment-label"]')!;
          const [a, b] = [el, label].map((e) => e.getBoundingClientRect());
          return b!.left < a!.left - 0.5 || b!.right > a!.right + 0.5;
        }).length,
    );
    expect(outside).toBe(0);
  });

  test("a word that no language rule divides stays whole on the narrowest phone", async ({
    page,
  }) => {
    // A browser without a German dictionary breaks a word anywhere, whatever the rule says.
    await open(page, LONG_WORDS);
    const hyphenates = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.lang = "de";
      probe.textContent = "Zuwendungsbestätigung";
      probe.style.cssText =
        "position:absolute;width:12ch;overflow-wrap:normal;hyphens:auto";
      document.body.append(probe);
      const auto = probe.offsetHeight;
      probe.style.hyphens = "manual";
      const whole = probe.offsetHeight;
      probe.remove();
      return auto > whole;
    });
    if (!hyphenates)
      test.info().annotations.push({
        type: "not checked",
        description:
          "no German dictionary in this browser: where a long word is divided",
      });
    // 288 is a track inside a card at 320; the one in a row of controls has more room beside its labels and no card.
    for (const [width, tracks] of [
      [320, '[role="radiogroup"]'],
      [288, '[role="radiogroup"][aria-label="Turnus"]'],
    ] as const) {
      await page.setViewportSize({ width, height: 844 });
      await open(page, LONG_WORDS);
      const [short, tall] = await page
        .locator(`${tracks} [data-slot="segment-label"]`)
        .evaluateAll((all) => {
          const short = all.filter((el) => el.textContent!.trim().length < 14);
          const tall = short.filter(
            (el) => el.getBoundingClientRect().height > 24,
          );
          return [short.length, tall.map((el) => el.textContent!.trim())];
        });
      expect(short).toBeGreaterThan(1);
      expect(tall, `at ${width}`).toEqual([]);
      // A long word is divided by the language's rules: each line has four
      // letters or more, never "entschädigu", "ng".
      if (!hyphenates) continue;
      const lines = await page
        .locator(`${tracks} [data-slot="segment-label"]`)
        .evaluateAll((all) =>
          all
            .filter((el) => /^\p{L}{14,}$/u.test(el.textContent!.trim()))
            .map((el) => {
              const text = el.firstChild as Text;
              const count = new Map<number, number>();
              for (let i = 0; i < text.length; i++) {
                const letter = document.createRange();
                letter.setStart(text, i);
                letter.setEnd(text, i + 1);
                // The first letter of a line has a second, empty box at the end of the line before.
                const top = Math.round(
                  [...letter.getClientRects()].at(-1)!.top,
                );
                count.set(top, (count.get(top) ?? 0) + 1);
              }
              return Math.min(...count.values());
            }),
        );
      expect(lines.length).toBeGreaterThan(0);
      expect(Math.min(...lines), `at ${width}`).toBeGreaterThanOrEqual(4);
    }
  });
});
