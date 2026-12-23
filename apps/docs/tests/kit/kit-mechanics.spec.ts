/**
 * The kit mechanics prove themselves (app#742, mechanics 2.1 and 2.3).
 *
 * KIT_MECHANICS trades a fresh preview per story for a switch in one
 * document, and a fixed quiet window for one taken on need. Each trade is
 * only allowed while it cannot change a verdict, so each of its safety
 * rules has a test here that fails the moment the rule stops holding. These
 * run with or without the flag: they exercise the helpers directly.
 */
import { expect, test, type Browser, type Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { openDocsPage } from "./_helpers/docs-checks";
import { StoryNavigator, type OpenedBy } from "./_helpers/preview";
import { finishWebAnimations, watchSettle } from "./_helpers/settle";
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

/**
 * Wait until the web fonts have loaded and the story's markup stands still
 * across two frames.
 *
 * Some markup depends on text metrics: a md or cta Button with an icon sets
 * `data-wrapped` from a ResizeObserver while its label wraps (button.svelte,
 * `watchWrap`). A fresh load reaches `load` and first content while
 * `document.fonts.status` is still "loading", so its labels are laid out in
 * the fallback face. "Inter Fallback" is `local("Arial")` (tokens'
 * tailwind.css); where Arial is missing the stack ends in a wider system
 * sans, and the gated "Beitrag buchen" in its 11rem figure wraps until Inter
 * arrives. The switched story's document had Inter already, so the two
 * differed by `data-wrapped="lead"` alone (issue 157). After the fonts, a
 * ResizeObserver delivers in the rendering step after the frame's rAF
 * callbacks and Svelte writes the state in a microtask, so the markup read
 * at the second rAF includes what the first frame's layout observed. Repeat
 * until two reads agree with every font face loaded: `fonts.ready` covers
 * only the faces requested so far, and the first look can come before the
 * layout that requests Inter, so it is awaited on every pass and the status
 * checked after the reads.
 */
async function settledMarkup(page: Page): Promise<void> {
  const still = (await page.evaluate(`(async () => {
    const read = () => document.querySelector("#storybook-root").innerHTML;
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    for (let pass = 0; pass < 60; pass += 1) {
      await document.fonts.ready;
      const before = read();
      await frame();
      await frame();
      if (read() === before && document.fonts.status === "loaded") return true;
    }
    return false;
  })()`)) as boolean;
  expect(
    still,
    "the story's markup or its fonts kept changing for 60 frame pairs",
  ).toBe(true);
}

/**
 * Assert two markups equal; on a mismatch, name the first differing offset
 * with context from both sides instead of printing two 18 kB strings, which
 * the CI annotation cuts off before the difference.
 */
function expectSameMarkup(actual: string, expected: string): void {
  if (actual === expected) return;
  let i = 0;
  while (i < actual.length && i < expected.length && actual[i] === expected[i])
    i += 1;
  const around = (s: string) => s.slice(Math.max(0, i - 200), i + 200);
  expect(
    false,
    `markup differs at offset ${i} (lengths ${actual.length} vs ${expected.length})\n` +
      `switched: …${around(actual)}…\nfresh:    …${around(expected)}…`,
  ).toBe(true);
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

  /** Switch from A to B in one document, then load B fresh; compare. */
  async function compareSwitchedWithFresh(
    page: Page,
    browser: Browser,
    prepareFresh?: (fresh: Page) => Promise<void>,
    beforeSettle?: (fresh: Page) => Promise<void>,
  ): Promise<void> {
    const nav = new StoryNavigator(page);
    expect(await nav.show(A!.id, A!.importPath, "Light", "fresh")).toBe(
      "fresh",
    );
    await rendered(page);
    expect(await nav.show(B!.id, B!.importPath, "Light", "fresh")).toBe(
      "channel",
    );
    await rendered(page);
    await settledMarkup(page);
    const switched = await rootMarkup(page);

    const fresh = await browser.newPage();
    try {
      await prepareFresh?.(fresh);
      await fresh.goto(storyUrl(B!.id, "Light"), { waitUntil: "load" });
      await rendered(fresh);
      await beforeSettle?.(fresh);
      await settledMarkup(fresh);
      expectSameMarkup(switched, await rootMarkup(fresh));
    } finally {
      await fresh.close();
    }
  }

  test("a switched story renders what a fresh load of it renders", async ({
    page,
    browser,
  }) => {
    await compareSwitchedWithFresh(page, browser);
  });

  test("the fresh load is compared in the web font, not the fallback", async ({
    page,
    browser,
  }) => {
    // CI's case on any machine (issue 157): Inter arrives late, and until
    // then the buttons are set in a face wide enough to wrap the gated
    // label. size-adjust scales that face only, so once Inter is in, the
    // story lays out as it does everywhere else. Inter is released only
    // after the settle step has started, so the step must keep waiting while
    // the fonts are loading. The other race, a settle that looks before
    // Inter is even requested, is not staged here: the status check in
    // settledMarkup covers it.
    let release!: () => void;
    const inter = new Promise<void>((r) => (release = r));
    await compareSwitchedWithFresh(
      page,
      browser,
      async (fresh) => {
        await fresh.route(/\/inter-[^/]*\.woff2/, async (route) => {
          await inter;
          await route.continue();
        });
        await fresh.addInitScript(`document.addEventListener("DOMContentLoaded", () => {
          const s = document.createElement("style");
          s.textContent = "@font-face { font-family: kit-wide; size-adjust: 140%; " +
            "src: local('DejaVu Sans'), local('Liberation Sans'), local('Arial'), local('Helvetica'), local('Verdana'); } " +
            "[data-slot=button] { font-family: 'Inter Variable', kit-wide !important; }";
          document.head.appendChild(s);
        })`);
      },
      async (fresh) => {
        // The guard is only worth its time while the fallback does wrap.
        await fresh
          .locator('[data-slot=button][data-wrapped="lead"]')
          .first()
          .waitFor({ state: "attached", timeout: 5_000 })
          .catch((cause: unknown) => {
            throw new Error(
              "no button wrapped in the wide fallback: none of its local fonts " +
                "is installed, or the fallback needs widening (see the cause)",
              { cause },
            );
          });
        expect(await fresh.evaluate(`document.fonts.status`)).toBe("loading");
        setTimeout(release, 300);
      },
    );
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

  test("an attribute left on the story root sends the next story to a fresh load", async ({
    page,
  }) => {
    const nav = new StoryNavigator(page);
    await nav.show(A!.id, A!.importPath, "Light", "fresh");
    await rendered(page);
    await page.evaluate(
      `document.querySelector("#storybook-root").setAttribute("aria-hidden", "true")`,
    );
    expect(await nav.show(B!.id, B!.importPath, "Light", "fresh")).toBe(
      "fallback",
    );
    expect(nav.fallbacks.join("\n")).toContain("#storybook-root");
    await rendered(page);
    expect(await page.locator("#storybook-root[aria-hidden]").count()).toBe(0);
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
      await watchSettle(page);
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

  /** Open A, watched, and wait until Storybook's own start-up is over. */
  async function openStill(page: Page): Promise<void> {
    await watchSettle(page);
    await page.goto(storyUrl(A!.id, "Light"), { waitUntil: "load" });
    await rendered(page);
    await expect
      .poll(() => finishWebAnimations(page, true), { timeout: 20_000 })
      .toEqual({ needed: false, late: false, why: null });
  }

  const append = `(() => {
    const el = document.createElement("p");
    el.id = "kit-late";
    el.textContent = "here now";
    document.querySelector("#storybook-root").appendChild(el);
  })()`;
  const request = `fetch("/kit-late").then(() => ${append})`;
  /** Run `act` right after the probe's look number `n`: each look asks for the animations. */
  const afterLook = (n: number, act: string) => `(() => {
    let looks = 0;
    document.getAnimations = () => {
      looks += 1;
      if (looks === ${n}) queueMicrotask(() => { ${act}; });
      return [];
    };
  })()`;

  // A part that is not there yet has no animation to see: a bar that shows
  // after 300 ms of waiting, a dot after 400 ms, a part loaded when it is
  // first needed. axe has to find it on the page.
  for (const [name, act] of [
    ["a timer adds after 300 ms", `setTimeout(() => ${append}, 300)`],
    ["a timer adds after 900 ms", `setTimeout(() => ${append}, 900)`],
    ["waits for a request", request],
    ["asks for a request after the first look", afterLook(1, request)],
  ] as const) {
    test(`settle on need waits for a part that ${name}`, async ({ page }) => {
      await page.route("**/kit-late", async (route) => {
        await new Promise((done) => setTimeout(done, 250));
        await route.fulfill({ body: "ok" });
      });
      await openStill(page);
      await page.evaluate(`void ${act}`);
      await finishWebAnimations(page, true);
      expect(await page.locator("#kit-late").count()).toBe(1);
    });
  }

  test("settle on need takes the full window when the story changed between the two looks", async ({
    page,
  }) => {
    await openStill(page);
    await page.evaluate(afterLook(1, append));
    expect(await finishWebAnimations(page, true)).toMatchObject({
      needed: true,
      why: "change",
    });
  });

  // What the comparison of the two ways relies on: the older way probes too,
  // runs its full window whatever the probe said, and reports a story that
  // was called still and changed all the same.
  test("the full window reports a change after the probe called the story still", async ({
    page,
  }) => {
    await openStill(page);
    await page.evaluate(afterLook(4, append));
    expect(await finishWebAnimations(page, false, true)).toEqual({
      needed: false,
      late: true,
      why: null,
    });
  });

  test("settle on need takes the full window in a document it did not watch", async ({
    page,
  }) => {
    await page.goto(storyUrl(A!.id, "Light"), { waitUntil: "load" });
    await rendered(page);
    expect(await finishWebAnimations(page, true)).toMatchObject({
      needed: true,
      why: "unwatched document",
    });
  });

  test("settle on need skips the quiet window when nothing moves", async ({
    page,
  }) => {
    await openStill(page);
  });

  // Storybook sets a 100 ms and a 5 s timer of its own at the end of every
  // render, and a story can leave one behind. If those counted, no story
  // would ever be still.
  test("settle on need does not wait for Storybook's timers or the last story's", async ({
    page,
  }) => {
    const nav = new StoryNavigator(page);
    await nav.show(A!.id, A!.importPath, "Light", "fresh");
    await rendered(page);
    await page.evaluate(
      `for (let ms = 200; ms < 20_000; ms += 200) setTimeout(() => {}, ms)`,
    );
    expect(await finishWebAnimations(page, true)).toMatchObject({
      why: "timer",
    });
    expect(await nav.show(B!.id, B!.importPath, "Light", "fresh")).toBe(
      "channel",
    );
    await rendered(page);
    // The last story's timers go on for twice as long as this waits.
    await expect
      .poll(() => finishWebAnimations(page, true), { timeout: 10_000 })
      .toEqual({ needed: false, late: false, why: null });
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
