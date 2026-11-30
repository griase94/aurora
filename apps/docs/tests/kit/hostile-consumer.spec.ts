/**
 * The hostile consumer (app#654): Aurora's cascade-layer contract, rendered.
 *
 * The page Foundations/Cascade layers renders the same kit components twice,
 * once plain and once inside [data-hostile-consumer], where the fixture
 * apps/docs/src/lib/kit/foundations/hostile-consumer.css applies an app's legacy base
 * CSS, its generic component classes, its utilities and one unlayered rule.
 * This spec holds the page to the contract (packages/svelte/src/lib/styles/layers.ts):
 *
 *  1. the built Handbuch fixes the layers in the contract's order;
 *  2. every element of every kit specimen computes the same look in both
 *     columns: the consumer's base and components layers cannot reach in;
 *  3. the consumer's utilities beat the kit's own rules;
 *  4. a documented state keeps its look under the same utilities;
 *  5. an unlayered consumer rule beats even a state (the escape hatch).
 *
 * The unit half, tests/unit/kit-cascade-layers.test.ts, reads the sources.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl, type KitThemeGlobal } from "./_helpers/story-url";
import { AURORA_LAYERS } from "../../../../packages/svelte/src/lib/styles/layers";

const PAIRS = "foundations-cascade-layers--hostile-consumer";
const UTILITIES = "foundations-cascade-layers--utilities-and-states";
const THEMES: KitThemeGlobal[] = ["Light", "Dark"];

/** What "the look" is: every property a reset, a theme or a utility sets. */
const LOOK = [
  "color",
  "background-color",
  "background-image",
  ...["top", "right", "bottom", "left"].flatMap((s) => [
    `border-${s}-width`,
    `border-${s}-style`,
    `border-${s}-color`,
    `padding-${s}`,
    `margin-${s}`,
  ]),
  "border-top-left-radius",
  "border-top-right-radius",
  "border-bottom-right-radius",
  "border-bottom-left-radius",
  "box-shadow",
  "outline-style",
  "outline-width",
  "outline-color",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "line-height",
  "letter-spacing",
  "text-transform",
  "text-decoration-line",
  "text-decoration-style",
  "list-style-type",
  "display",
  "opacity",
  "width",
  "height",
] as const;

/** A state's look: what a utility on the element could otherwise repaint. */
const STATE_LOOK = [
  "color",
  "background-color",
  "background-image",
  "border-top-color",
  "box-shadow",
  "opacity",
] as const;

async function open(page: Page, id: string, theme: KitThemeGlobal) {
  await page.goto(storyUrl(id, theme), { waitUntil: "load" });
  await page.locator("[data-fixture-pairs]").waitFor();
  await expect(
    page.locator('style[data-fixture="hostile-consumer"]').first(),
  ).toBeAttached();
  await page.evaluate(async () => {
    await document.fonts.ready;
    // Settle every entrance: the comparison reads resting styles.
    for (const a of document.getAnimations()) {
      try {
        if (a.effect?.getComputedTiming().iterations === Infinity) a.cancel();
        else a.finish();
      } catch {
        a.cancel();
      }
    }
  });
}

test.use({ viewport: { width: 1280, height: 900 } });

test("the built Handbuch fixes the cascade layers in the contract's order", async ({
  page,
}) => {
  await open(page, PAIRS, "Light");
  const order = await page.evaluate(() => {
    const seen: string[] = [];
    const add = (name: string) => {
      const parts = name.split(".");
      for (let i = 1; i <= parts.length; i++) {
        const n = parts.slice(0, i).join(".");
        if (!seen.includes(n)) seen.push(n);
      }
    };
    const walk = (rules: CSSRuleList, prefix: string) => {
      for (const r of Array.from(rules)) {
        if (r instanceof CSSLayerStatementRule)
          for (const n of r.nameList) add(prefix + n);
        else if (r instanceof CSSLayerBlockRule) {
          add(prefix + r.name);
          walk(r.cssRules, `${prefix}${r.name}.`);
        } else if ("cssRules" in r && !(r instanceof CSSKeyframesRule)) {
          walk((r as CSSGroupingRule).cssRules, prefix);
        }
      }
    };
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        walk(sheet.cssRules, "");
      } catch {
        // A cross-origin sheet cannot be read; the kit ships none.
      }
    }
    return seen;
  });
  const expected = AURORA_LAYERS.flatMap((l) =>
    l === "aurora.tokens" ? ["aurora", l] : [l],
  );
  // Tailwind names nested layers of its own nowhere; anything past the
  // contract would be a layer someone added without the statement.
  expect(order).toEqual(expected);
});

