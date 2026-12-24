/**
 * The second half of the press that opens a modal surface, with real input: a
 * double tap on a button at the bottom of a phone, where the docked dialog
 * puts its act, leaves the question open and unanswered; a double click on
 * the opener does not close the dialog again through the scrim; an Enter held
 * down does not press the button that took the focus; a tap on a button of a
 * dialog that still rises presses nothing, one on the page behind it closes
 * it, and one at the edge of a button in the last few pixels presses that
 * button.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const CONFIRM = "components-overlays-confirmdialog--playground";
const DIALOG = "components-overlays-dialog--playground";
const SHEET = "components-overlays-sheet--playground";
const SURFACE = '[data-slot="dialog-content"]';

/** What the page notes of each press. */
interface Taps {
  taps: { at: number; act: boolean }[];
}

/** Hold the dialog's rise where `from` to `to` px of it are left. */
function holdRise(page: Page, from: number, to: number): Promise<number> {
  return page.locator(SURFACE).evaluate(
    (el, [near, far]) => {
      const rise = el
        .getAnimations()
        .find((a) => (a as CSSTransition).transitionProperty === "translate")!;
      rise.pause();
      const total = Number(rise.effect!.getComputedTiming().duration);
      const rest = () => el.getBoundingClientRect().bottom - innerHeight;
      for (let part = 0.1; part < 1; part += 0.005) {
        rise.currentTime = total * part;
        if (rest() <= far!) break;
      }
      if (rest() < near!) throw new Error("The rise was not held in time");
      return rest();
    },
    [from, to],
  );
}
/** Let the held dialog arrive; its arrival is seen a frame later. */
function arrive(page: Page): Promise<void> {
  return page.locator(SURFACE).evaluate(async (el) => {
    el.getAnimations().forEach((a) => a.finish());
    for (let i = 0; i < 2; i++)
      await new Promise((next) => requestAnimationFrame(next));
  });
}

async function open(
  page: Page,
  story: string,
  // Without the travel the surface is in place as soon as it is there.
  reducedMotion: "reduce" | "no-preference" = "reduce",
) {
  await page.emulateMedia({ reducedMotion });
  await page.goto(storyUrl(story), { waitUntil: "load" });
  await page.locator("#storybook-root button").first().waitFor();
}

