/**
 * The brand beside a scope, measured with a coarse pointer: a mark alone is
 * narrower than a finger, so its target reaches over it to both sides, and the
 * controls beside it keep their own.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const SCOPE = "components-page-frames-appshell--scope";

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

for (const own of [false, true])
  for (const navigation of ["auto", "drawer"])
    test(`navigation=${navigation}: ${own ? "a brand of the app's own" : "BrandMark"} is a 44 px target beside a scope, and covers no neighbour`, async ({
      page,
    }) => {
      await page.goto(
        `${storyUrl(SCOPE)}&args=navigation:${navigation};bottomBar:!${navigation === "auto"}`,
        { waitUntil: "load" },
      );
      await expect(page.locator('[data-slot="app-shell"]')).toHaveAttribute(
        "data-measured",
        "",
      );
      const row = page.locator('[data-slot="app-shell-topbar-row"]');
      const home = row.locator('[data-slot="app-shell-home"]');
      if (own)
        await home.evaluate((el) => {
          el.innerHTML =
            '<span class="app-shell-brand" data-slot="app-shell-brand"><span class="app-shell-brand-parts"><svg width="28" height="28" style="flex:none"></svg></span></span>';
        });
      const hits = await row.evaluate((el) => {
        const link = el.querySelector('[data-slot="app-shell-home"]')!;
        const box = link.getBoundingClientRect();
        const x = box.left + box.width / 2;
        const y = box.top + box.height / 2;
        const at = (dx: number) =>
          link.contains(document.elementFromPoint(x + dx, y));
        const whole = (target: Element | null) => {
          if (!target) return null;
          const r = target.getBoundingClientRect();
          if (r.width === 0) return null;
          return [r.left + 1, r.right - 1].every((px) =>
            target.contains(
              document.elementFromPoint(px, r.top + r.height / 2),
            ),
          );
        };
        return {
          drawn: box.width,
          left: at(-21),
          right: at(21),
          menu: whole(el.querySelector('[data-slot="app-shell-menu-button"]')),
          scope: whole(
            el.querySelector('[data-slot="app-shell-scope"] button'),
          ),
        };
      });
      expect(hits.drawn).toBeLessThan(44);
      expect(hits).toMatchObject({
        left: true,
        right: true,
        menu: navigation === "auto" ? null : true,
        scope: true,
      });
    });
