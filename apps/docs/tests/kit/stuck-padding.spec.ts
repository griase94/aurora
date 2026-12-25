/**
 * `use:stuck` in a scroll container with top padding: a sticky `top` counts from
 * inside the padding, so the mark has to as well. Else the head stands pinned
 * without its fade until the padding has scrolled by.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const STACK = "foundations-pinned-regions--stack";
const IN_BOX = "components-data-display-listhead--in-scrolling-box";
const TRAILS = "components-data-display-entityrow--phone-other-trails";

/** Scrolls by 2 px a step: where the head begins to pin, and where it is marked. */
const pinAndMark = (page: Page, head: string) =>
  page.evaluate(async (query) => {
    const node = document.querySelector<HTMLElement>(query)!;
    const scroller = node.closest<HTMLElement>("[data-padded]")!;
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    const settle = async () => {
      for (let i = 0; i < 3; i++) await frame();
    };
    // The action reads its edge again when the window changes its size.
    window.dispatchEvent(new Event("resize"));
    await settle();
    let pinned = -1;
    let before = node.getBoundingClientRect().top;
    const marked = () => node.hasAttribute("data-stuck");
    const early = marked();
    for (let y = 2; y <= 240; y += 2) {
      scroller.scrollTop = y;
      await settle();
      const top = node.getBoundingClientRect().top;
      if (pinned < 0 && before - top < 1.5) pinned = y - 2;
      before = top;
      if (marked()) return { early, pinned, marked: y };
    }
    return { early, pinned, marked: -1 };
  }, head);

for (const padding of [24, 40]) {
  for (const top of [0, -24]) {
    test(`a head with top ${top} in a scroller padded by ${padding} px is marked when it pins`, async ({
      page,
    }) => {
      await page.goto(storyUrl(STACK), { waitUntil: "load" });
      await page.locator("[data-scroller]").evaluate(
        (el: HTMLElement, [pad, own]) => {
          el.setAttribute("data-padded", "");
          el.style.paddingTop = `${pad}px`;
          const head = el.querySelector<HTMLElement>('[data-bar="title"]')!;
          head.style.top = `${own}px`;
          const space = document.createElement("div");
          space.style.height = "120px";
          el.prepend(space);
        },
        [padding, top] as const,
      );
      const read = await pinAndMark(page, '[data-bar="title"]');
      expect(read.early).toBe(false);
      expect(read.pinned).toBeGreaterThan(0);
      expect(read.marked - read.pinned).toBeGreaterThanOrEqual(0);
      expect(read.marked - read.pinned).toBeLessThanOrEqual(2);
    });
  }

  test(`the column head of a list in a scroller padded by ${padding} px is marked when it pins`, async ({
    page,
  }) => {
    await page.goto(storyUrl(TRAILS), { waitUntil: "load" });
    const list = page.getByTestId("trails-headed");
    await list.waitFor();
    await list.evaluate((el, pad) => {
      const box = document.createElement("div");
      box.setAttribute("data-padded", "");
      box.style.cssText = `width:900px;height:200px;overflow-y:auto;padding-top:${pad}px`;
      const space = document.createElement("div");
      space.style.height = "60px";
      const rest = document.createElement("div");
      rest.style.height = "600px";
      el.replaceWith(box);
      box.append(space, el, rest);
    }, padding);
    // A narrow list draws no column head.
    await expect(
      page.locator('[data-slot="entity-list-header"]'),
    ).toBeVisible();
    const read = await pinAndMark(page, '[data-slot="entity-list-header"]');
    expect(read.early).toBe(false);
    expect(read.pinned).toBeGreaterThan(0);
    expect(read.marked - read.pinned).toBeGreaterThanOrEqual(0);
    expect(read.marked - read.pinned).toBeLessThanOrEqual(2);
  });

  test(`a list head on a phone in a box padded by ${padding} px is marked when it pins`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(storyUrl(IN_BOX), { waitUntil: "load" });
    const bar = page.locator('[data-slot="list-head-bar"]');
    await bar.waitFor();
    await page.getByTestId("scrolling-box").evaluate((el, pad) => {
      el.setAttribute("data-padded", "");
      el.style.paddingTop = `${pad}px`;
      const space = document.createElement("div");
      space.style.height = "60px";
      el.prepend(space);
    }, padding);
    const read = await pinAndMark(page, '[data-slot="list-head-bar"]');
    expect(read.early).toBe(false);
    expect(read.pinned).toBeGreaterThan(0);
    expect(read.marked - read.pinned).toBeGreaterThanOrEqual(0);
    expect(read.marked - read.pinned).toBeLessThanOrEqual(2);
  });
}
