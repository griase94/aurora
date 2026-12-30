/**
 * What a phone shows around the page: the ground past the page's end and at
 * the notch, the bars under the safe areas, and the document's theme-color.
 * What the browser's own bars make of it is for a device.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const EDGES = "components-page-frames-appshell--screen-edges";
const slot = (page: Page, name: string) =>
  page.locator(`[data-slot="${name}"]`);

async function open(page: Page, width: number, height = 844, theme = "Light") {
  await page.setViewportSize({ width, height });
  await page.goto(`${storyUrl(EDGES)}&globals=theme:${theme}`, {
    waitUntil: "load",
  });
  await expect(slot(page, "app-shell")).toHaveAttribute(
    "data-canvas",
    width < 640 ? "phone" : "wide",
  );
}

const pick = (page: Page, group: string, value: string) =>
  page
    .getByRole("group", { name: group, exact: true })
    .or(page.getByRole("radiogroup", { name: group, exact: true }))
    .getByText(value, { exact: true })
    .click();

/** The fills as `#rrggbb`, whatever notation the browser computes. */
const fills = (page: Page) =>
  page.evaluate(() => {
    const pen = document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true })!;
    const hex = (color: string) => {
      pen.clearRect(0, 0, 1, 1);
      pen.fillStyle = color;
      pen.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
      return a === 0
        ? "none"
        : `#${[r!, g!, b!].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
    };
    const fill = (el: Element) => hex(getComputedStyle(el).backgroundColor);
    const at = (name: string) => {
      const el = document.querySelector(`[data-slot="${name}"]`);
      return el ? fill(el) : "none";
    };
    const inner = at("app-shell-frame");
    return {
      html: fill(document.documentElement),
      body: fill(document.body),
      ground: inner === "none" ? at("app-shell") : inner,
      bar: at("app-shell-topbar"),
      banner: at("banner"),
      tag: document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
        ?.content,
    };
  });

/** What stands at the window's edges: the bars on a phone and in `tone`, else the ground. */
const outside = async (page: Page, width: number, frame: string) => {
  const seen = await fills(page);
  return width < 640 || frame === "tone" ? seen.bar : seen.ground;
};

for (const width of [390, 744, 1280])
  test(`the window around the frame wears what stands at its edges, Light and Dark: ${width}`, async ({
    page,
  }) => {
    await open(page, width);
    const colours = new Set<string>();
    for (const theme of ["Light", "Dark"]) {
      await pick(page, "Theme", theme);
      for (const frame of ["sheet", "tone", "blend"]) {
        await pick(page, "Frame", frame);
        const agree = async () => {
          const { html, body } = await fills(page);
          const wanted = await outside(page, width, frame);
          return html === wanted && body === wanted;
        };
        await expect.poll(agree, `${frame} ${theme}`).toBe(true);
        colours.add(`${theme} ${(await fills(page)).body}`);
        // The first paint, before the shell has measured itself.
        await slot(page, "app-shell").evaluate((el) => {
          el.dataset["was"] = el.dataset["canvas"];
          el.removeAttribute("data-canvas");
          el.removeAttribute("data-measured");
        });
        const { html, body } = await fills(page);
        await slot(page, "app-shell").evaluate((el) => {
          el.dataset["canvas"] = el.dataset["was"];
          el.dataset["measured"] = "";
        });
        const settled = (await fills(page)).body;
        expect([html, body], `${frame} ${theme}, first`).toEqual([
          settled,
          settled,
        ]);
      }
    }
    // Light and Dark differ, and from a tablet on the sheet's ground from the others.
    expect(colours.size).toBeGreaterThanOrEqual(width < 640 ? 3 : 5);
  });

test("a bar in the app's own colour goes on around a phone's page", async ({
  page,
}) => {
  await open(page, 390);
  const own = await page.addStyleTag({
    content: "html { --au-app-shell-bar-surface: rgb(9, 8, 7); }",
  });
  await expect
    .poll(async () => {
      const { html, body, bar } = await fills(page);
      return [html, body, bar];
    })
    .toEqual(["#090807", "#090807", "#090807"]);
  await own.evaluate((el) => (el as HTMLElement).remove());
});

test("the app's own grounds win, and a theme on body alone keeps html bare", async ({
  page,
}) => {
  await open(page, 744);
  const set = async (content: string) => {
    const tag = await page.addStyleTag({ content });
    const { html, body } = await fills(page);
    await tag.evaluate((el) => (el as HTMLElement).remove());
    return { html, body };
  };
  expect(await set("html { --au-page-ground: rgb(1, 2, 3); }")).toEqual({
    html: "#010203",
    body: "#010203",
  });
  // Outside Tailwind's base layer, which Aurora's come after.
  expect((await set("html { background: rgb(4, 5, 6); }")).html).toBe(
    "#040506",
  );
  expect((await set("body { background: rgb(4, 5, 6); }")).body).toBe(
    "#040506",
  );
  await page.evaluate(() => {
    document.body.dataset["theme"] = "aurora";
    document.body.classList.add("dark");
  });
  await expect.poll(async () => (await fills(page)).html).toBe("none");
  const seen = await fills(page);
  expect(seen.body).toBe(seen.ground);
  expect(seen.body).not.toBe("#ffffff");
});

/** The page's background as an app can have made it, and what body then has. */
const OWN_PAGE = [
  [":root { --color-background: #070809; }", "#070809"],
  ["body { --au-surface: #070809; }", "#070809"],
  // Channels, as older themes write them: no colour by itself.
  [":root { --background: 0 0% 50%; }", "#ffffff"],
] as const;

test("without a shell the page keeps what the app gives it", async ({
  page,
}) => {
  await open(page, 390);
  await slot(page, "app-shell").evaluate((el) => el.remove());
  const bare = await fills(page);
  expect([bare.html, bare.body]).toEqual(["none", "#ffffff"]);
  for (const [css, body] of OWN_PAGE) {
    const tag = await page.addStyleTag({ content: css });
    expect((await fills(page)).body, css).toBe(body);
    await tag.evaluate((el) => (el as HTMLElement).remove());
  }
  await page.addStyleTag({
    content: "@layer base { html { background: rgb(4, 5, 6); } }",
  });
  expect((await fills(page)).html).toBe("#040506");
});

/** The recipe of the upgrade note on the screen's edges; tests/unit/screen-edges-recipe.test.ts holds the two together. */
const WAY_BACK = `:is(body, html:not(:has([data-slot="app-shell"][data-frame="sheet"][data-canvas="wide"][data-scroll="document"]))) { --_page-ground: initial; }`;

test("the way back gives the former colours", async ({ page }) => {
  for (const [width, frame, html] of [
    [744, "sheet", "ground"],
    [744, "tone", "none"],
    [390, "tone", "none"],
  ] as const) {
    await open(page, width);
    await pick(page, "Frame", frame);
    // Where the upgrade command puts it.
    await page.addStyleTag({
      content: `@layer aurora.components { ${WAY_BACK} }`,
    });
    const seen = await fills(page);
    expect(seen.body, `${frame} ${width}`).toBe("#ffffff");
    expect(seen.html, `${frame} ${width}`).toBe(
      html === "ground" ? seen.ground : "none",
    );
    for (const [css, body] of OWN_PAGE) {
      const tag = await page.addStyleTag({ content: css });
      expect((await fills(page)).body, css).toBe(body);
      await tag.evaluate((el) => (el as HTMLElement).remove());
    }
    if (html === "ground") {
      // Only a document that scrolls had it.
      await slot(page, "app-shell").evaluate(
        (el) => (el.dataset["scroll"] = "main"),
      );
      expect((await fills(page)).html).toBe("none");
      continue;
    }
    // A background the app's base layer gives html counts again.
    await page.addStyleTag({
      content: "@layer base { html { background: #040506; } }",
    });
    expect((await fills(page)).html).toBe("#040506");
  }
});

test("a shell in a box leaves the page its own ground and writes no theme-color", async ({
  page,
}) => {
  await open(page, 1280);
  await slot(page, "app-shell").evaluate((el) => (el.style.width = "900px"));
  await expect(slot(page, "app-shell")).not.toHaveAttribute("data-canvas");
  await expect.poll(async () => (await fills(page)).body).toBe("#ffffff");
  // The provider above answers now: with the page's ground.
  await expect.poll(async () => (await fills(page)).tag).toBe("#ffffff");
});

test("the theme-color follows what stands at the upper edge, and the theme at run time", async ({
  page,
}) => {
  await open(page, 744, 1133);
  const says = (part: "bar" | "ground" | "banner") =>
    expect
      .poll(async () => {
        const seen = await fills(page);
        return seen.tag === seen[part] ? part : JSON.stringify(seen);
      })
      .toBe(part);
  await says("bar");
  const light = (await fills(page)).tag;
  await pick(page, "Theme", "Dark");
  await says("bar");
  expect((await fills(page)).tag).not.toBe(light);
  await pick(page, "Theme", "Light");
  await pick(page, "Frame", "tone");
  await says("bar");
  await pick(page, "Theme colour", "ground");
  await says("ground");
  await pick(page, "Theme colour", "none");
  await expect.poll(async () => (await fills(page)).tag).toBeUndefined();
  await pick(page, "Theme colour", "top");
  await pick(page, "Banner", "on");
  await says("banner");
  await pick(page, "Banner", "off");
  await says("bar");
  // A bar that fades to its new colour is read where it arrives.
  await page.addStyleTag({
    content:
      '[data-slot="app-shell-topbar"] { transition: background-color 0.2s linear !important; }',
  });
  await pick(page, "Theme", "Dark");
  await page.waitForTimeout(500);
  await says("bar");
  await pick(page, "Theme", "Light");
  await page.waitForTimeout(500);
  await says("bar");
  // Any look axis counts, an app's own attribute on html included.
  await page.addStyleTag({
    content:
      "html[data-own-look] { --au-app-shell-bar-surface: rgb(20, 40, 60); }",
  });
  await page.evaluate(() =>
    document.documentElement.setAttribute("data-own-look", ""),
  );
  await expect.poll(async () => (await fills(page)).tag).toBe("#14283c");
  await page.evaluate(() =>
    document.documentElement.removeAttribute("data-own-look"),
  );
  await page.waitForTimeout(400);
  await says("bar");
  // Scrolling is no change of the theme.
  const still = (await fills(page)).tag;
  await page.evaluate(() => scrollTo(0, 400));
  await page.waitForTimeout(200);
  expect((await fills(page)).tag).toBe(still);
});

for (const [name, width, height, insets] of [
  ["portrait", 390, 844, { top: 59, bottom: 34, left: 0, right: 0 }],
  ["landscape", 844, 390, { top: 0, bottom: 21, left: 59, right: 59 }],
  ["tablet", 744, 1133, { top: 24, bottom: 20, left: 0, right: 0 }],
] as const)
  test(`the bars reach the screen's edges and pad each safe area once: ${name}`, async ({
    page,
  }) => {
    await open(page, width, height);
    const cdp = await page.context().newCDPSession(page);
    const boxes = () =>
      page.evaluate(() => {
        const box = (name: string) => {
          const el = document.querySelector(`[data-slot="${name}"]`);
          const r = el?.getBoundingClientRect();
          return r && r.height > 0
            ? {
                top: r.top,
                bottom: r.bottom,
                height: r.height,
                left: r.left,
                right: r.right,
              }
            : null;
        };
        /** What a finger or an eye needs: links, buttons, fields and headings on the screen. */
        const parts = [
          ...document.querySelectorAll(
            '[data-slot="app-shell"] :is(a[href], button, input, h1, h2)',
          ),
        ]
          .filter(
            (el) =>
              el.checkVisibility({ opacityProperty: true }) &&
              !el.closest("[inert]") &&
              !el.matches('[data-slot="app-shell-skip-link"]'),
          )
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width > 1 && r.bottom > 0 && r.top < innerHeight);
        /** A list that scrolls in the panel ends under its foot, not at the screen. */
        const scrolls = (el: Element) => {
          for (let up = el.parentElement; up; up = up.parentElement) {
            if (up.matches('[data-slot="app-shell-nav-panel"]')) return false;
            if (
              up.scrollHeight > up.clientHeight + 1 &&
              /auto|scroll/.test(getComputedStyle(up).overflowY)
            )
              return true;
          }
          return false;
        };
        const pinned = [
          ...document.querySelectorAll(
            ':is([data-slot="app-shell-topbar"], [data-slot="app-shell-bottom-bar"], [data-slot="app-shell-nav-panel"]) :is(a[href], button)',
          ),
        ]
          .filter(
            (el) =>
              el.checkVisibility({ opacityProperty: true }) &&
              !el.closest("[inert]") &&
              !scrolls(el),
          )
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width > 1 && r.height > 1);
        return {
          top: box("app-shell-topbar"),
          bottom: box("app-shell-bottom-bar"),
          left: Math.min(...parts.map((r) => r.left)),
          right: innerWidth - Math.max(...parts.map((r) => r.right)),
          first: Math.min(...pinned.map((r) => r.top)),
          last: innerHeight - Math.max(...pinned.map((r) => r.bottom)),
          wide: document.documentElement.scrollWidth - innerWidth,
        };
      });
    const plain = await boxes();
    await cdp.send(
      "Emulation.setSafeAreaInsetsOverride" as never,
      { insets } as never,
    );
    await page.waitForTimeout(300);
    const padded = await boxes();
    expect(padded.top!.top).toBe(0);
    expect(padded.top!.height).toBeCloseTo(plain.top!.height + insets.top, 0);
    expect(padded.first).toBeGreaterThanOrEqual(insets.top);
    expect(padded.last).toBeGreaterThanOrEqual(insets.bottom);
    if (plain.bottom) {
      expect(padded.bottom!.bottom).toBeCloseTo(height, 0);
      expect(padded.bottom!.height).toBeCloseTo(
        plain.bottom.height + insets.bottom,
        0,
      );
    }
    expect(padded.left).toBeGreaterThanOrEqual(insets.left);
    expect(padded.right).toBeGreaterThanOrEqual(insets.right);
    expect(padded.wide).toBeLessThanOrEqual(0);
  });
