import type { Page } from "@playwright/test";
import { storyUrl, type KitThemeGlobal } from "./story-url";

/**
 * Opens a story and waits until it can be measured: rendered, its own play run
 * through, the web font there. `load` alone comes before the story is on the
 * page, and a measurement then reads nothing.
 */
export async function openStory(
  page: Page,
  id: string,
  theme?: KitThemeGlobal,
): Promise<void> {
  await page.goto(storyUrl(id, theme), { waitUntil: "load" });
  await page.waitForFunction((wanted) => {
    const render = (
      window as {
        __STORYBOOK_PREVIEW__?: {
          currentRender?: { id?: string; phase?: string };
        };
      }
    ).__STORYBOOK_PREVIEW__?.currentRender;
    return (
      render?.id === wanted &&
      ["finished", "errored", "aborted"].includes(render.phase ?? "")
    );
  }, id);
  await page.evaluate(() => document.fonts.ready);
}

/**
 * Lets a story's links go where they point. The preview listens on `window` and
 * takes every press on a link (RouterProvider.svelte): the address never
 * changes, and a `#` target is scrolled to a second time, over what the
 * component did. Call it before the story is opened.
 */
export async function letLinksWork(page: Page): Promise<void> {
  await page.addInitScript(() =>
    document.addEventListener("click", (event) => event.stopPropagation()),
  );
}