test.describe("with a finger", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("a double tap opens the question and does not answer it", async ({
    page,
  }) => {
    await open(page, CONFIRM);
    const opener = page.getByRole("button", { name: "Delete invoice…" });
    const surface = page.locator(SURFACE);
    const act = page.getByTestId("confirm-dialog-confirm");
    await opener.tap();
    const box = (await act.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.keyboard.press("Escape");
    await expect(surface).toHaveCount(0);

    // The opener where a phone keeps its buttons: under the act to come.
    await opener.evaluate(
      (el, [left, top]) =>
        el.setAttribute(
          "style",
          `position:fixed;left:${left}px;top:${top}px;translate:-50% -50%`,
        ),
      [x, y],
    );
    await page.evaluate(() => {
      const w = window as unknown as Taps;
      w.taps = [];
      document.addEventListener(
        "pointerdown",
        (e) => {
          const act = (e.target as Element).closest(
            '[data-testid="confirm-dialog-confirm"]',
          );
          w.taps.push({ at: performance.now(), act: act !== null });
        },
        true,
      );
    });
    const doubleTap = async () => {
      await page.waitForTimeout(600);
      await page.touchscreen.tap(x, y);
      await surface.waitFor();
      await page.touchscreen.tap(x, y);
      return page.evaluate(() => {
        const [first, second] = (window as unknown as Taps).taps.splice(0);
        return { gap: second.at - first.at, act: second.act };
      });
    };
    let hit = await doubleTap();
    // On a busy machine the second tap may come later than a double tap's
    // does: the question goes and the gesture is made again.
    for (let i = 0; i < 3 && hit.gap > 450; i++) {
      await expect(async () => {
        if (await surface.count()) await page.keyboard.press("Escape");
        expect(await surface.count()).toBe(0);
      }).toPass();
      hit = await doubleTap();
    }
    expect(hit.gap).toBeLessThan(450);
    expect(hit.act).toBe(true);
    // Past the first second, in which a third tap at this place still belongs
    // to the opening press.
    await page.waitForTimeout(1100);
    await expect(surface).toBeVisible();
    await expect(surface).not.toHaveAttribute("data-pending");

    // One tap, once the question has been read, answers it.
    await page.touchscreen.tap(x, y);
    await expect(surface).toHaveAttribute("data-pending");
  });

  test("a dialog that still rises takes no tap; once in place it does", async ({
    page,
  }) => {
    await open(page, CONFIRM, "no-preference");
    // Slow enough to hold it on its way.
    await page.addStyleTag({
      content: `${SURFACE} { transition-duration: 20s !important }`,
    });
    await page.getByRole("button", { name: "Delete invoice…" }).tap();
    const surface = page.locator(SURFACE);
    await surface.waitFor({ state: "attached" });
    // Under way, with its buttons already in sight.
    await holdRise(page, 9, 40);
    const back = surface.locator('[data-slot="dialog-footer"] button').first();
    const tapBack = async () => {
      const box = (await back.boundingBox())!;
      expect(box.y + box.height / 2).toBeLessThan(844);
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    };
    // Past the first second, so that only its travel can refuse the tap.
    await page.waitForTimeout(1100);
    await tapBack();
    await page.waitForTimeout(400);
    await expect(surface).toHaveAttribute("data-state", "open");

    await arrive(page);
    await tapBack();
    await expect(surface).toHaveAttribute("data-state", "closed");
  });

  test("a tap on the page behind closes a dialog that still rises, one where it comes to rest does not", async ({
    page,
  }) => {
    // Not the question, which no press outside ever closes.
    await open(page, DIALOG, "no-preference");
    await page.addStyleTag({
      content: `${SURFACE} { transition-duration: 20s !important }`,
    });
    await page.getByRole("button", { name: "Create customer" }).tap();
    const surface = page.locator(SURFACE);
    await surface.waitFor({ state: "attached" });
    const left = await holdRise(page, 9, 40);
    // Another place than the opener's, which a second tap would go on from.
    const top = (await surface.boundingBox())!.y;
    await page.touchscreen.tap(195, top - left / 2);
    await page.waitForTimeout(400);
    await expect(surface).toHaveAttribute("data-state", "open");
    await page.touchscreen.tap(195, 20);
    await expect(surface).toHaveAttribute("data-state", "closed");
  });

  test("a tap at the edge of a button counts while the dialog moves its last pixels", async ({
    page,
  }) => {
    await open(page, CONFIRM, "no-preference");
    await page.addStyleTag({
      content: `${SURFACE} { transition-duration: 20s !important }`,
    });
    await page.getByRole("button", { name: "Delete invoice…" }).tap();
    const surface = page.locator(SURFACE);
    await surface.waitFor({ state: "attached" });
    // More of the way than the finger is inside the button's edge.
    expect(await holdRise(page, 4, 7)).toBeGreaterThan(2);
    // Past the opening press.
    await page.waitForTimeout(1100);
    const back = surface.locator('[data-slot="dialog-footer"] button').first();
    const box = (await back.boundingBox())!;
    const spot = { x: box.x + box.width / 2, y: box.y + box.height - 2 };
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [spot],
    });
    await arrive(page);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect(surface).toHaveAttribute("data-state", "closed");
  });
});

for (const [part, story, opener, slot] of [
  ["dialog", DIALOG, "Create customer", SURFACE],
  ["sheet", SHEET, "Filter", '[data-slot="sheet-content"]'],
] as const)
  test(`a double click on the opener leaves the ${part} open; the scrim closes it later`, async ({
    page,
  }) => {
    await open(page, story);
    const surface = page.locator(slot);
    const box = (await page
      .getByRole("button", { name: opener, exact: true })
      .boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down({ clickCount: 1 });
    await page.mouse.up({ clickCount: 1 });
    await surface.waitFor();
    // The surface listens for presses outside a moment after it opened.
    await page.waitForTimeout(100);
    await page.mouse.down({ clickCount: 2 });
    await page.mouse.up({ clickCount: 2 });
    await page.waitForTimeout(400);
    await expect(surface).toBeVisible();

    await page.mouse.down({ clickCount: 1 });
    await page.mouse.up({ clickCount: 1 });
    await expect(surface).toHaveCount(0);
  });

test("an Enter held down opens the question and presses nothing in it", async ({
  page,
}) => {
  await open(page, CONFIRM);
  const surface = page.locator(SURFACE);
  await page.getByRole("button", { name: "Delete invoice…" }).focus();
  await page.keyboard.down("Enter");
  // The way back has the focus, so a repeat would press it.
  await expect(surface.locator("button:focus")).toHaveCount(1);
  for (let i = 0; i < 3; i++) await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await page.waitForTimeout(300);
  await expect(surface).toBeVisible();

  await page.keyboard.press("Enter");
  await expect(surface).toHaveCount(0);
});
