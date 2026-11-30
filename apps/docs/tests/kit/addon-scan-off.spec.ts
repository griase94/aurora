/**
 * Under test, the a11y addon scans nothing on its own (app#586).
 *
 * The addon runs a full-document axe scan after every story render in story
 * mode. No spec reads it, and on a 2-vCPU CI runner it was the load behind
 * the kit-build flakes: a second axe run per story, one more in every Stage
 * frame. storyUrl() and frameUrl() open both in the addon's manual mode; this
 * proves the built preview honours it, which a URL string alone cannot.
 */
import { expect, test, type Frame, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

/** The a11y global as the preview's store holds it, in one document. */
const manualIn = (target: Page | Frame) =>
  target.evaluate(`(() => {
    const preview = window.__STORYBOOK_PREVIEW__;
    const store = preview && (preview.storyStoreValue || preview.storyStore);
    const globals = store && store.userGlobals && store.userGlobals.globals;
    return globals && globals.a11y ? globals.a11y.manual : "no a11y global";
  })()`);

test("a story and its Stage frames open with the addon in manual mode", async ({
  page,
}) => {
  // An Overview story: a Stage (apps/docs/src/lib/kit/handbuch). It opens on
  // the specimen inline, with no second preview; a width of 390 asks for a
  // frame of that width, which is the second document this test inspects.
  await page.goto(storyUrl("components-actions-button--overview", "Light"), {
    waitUntil: "load",
  });
  await expect(page.locator("[data-kit-stage-inline]")).toBeVisible();
  expect(await page.locator('iframe[src^="iframe.html?"]').count()).toBe(0);
  await page.getByRole("button", { name: "390", exact: true }).click();
  const frame = page.frameLocator('iframe[src^="iframe.html?"]').first();
  await expect(frame.locator("#storybook-root > *").first()).toBeAttached({
    timeout: 20_000,
  });

  expect(await manualIn(page)).toBe(true);
  const frames = page
    .frames()
    .filter((f) => f !== page.mainFrame() && f.url().includes("kit-bare=1"));
  expect(frames.length).toBeGreaterThan(0);
  for (const f of frames) expect(await manualIn(f)).toBe(true);
});
