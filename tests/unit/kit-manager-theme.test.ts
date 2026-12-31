// @vitest-environment node
/**
 * The Handbook's chrome is the Atlas's sibling: its colours
 * are the token file's, the selected sidebar row reads at AA in both modes,
 * the dark sidebar is never lighter than the page, and its Atlas links name
 * a page the Atlas serves (looked up in kit-atlas.json).
 */
import { renderModeBlocks } from "@aurora/tokens/generate";
import { TOKENS } from "@aurora/tokens/tokens";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { DARK, LIGHT } from "../../apps/docs/.storybook/theme";
import {
  atlasBase,
  atlasHref,
} from "../../apps/docs/src/lib/kit/handbuch/links";
import { atlasPages } from "../../apps/docs/scripts/atlas-pages";
import { ensureKitGen } from "./helpers/ensure-kit-gen";

const REPO = resolve(__dirname, "..", "..");
// The token list as two plain mode blocks: the stylesheet itself writes a
// colour once, as light-dark(light, dark).
const css = renderModeBlocks(TOKENS);
const darkStart = css.indexOf('[data-theme="aurora"].dark {');
const LIGHT_CSS = css.slice(0, darkStart);
const DARK_CSS = css.slice(darkStart);

/** The first value of a custom property in a block. */
function token(block: string, name: string): string {
  const m = new RegExp(`${name}:\\s*([^;]+);`).exec(block);
  if (!m?.[1]) throw new Error(`no ${name}`);
  return m[1].trim();
}

const toLinear = (c: number) =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
/** oklch(L C H) → #rrggbb (CSS Color 4 matrices). */
function hex(value: string): string {
  const m = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(value);
  if (!m) return value.toLowerCase();
  const [L, C, H] = m.slice(1).map(Number) as [number, number, number];
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s,
  ];
  return (
    "#" +
    rgb
      .map((v) =>
        Math.round(Math.min(1, Math.max(0, toLinear(v))) * 255)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

function luminance(h: string): number {
  const c = [1, 3, 5]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

describe("the Handbook manager theme", () => {
  it("reads every Light colour off the token file", () => {
    expect(LIGHT.ground).toBe(token(LIGHT_CSS, "--background"));
    expect(LIGHT.secondary).toBe(token(LIGHT_CSS, "--au-surface-sunken"));
    expect(LIGHT.ink900).toBe(token(LIGHT_CSS, "--ink-900"));
    expect(LIGHT.ink700).toBe(token(LIGHT_CSS, "--ink-700"));
    expect(LIGHT.ink500).toBe(token(LIGHT_CSS, "--ink-500"));
    expect(LIGHT.primaryText).toBe(token(LIGHT_CSS, "--primary-text"));
    expect(LIGHT.brand).toBe(token(LIGHT_CSS, "--brand-vivid"));
    expect(LIGHT.hairline).toBe(token(LIGHT_CSS, "--hairline"));
  });

  it("reads every Dark colour off the token file", () => {
    expect(DARK.ground).toBe(hex(token(DARK_CSS, "--background")));
    expect(DARK.card).toBe(hex(token(DARK_CSS, "--card")));
    expect(DARK.secondary).toBe(hex(token(DARK_CSS, "--au-surface-sunken")));
    expect(DARK.ink900).toBe(hex(token(DARK_CSS, "--ink-900")));
    expect(DARK.ink700).toBe(hex(token(DARK_CSS, "--ink-700")));
    expect(DARK.ink500).toBe(hex(token(DARK_CSS, "--ink-500")));
    expect(DARK.primaryText).toBe(token(DARK_CSS, "--primary-text"));
    expect(DARK.hairline).toBe(token(DARK_CSS, "--hairline"));
  });

  it("the selected sidebar row reads at AA in both modes", () => {
    for (const t of [LIGHT, DARK]) {
      expect(contrast(t.ink900, t.secondary)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.ink700, t.ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.ink500, t.ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.primaryText, t.ground)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("the theme gives the selected row no pink ground and the dark chrome no lighter slab", () => {
    const manager = readFileSync(
      resolve(REPO, "apps/docs/.storybook/manager.ts"),
      "utf8",
    );
    expect(manager).toMatch(
      /\.sidebar-item\[data-selected="true"\]:hover \{\s*background: \$\{t\.secondary\}/,
    );
    // Hover is the lighter half, and only under a hovering pointer: on touch a
    // tapped row would keep it and read as a second selection.
    expect(manager).toMatch(
      /@media \(hover: hover\) \{\s*\$\{p\} \.sidebar-item:hover \{ background: color-mix\(in oklab, \$\{t\.secondary\} 55%/,
    );
    const theme = readFileSync(
      resolve(REPO, "apps/docs/.storybook/theme.ts"),
      "utf8",
    );
    expect(theme).toMatch(/appBg: DARK\.ground/);
  });
});

describe("Atlas links from the Handbook", () => {
  it("know where the Atlas is, and that a lone Handbook has none", () => {
    expect(atlasBase("/handbook/")).toBe("/");
    expect(atlasBase("/preview/handbook/")).toBe("/preview/");
    expect(atlasBase("/")).toBeNull();
    expect(atlasHref("list-head", "/handbook/")).toBe("/#/c/list-head");
    expect(atlasHref(undefined, "/handbook/")).toBe("/");
    expect(atlasHref("button", "/")).toBeNull();
  });

  it("link only a page the Atlas has, by the Atlas's own id", () => {
    ensureKitGen(REPO);
    const rows = JSON.parse(
      readFileSync(
        resolve(REPO, "apps/docs/src/lib/kit/generated/kit-components.json"),
        "utf8",
      ),
    ) as { slug: string; title: string | null; source: string | null }[];
    const { pages, ids } = atlasPages(REPO, rows);
    // Every linked id is a page of the Atlas's index.
    for (const [title, id] of Object.entries(pages))
      expect(ids, `${title} -> #/c/${id}`).toContain(id);
    // The cases that led to "Nothing on show here": the Atlas calls Sonner
    // `toaster`; Facet bodies and a concept page have no page of their own.
    expect(pages["Components/Feedback/Toast"]).toBe("toaster");
    expect(
      pages["Components/Data display/List query/Facet bodies"],
    ).toBeUndefined();
    expect(
      pages["Components/Data display/List query/Overview"],
    ).toBeUndefined();
    // A pattern is not a component: no Atlas page, no link.
    expect(Object.keys(pages).filter((t) => t.startsWith("Patterns/"))).toEqual(
      [],
    );
    // Every Handbook component with an Atlas page is a Components title.
    expect(Object.keys(pages).length).toBeGreaterThan(60);
  });
});

describe("the Atlas link in the toolbar", () => {
  const manager = readFileSync(
    resolve(REPO, "apps/docs/.storybook/manager.ts"),
    "utf8",
  );

  it("drops the arrow and the long label below 600px, so a story view at 390 fits", () => {
    expect(manager).toMatch(
      /max-width: 600px\) \{ \.aurora-atlas-long, \.aurora-atlas-arrow \{ display: none;/,
    );
    expect(manager).toMatch(/className: "aurora-atlas-arrow"/);
  });

  it("reaches a 44px target under a coarse pointer", () => {
    expect(manager).toMatch(
      /pointer: coarse\) \{[^"]*aurora-atlas-link::after \{[^}]*inset: -8px/,
    );
  });
});
