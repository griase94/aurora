/**
 * The kit mechanics prove themselves (app#742, mechanics 2.1 and 2.3).
 *
 * KIT_MECHANICS trades a fresh preview per story for a switch in one
 * document, and a fixed quiet window for one taken on need. Each trade is
 * only allowed while it cannot change a verdict, so each of its safety
 * rules has a test here that fails the moment the rule stops holding. These
 * run with or without the flag: they exercise the helpers directly.
 */
import { expect, test, type Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { openDocsPage } from "./_helpers/docs-checks";
import { StoryNavigator, type OpenedBy } from "./_helpers/preview";
import { finishWebAnimations } from "./_helpers/settle";
import { storyUrl } from "./_helpers/story-url";

const STATIC_DIR = process.env["KIT_STATIC_DIR"] ?? "storybook-static";

type Entry = { id: string; title: string; type: string; importPath: string };
const ENTRIES = Object.values(
  (
    JSON.parse(readFileSync(resolve(STATIC_DIR, "index.json"), "utf8")) as {
      entries: Record<string, Entry>;
    }
  ).entries,
);

/** Plain stories of one stories file: Button's sizes, states, long labels. */
const BUTTON = ENTRIES.filter(
  (e) => e.type === "story" && e.title === "Components/Actions/Button",
);
const A = BUTTON.find((e) => e.id.endsWith("--sizes"));
const B = BUTTON.find((e) => e.id.endsWith("--states"));
/** One that, unlike `--states`, leaves no live-region announcer behind. */
const C = BUTTON.find((e) => e.id.endsWith("--long-labels"));
/** A story of another stories file. */
const OTHER = ENTRIES.find(
  (e) => e.type === "story" && e.title === "Components/Actions/CloseButton",
);

/** Wait for the story to have rendered something, as openStory does. */
async function rendered(page: Page): Promise<void> {
  await page.waitForFunction(
    `(() => {
      const root = document.querySelector("#storybook-root");
      return document.body.classList.contains("sb-show-errordisplay") || (root && root.childElementCount > 0);
    })()`,
    undefined,
    { timeout: 20_000 },
  );
}

/** What a scan sees of the story: markup without generated ids. */
async function rootMarkup(page: Page): Promise<string> {
  return (
    (await page.evaluate(
      `document.querySelector("#storybook-root").innerHTML`,
    )) as string
  ).replace(/\b(id|for|aria-[a-z]+)="[^"]*"/g, "$1");
}

test.describe("kit mechanics", () => {
  test.beforeAll(() => {
    expect(
      A && B && C && OTHER,
      "the probe stories moved: pick two plain stories of one stories file and one of another",
    ).toBeTruthy();
  });

  test("a switched story renders what a fresh load of it renders", async ({
    page,
    browser,
  }) => {
    const nav = new StoryNavigator(page);
    expect(await nav.show(A!.id, A!.importPath, "Light", "fresh")).toBe(
      "fresh",
    );
    await rendered(page);
    expect(await nav.show(B!.id, B!.importPath, "Light", "fresh")).toBe(
      "channel",
    );
    await rendered(page);
    const switched = await rootMarkup(page);

    const fresh = await browser.newPage();
    await fresh.goto(storyUrl(B!.id, "Light"), { waitUntil: "load" });
    await rendered(fresh);
    expect(switched).toBe(await rootMarkup(fresh));
    await fresh.close();
  });

  test("a leftover on the body sends the next story to a fresh load", async ({
    page,
  }) => {
    const nav = new StoryNavigator(page);
    await nav.show(A!.id, A!.importPath, "Light", "fresh");
    await rendered(page);
    await page.evaluate(`(() => {
      const leak = document.createElement("div");
      leak.id = "kit-leak";
      document.body.appendChild(leak);
    })()`);
    const by: OpenedBy = await nav.show(B!.id, B!.importPath, "Light", "fresh");
    expect(by).toBe("fallback");
    expect(nav.fallbacks.join("\n")).toContain("kit-leak");
    await rendered(page);
    expect(await page.locator("#kit-leak").count()).toBe(0);
  });

  test("an announcer with text in it is a leftover, an empty one is not", async ({
    page,
  }) => {
    const nav = new StoryNavigator(page);
    await nav.show(A!.id, A!.importPath, "Light", "fresh");
    await rendered(page);
    const announce = (text: string) =>
      page.evaluate(`(() => {
        let el = document.querySelector('[data-slot="announcer"]');
        if (!el) {
          el = document.createElement("div");
          el.setAttribute("data-slot", "announcer");
          el.setAttribute("aria-live", "polite");
          document.body.appendChild(el);
        }
        el.textContent = ${JSON.stringify(text)};
      })()`);
    await announce("");
    expect(await nav.show(C!.id, C!.importPath, "Light", "fresh")).toBe(
      "channel",
    );
    await rendered(page);
    await announce("Kopiert");
    expect(await nav.show(A!.id, A!.importPath, "Light", "fresh")).toBe(
      "fallback",
    );
  });

  test("a changed <html> attribute sends the next story to a fresh load", async ({
    page,
  }) => {
    const nav = new StoryNavigator(page);
    await nav.show(A!.id, A!.importPath, "Light", "fresh");
    await rendered(page);
    await page.evaluate(
      `document.documentElement.style.setProperty("color-scheme", "dark")`,
    );
    expect(await nav.show(B!.id, B!.importPath, "Light", "fresh")).toBe(
      "fallback",
    );
    expect(
      await page.evaluate(`document.documentElement.getAttribute("style")`),
    ).toBeNull();
  });

  test("a story of another stories file always gets a fresh load", async ({
    page,
  }) => {
    const nav = new StoryNavigator(page);
    await nav.show(A!.id, A!.importPath, "Light", "fresh");
    await rendered(page);
    expect(await nav.show(OTHER!.id, OTHER!.importPath, "Light", "fresh")).toBe(
      "fresh",
    );
    expect(await nav.show(A!.id, A!.importPath, "Dark", "fresh")).toBe("fresh");
  });

  test("browser storage is replayed at the switch, never inherited", async ({
    page,
  }) => {
    const nav = new StoryNavigator(page);
    await nav.show(A!.id, A!.importPath, "Light", "fresh");
    await rendered(page);
    await page.evaluate(`(() => {
      localStorage.setItem("kit-probe", "left by the previous story");
      sessionStorage.setItem("kit-probe", "left by the previous story");
      document.cookie = "kit-probe=1; path=/";
    })()`);
    expect(await nav.show(C!.id, C!.importPath, "Light", "fresh")).toBe(
      "channel",
    );
    const after = await nav.storage();
    expect(after.local.map(([k]) => k)).not.toContain("kit-probe");
    expect(after.session.map(([k]) => k)).not.toContain("kit-probe");
    expect(after.cookies.map(([k]) => k)).not.toContain("kit-probe");

    // A later pass starts from what an earlier pass left, exactly.
    expect(
      await nav.show(A!.id, A!.importPath, "Light", {
        local: [["kit-probe", "from the Light pass"]],
        session: [],
        cookies: [],
      }),
      nav.fallbacks.join("\n"),
    ).toBe("channel");
    expect(await page.evaluate(`localStorage.getItem("kit-probe")`)).toBe(
      "from the Light pass",
    );
  });

  test("the freeze style is gone before the next story renders", async ({
    page,
  }) => {
    const nav = new StoryNavigator(page);
    await nav.show(A!.id, A!.importPath, "Light", "fresh");
    await rendered(page);
    await page.evaluate(`(() => {
      const style = document.createElement("style");
      style.setAttribute("data-kit-freeze", "");
      style.textContent = "*{transition:none !important}";
      document.head.appendChild(style);
    })()`);
    expect(await nav.show(B!.id, B!.importPath, "Light", "fresh")).toBe(
      "channel",
    );
    expect(await page.locator("style[data-kit-freeze]").count()).toBe(0);
  });

  // The inversion of settle on need: a story whose animation is still
  // running, or starts between the two looks, is settled all the same.
  for (const [name, startAfterMs] of [
    ["an animation running at the first look", 0],
    ["an animation that starts between the two looks", 30],
  ] as const) {
    test(`settle on need still finishes ${name}`, async ({ page }) => {
      await page.goto(storyUrl(A!.id, "Light"), { waitUntil: "load" });
      await rendered(page);
      await page.evaluate(`(() => {
        const el = document.createElement("p");
        el.id = "kit-late";
        el.textContent = "fading in";
        document.querySelector("#storybook-root").appendChild(el);
        const start = () => {
          window.__kitLate = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 20000 });
        };
        if (${startAfterMs} === 0) start(); else setTimeout(start, ${startAfterMs});
      })()`);
      const settle = await finishWebAnimations(page, true);
      expect(settle.needed).toBe(true);
      expect(await page.evaluate(`window.__kitLate.playState`)).toBe(
        "finished",
      );
      expect(
        await page.evaluate(
          `getComputedStyle(document.querySelector("#kit-late")).opacity`,
        ),
      ).toBe("1");
    });
  }

  test("settle on need skips the quiet window when nothing moves", async ({
    page,
  }) => {
    await page.goto(storyUrl(A!.id, "Light"), { waitUntil: "load" });
    await rendered(page);
    const settle = await finishWebAnimations(page, true);
    expect(settle).toEqual({ needed: false, late: false });
  });
});

// docs-pages.spec.ts (KIT_MECHANICS) and the flag-off docs-axe and docs-390
// open every docs page through openDocsPage. A page that cannot render must
// say so at once, in the words of the links check, not as a 40 s wait for
// content that never comes (app#781).
test.describe("a docs page that cannot render says why", () => {
  test.describe.configure({ timeout: 30_000 });

  test("an id the build does not have", async ({ page }) => {
    const started = Date.now();
    await expect(
      openDocsPage(page, "kit-mechanics-probe--no-such-page", "Light"),
    ).rejects.toThrow(
      /docs page kit-mechanics-probe--no-such-page did not render: Couldn't find story matching 'kit-mechanics-probe--no-such-page'/,
    );
    expect(Date.now() - started).toBeLessThan(15_000);
  });

  test("a page whose module throws", async ({ page }) => {
    const docs = ENTRIES.find((e) => e.id === "start-welcome--docs");
    expect(docs, "the probe page moved: pick another docs entry").toBeTruthy();
    // The build's module map names each docs page's chunk: the entry keyed
    // by the page's import path (…/Start.mdx) lazily loads Start-<hash>.js
    // from the same assets directory.
    const assets = resolve(STATIC_DIR, "assets");
    const map = readdirSync(assets)
      .filter((f) => /^iframe-.+\.js$/.test(f))
      .map((f) => readFileSync(resolve(assets, f), "utf8"))
      .join("\n");
    const at = map.indexOf(`"${docs!.importPath}":`);
    const chunk =
      at < 0
        ? undefined
        : /import\(`\.\/([^`]+)`/.exec(map.slice(at, at + 200))?.[1];
    expect(chunk, "the build's module map changed shape").toBeTruthy();
    await page.route(`**/assets/${chunk}`, (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: 'throw new Error("kit-mechanics probe: this page throws");',
      }),
    );
    const started = Date.now();
    await expect(openDocsPage(page, docs!.id, "Light")).rejects.toThrow(
      /docs page start-welcome--docs did not render: .*kit-mechanics probe: this page throws/,
    );
    expect(Date.now() - started).toBeLessThan(15_000);
  });
});