for (const theme of THEMES) {
  test(`${theme}: every kit specimen keeps its look under the consumer's base and component CSS`, async ({
    page,
  }) => {
    await open(page, PAIRS, theme);

    // The fixture is live: the consumer's own button took its base rules.
    const control = await page.evaluate(() => {
      const font = (col: string) =>
        getComputedStyle(
          document.querySelector(
            `[data-column-head="${col}"] [data-control] button`,
          )!,
        ).fontFamily;
      return { plain: font("plain"), hostile: font("hostile") };
    });
    expect(control.hostile).toContain("Georgia");
    expect(control.plain).not.toContain("Georgia");

    const leaks = await page.evaluate(
      (props) => {
        const out: string[] = [];
        const plain = document.querySelector('[data-column="plain"]')!;
        const hostile = document.querySelector('[data-column="hostile"]')!;
        const names = [
          ...plain.querySelectorAll<HTMLElement>("[data-specimen]"),
        ].map((el) => el.dataset["specimen"]!);
        for (const name of names) {
          const a = plain.querySelector(`[data-specimen="${name}"]`)!;
          const b = hostile.querySelector(`[data-specimen="${name}"]`)!;
          const ea = [a, ...a.querySelectorAll("*")];
          const eb = [b, ...b.querySelectorAll("*")];
          if (ea.length !== eb.length) {
            out.push(
              `${name}: ${ea.length} elements plain, ${eb.length} hostile`,
            );
            continue;
          }
          ea.forEach((x, i) => {
            const y = eb[i]!;
            for (const pseudo of [null, "::before", "::after"] as const) {
              const sa = getComputedStyle(x, pseudo);
              const sb = getComputedStyle(y, pseudo);
              if (pseudo && sa.content === "none" && sb.content === "none")
                continue;
              for (const p of props) {
                const va = sa.getPropertyValue(p);
                const vb = sb.getPropertyValue(p);
                if (va !== vb) {
                  const tag = `${x.tagName.toLowerCase()}${x.getAttribute("data-slot") ? `[data-slot=${x.getAttribute("data-slot")}]` : ""}${pseudo ?? ""}`;
                  out.push(`${name} › ${tag} #${i}: ${p} ${va} → ${vb}`);
                }
              }
            }
          });
        }
        return { names, out };
      },
      LOOK as unknown as string[],
    );
    expect(
      leaks.names.length,
      "the page renders its specimens",
    ).toBeGreaterThan(10);
    expect(leaks.out).toEqual([]);
  });

  test(`${theme}: the consumer's utilities beat the kit, the states keep theirs, unlayered beats both`, async ({
    page,
  }) => {
    await open(page, UTILITIES, theme);
    const read = (col: string, sel: string, props: readonly string[]) =>
      page.evaluate(
        ({ col, sel, props }) =>
          [
            ...document
              .querySelector(`[data-column="${col}"]`)!
              .querySelectorAll(sel),
          ].map((el) => {
            const s = getComputedStyle(el);
            return Object.fromEntries(
              props.map((p) => [p, s.getPropertyValue(p)]),
            );
          }),
        { col, sel, props },
      );

    // 3. Utilities win: the act and the paper take the consumer's look.
    const [act, sheet] = await read(
      "hostile",
      '[data-expect="utility"], [data-testid="cl-doc-sheet"]',
      ["background-color", "border-top-left-radius", "padding-top"],
    );
    expect(act).toMatchObject({
      "background-color": "rgb(0, 100, 0)",
      "border-top-left-radius": "0px",
    });
    expect(sheet).toEqual({
      "background-color": "rgb(210, 245, 210)",
      "border-top-left-radius": "0px",
      "padding-top": "2px",
    });
    // A descendant utility reaches a part the kit draws itself: the
    // Highlight's match drops to the consumer's weight (app#805: its scoped
    // style was unlayered and beat every utility).
    const [plainMark] = await read(
      "plain",
      '[data-specimen="utility-wins-descendant"] mark',
      ["font-weight"],
    );
    const [hostileMark] = await read(
      "hostile",
      '[data-specimen="utility-wins-descendant"] mark',
      ["font-weight"],
    );
    expect(plainMark).toEqual({ "font-weight": "600" });
    expect(hostileMark).toEqual({ "font-weight": "400" });

    // 4. The states hold: gated, disabled and invalid read as in the plain column.
    const plainStates = await read(
      "plain",
      '[data-expect="state"]',
      STATE_LOOK,
    );
    const hostileStates = await read(
      "hostile",
      '[data-expect="state"]',
      STATE_LOOK,
    );
    expect(hostileStates.length).toBe(3);
    expect(hostileStates).toEqual(plainStates);

    // 5. The escape hatch: an unlayered rule repaints even the gated look.
    const [hatch] = await read("hostile", '[data-expect="unlayered"]', [
      "background-color",
    ]);
    const [gated] = await read("plain", '[data-expect="unlayered"]', [
      "background-color",
    ]);
    expect(hatch!["background-color"]).toBe("rgb(0, 70, 160)");
    expect(gated!["background-color"]).not.toBe("rgb(0, 70, 160)");
  });
}
