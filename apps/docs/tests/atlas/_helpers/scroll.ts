/**
 * A step of a walk over the wall, for the specs that need every tile loaded.
 *
 * A tile learns that it is near the viewport when a frame is drawn
 * (IntersectionObserver), so a walk that only waits a fixed time between its
 * steps can leave tiles behind: a busy runner drew no frame for 1.5 s while
 * ten steps went by, and the six tiles passed in between were never asked to
 * load.
 */
import type { Page } from "@playwright/test";

/** Returns once a frame has been drawn: after a step by the mouse wheel. */
export async function drawn(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        // The observers run at the end of the first frame; the second one
        // starts after it.
        requestAnimationFrame(() => requestAnimationFrame(() => done()));
      }),
  );
}

/** Scrolls the page to `y` and returns once a frame has been drawn there. */
export async function scrollStep(page: Page, y: number): Promise<void> {
  await page.evaluate((yy) => scrollTo(0, yy), y);
  await drawn(page);
}

/** The page's height now: a wall grows while a walk loads its tiles, so read it at every step. */
export const pageHeight = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollHeight);
