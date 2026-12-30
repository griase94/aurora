// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { claimThemeColor, type ThemeColorClaim } from "./theme-color.js";

const tags = () => [...document.head.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((m) => m.content);
const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));

let releases: (() => void)[] = [];
const claim = async (value: ThemeColorClaim, last = false) => {
  const release = claimThemeColor(() => value, last);
  releases.push(release);
  await frame();
  return release;
};

/** A band 1000 px wide with a fill. */
function band(fill: string, height = 56): HTMLElement {
  const el = document.body.appendChild(document.createElement("div"));
  el.style.background = fill;
  el.getBoundingClientRect = () => ({ top: 0, width: 1000, height }) as DOMRect;
  return el;
}

function appTag(content: string, mark = false) {
  const meta = document.head.appendChild(document.createElement("meta"));
  meta.name = "theme-color";
  meta.content = content;
  if (mark) meta.dataset.aurora = "";
}

beforeEach(() => {
  document.head.replaceChildren();
  document.body.replaceChildren();
  document.body.style.background = "rgb(255, 255, 255)";
});
afterEach(async () => {
  for (const release of releases.splice(0)) release();
  await frame();
});

describe("the page's theme-color", () => {
  it("is the fill at the upper edge, the ground where nothing stands there, and goes with its claim", async () => {
    const release = await claim({ color: undefined, band: band("rgb(1, 2, 3)", 0), bar: band("rgb(10, 20, 30)") });
    expect(tags()).toEqual(["#0a141e"]);
    release();
    releases = [];
    await frame();
    expect(tags()).toEqual([]);
    await claim({ color: undefined });
    expect(tags()).toEqual(["#ffffff"]);
  });

  it("keeps its tag while an effect lets go and asks again", async () => {
    const value = { color: undefined, bar: band("rgb(1, 2, 3)") };
    const release = await claim(value);
    release();
    expect(tags()).toEqual(["#010203"]);
    await claim(value);
    expect(tags()).toEqual(["#010203"]);
  });

  it("follows a part that fills the band, not a mark in its corner", async () => {
    const wrap = band("transparent");
    // A line for screen readers may stand before it.
    wrap.append(document.createElement("span"));
    const inner = wrap.appendChild(band("rgb(200, 0, 0)"));
    const mark = inner.appendChild(band("rgb(0, 0, 200)"));
    mark.getBoundingClientRect = () => ({ top: 0, width: 24, height: 24 }) as DOMRect;
    await claim({ color: "top", band: wrap });
    expect(tags()).toEqual(["#c80000"]);
  });

  it("follows the ground and a colour by name, and writes nothing for none", async () => {
    const bar = band("rgb(10, 20, 30)");
    await claim({ color: "ground", bar, ground: [null, band("rgb(5, 6, 7)")] });
    expect(tags()).toEqual(["#050607"]);
    await claim({ color: "rgb(9, 9, 9)", bar });
    expect(tags()).toEqual(["#090909"]);
    await claim({ color: "none", bar });
    expect(tags()).toEqual([]);
    await claim({ color: "no colour", bar });
    expect(tags()).toEqual([]);
  });

  it("follows a switch of the theme", async () => {
    const bar = band("rgb(10, 20, 30)");
    await claim({ color: undefined, bar });
    bar.style.background = "rgb(40, 50, 60)";
    document.documentElement.classList.toggle("dark");
    await frame();
    expect(tags()).toEqual(["#28323c"]);
    document.documentElement.classList.toggle("dark");
  });

  describe("where Safari paints strips at the screen's edges", () => {
    /** The sheets that let the page grow and stand now. */
    const standing = () => document.adoptedStyleSheets.length;
    const strips = (yes: boolean) => vi.stubGlobal("CSS", { supports: (name: string) => yes && name === "-webkit-touch-callout" });
    /** How often a change lets the page grow within three frames: counted, because each growth is gone two frames later. */
    const growths = async (change: () => void) => {
      const made = vi.spyOn(CSSStyleSheet.prototype, "replaceSync");
      change();
      await frame();
      await frame();
      const count = made.mock.calls.length;
      return { count, made };
    };
    const paint = (el: HTMLElement, fill: string) => () => {
      el.style.background = fill;
      document.documentElement.classList.toggle("dark");
    };
    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
      document.documentElement.classList.remove("dark");
    });

    it("lets the page grow for two frames after a change of the fills, and leaves body's own style alone", async () => {
      strips(true);
      const bar = band("rgb(10, 20, 30)");
      const own = document.body.getAttribute("style");
      await claim({ color: "none", bar });
      expect((await growths(paint(bar, "rgb(10, 20, 30)"))).count).toBe(0);
      const { count, made } = await growths(paint(bar, "rgb(1, 1, 1)"));
      expect(count).toBeGreaterThanOrEqual(1);
      await vi.waitFor(() => expect(standing()).toBe(0));
      expect(document.body.getAttribute("style")).toBe(own);
      // Once more when a fade or a view transition is over.
      await vi.waitFor(() => expect(made).toHaveBeenCalledTimes(2), { timeout: 5000 });
      await vi.waitFor(() => expect(standing()).toBe(0));
    });

    it("does so too when the claim asks again in the same moment, as a new mode of the provider makes it", async () => {
      strips(true);
      const bar = band("rgb(10, 20, 30)");
      const release = await claim({ color: undefined, bar });
      const { count } = await growths(() => {
        release();
        paint(bar, "rgb(1, 1, 1)")();
        releases = [claimThemeColor(() => ({ color: undefined, bar }))];
      });
      expect(count).toBeGreaterThanOrEqual(1);
    });

    it("does nothing in another browser", async () => {
      strips(false);
      const bar = band("rgb(10, 20, 30)");
      await claim({ color: undefined, bar });
      expect((await growths(paint(bar, "rgb(1, 1, 1)"))).count).toBe(0);
    });
  });

  it("follows a band that changes its look at the same height", async () => {
    const wrap = band("transparent");
    const inner = wrap.appendChild(band("rgb(200, 0, 0)"));
    await claim({ color: undefined, band: wrap });
    inner.setAttribute("data-tone", "critical");
    inner.style.background = "rgb(1, 1, 1)";
    await frame();
    expect(tags()).toEqual(["#010101"]);
  });

  it("leaves an app's own tag in force until the app names a colour", async () => {
    appTag("#123456");
    const bar = band("rgb(10, 20, 30)");
    await claim({ color: undefined, bar });
    expect(tags()).toEqual(["#123456"]);
    await claim({ color: "top", bar });
    expect(tags()).toEqual(["#0a141e", "#123456"]);
  });

  it("goes before the tags marked for the first paint, also when they come later", async () => {
    appTag("#ffffff", true);
    await claim({ color: undefined, bar: band("rgb(10, 20, 30)") });
    expect(tags()).toEqual(["#0a141e", "#ffffff"]);
    document.head.prepend(...document.head.querySelectorAll('meta[data-aurora=""]'));
    await frame();
    expect(tags()).toEqual(["#0a141e", "#ffffff"]);
  });

  it("has one writer: the latest shell, and the provider where there is none", async () => {
    const release = await claim({ color: undefined, bar: band("rgb(10, 20, 30)") });
    await claim({ color: "rgb(9, 9, 9)" }, true);
    expect(tags()).toEqual(["#0a141e"]);
    release();
    await frame();
    expect(tags()).toEqual(["#090909"]);
  });
});
