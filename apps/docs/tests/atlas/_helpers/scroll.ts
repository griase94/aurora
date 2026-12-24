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

/** Scrolls the page to `y` and returns once a frame has been drawn there. */
export async function scrollStep(page: Page, y: number): Promise<void> {
  await page.evaluate(
    (yy) =>
      new Promise<void>((drawn) => {
        scrollTo(0, yy);
        // The observers run at the end of the first frame; the second one
        // starts after it.
        requestAnimationFrame(() => requestAnimationFrame(() => drawn()));
      }),
    y,
  );
}
