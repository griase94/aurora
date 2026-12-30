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

  it("lets the page grow for two frames after a switch where Safari paints strips, and only there", async () => {
    const { body } = document;
    const bar = band("rgb(10, 20, 30)");
    const grown: string[] = [];
    const seen = new MutationObserver(() => grown.push(body.style.paddingBottom));
    seen.observe(body, { attributes: true });
    const turn = async (fill: string) => {
      bar.style.background = fill;
      document.documentElement.classList.toggle("dark");
      await frame();
      await frame();
      await frame();
    };
    try {
      for (const strips of [false, true]) {
        vi.stubGlobal("CSS", { supports: (name: string) => strips && name === "-webkit-touch-callout" });
        body.style.paddingBottom = "4px";
        const release = await claim({ color: "none", bar });
        await frame();
        grown.length = 0;
        // A change that leaves the fills alone asks for nothing.
        await turn(bar.style.background);
        expect(grown).toEqual([]);
        await turn(strips ? "rgb(1, 1, 1)" : "rgb(2, 2, 2)");
        expect(grown.some((value) => value.includes("1px"))).toBe(strips);
        expect(body.style.paddingBottom).toBe("4px");
        release();
        releases = [];
      }
    } finally {
      seen.disconnect();
      vi.unstubAllGlobals();
      body.style.paddingBottom = "";
    }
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
