import type { Page } from "@playwright/test";

/**
 * A visual viewport the software keyboard has shrunk by `height` px, as iOS
 * Safari reports it (the layout viewport keeps its height). Call it before
 * the page loads.
 */
export async function openKeyboard(page: Page, height: number): Promise<void> {
  await page.addInitScript((kb) => {
    const fake = {
      get height() {
        return window.innerHeight - kb;
      },
      get width() {
        return window.innerWidth;
      },
      offsetTop: 0,
      offsetLeft: 0,
      pageTop: 0,
      pageLeft: 0,
      scale: 1,
      onresize: null,
      onscroll: null,
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => true,
    };
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      get: () => fake,
    });
  }, height);
}
