/**
 * What the fixture specs read off a page: the cascade-layer order the page's
 * stylesheets establish, and "the look" of every kit element on it.
 */
import type { Page } from "@playwright/test";

/** Every property a reset, a theme or a utility sets (as apps/docs/tests/kit/hostile-consumer.spec.ts). */
export const LOOK = [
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

/** The properties a brand does not touch: geometry and type. */
export const SHAPE = LOOK.filter(
  (p) =>
    !/color|background|shadow/.test(p) &&
    // A brand's ring colour lives in outline-color; its width does not.
    p !== "outline-color",
);

/** Opens a fixture and waits until its fonts and entrance motion settle. */
export async function openFixture(page: Page, url = "/") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url, { waitUntil: "load" });
  await page.locator("[data-specimens]").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** Opens the specimens' Dialog and waits for it to stand still. */
export async function openDialog(page: Page) {
  await page.locator('[data-specimen="open-dialog"]').first().click();
  const dialog = page.locator('[data-specimen="dialog"]');
  await dialog.waitFor();
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== "running"),
  );
  return dialog;
}

/**
 * The layer order the page's stylesheets establish: a layer's place is its
 * first mention, as a statement or as a block, sublayers by their full name.
 */
export function layerOrder(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const order: string[] = [];
    const add = (name: string) => {
      const parts = name.split(".");
      for (let i = 1; i <= parts.length; i++) {
        const n = parts.slice(0, i).join(".");
        if (!order.includes(n)) order.push(n);
      }
    };
    const walk = (rules: CSSRuleList, prefix: string) => {
      for (const rule of Array.from(rules)) {
        if (rule instanceof CSSLayerStatementRule)
          for (const n of rule.nameList) add(prefix + n);
        else if (rule instanceof CSSLayerBlockRule) {
          add(prefix + rule.name);
          walk(rule.cssRules, `${prefix}${rule.name}.`);
        } else if ("cssRules" in rule)
          walk((rule as CSSGroupingRule).cssRules, prefix);
      }
    };
    for (const sheet of Array.from(document.styleSheets))
      walk(sheet.cssRules, "");
    return order;
  });
}

/**
 * The look of every kit element under `root` (a `[data-slot]` element and
 * everything it renders), keyed by a path that is the same on every page
 * that renders the same specimens: the specimen and the element's index
 * in it.
 */
export function kitLook(
  page: Page,
  root: string,
  props: readonly string[] = LOOK,
): Promise<Record<string, Record<string, string>>> {
  return page.evaluate(
    ({ root, props }) => {
      const out: Record<string, Record<string, string>> = {};
      for (const scope of Array.from(document.querySelectorAll(root))) {
        const els = Array.from(
          scope.querySelectorAll<HTMLElement>("[data-slot], [data-slot] *"),
        );
        if (scope.matches("[data-slot]")) els.unshift(scope as HTMLElement);
        const key =
          scope.getAttribute("data-specimen") ??
          scope.getAttribute("data-specimens") ??
          root;
        els.forEach((el, i) => {
          const cs = getComputedStyle(el);
          const tag = `${key} ${i} ${el.tagName.toLowerCase()}${el.getAttribute("data-slot") ? `[${el.getAttribute("data-slot")}]` : ""}`;
          out[tag] = Object.fromEntries(
            props.map((p) => [p, cs.getPropertyValue(p)]),
          );
        });
      }
      return out;
    },
    { root, props },
  );
}

/** One element's computed values. */
export function styleOf(
  page: Page,
  selector: string,
  props: readonly string[],
): Promise<Record<string, string>> {
  return page
    .locator(selector)
    .first()
    .evaluate((el, props) => {
      const cs = getComputedStyle(el);
      return Object.fromEntries(props.map((p) => [p, cs.getPropertyValue(p)]));
    }, props);
}
