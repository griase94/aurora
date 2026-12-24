/**
 * Every rule of the geometry lint, proved on a small page that breaks it and
 * on one that keeps it (_helpers/geometry-lint.ts).
 *
 * A lint over a clean Handbook finds nothing, and so does a lint that looks at
 * nothing. Each pair here differs in the one declaration the rule is about,
 * so a rule that stops looking turns this file red.
 */
import { expect, test } from "@playwright/test";
import {
  GEOMETRY_RULES,
  lintGeometry,
  type GeometryRule,
} from "./_helpers/geometry-lint";

const GLYPH =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 12h16"/></svg>';
const BASE = `*{box-sizing:border-box} body{margin:0;padding:24px;font:16px/24px sans-serif;color:#111;background:#fff}
  button{font:inherit;color:inherit;border:1px solid #888;background:#fff;border-radius:8px;height:44px;padding:0 16px}`;
const LONG = "Ein langer Satz, der nicht in sein kleines Feld passt";

type Case = {
  rule: GeometryRule;
  name: string;
  touch?: boolean;
  /** The page, with the one declaration that differs. */
  page: (part: string) => string;
  breaks: string;
  keeps: string;
};

const CASES: Case[] = [
  {
    rule: "glyph-centre",
    name: "a grid tile that packs its glyph to the start",
    page: (part) =>
      `<span style="display:grid;align-items:center;width:28px;height:28px;background:#dfe;${part}">${GLYPH}</span>`,
    breaks: "justify-content:flex-start",
    keeps: "justify-content:center",
  },
  {
    rule: "glyph-centre",
    name: "an icon button with uneven padding",
    page: (part) =>
      `<button aria-label="Schließen" style="width:44px;display:flex;align-items:center;${part}">${GLYPH}</button>`,
    breaks: "padding:0 14px 0 11px",
    keeps: "padding:0 13px",
  },
  {
    rule: "glyph-line",
    name: "a glyph that hangs above its label",
    page: (part) =>
      `<button style="display:flex;gap:8px;${part}">${GLYPH}<span style="align-self:center">Speichern</span></button>`,
    breaks: "align-items:flex-start",
    keeps: "align-items:center",
  },
  {
    rule: "text-centre",
    name: "initials at the start of a round tile",
    page: (part) =>
      `<span style="display:flex;align-items:center;width:40px;height:40px;border-radius:50%;background:#dfe;${part}">AG</span>`,
    breaks: "justify-content:flex-start",
    keeps: "justify-content:center",
  },
  {
    rule: "touch-target",
    name: "a 32 px button without a hit area",
    touch: true,
    page: (part) =>
      `<style>.b{position:relative;display:grid;place-items:center;width:32px;height:32px;padding:0}.b::before{content:"";position:absolute;inset:-7px;${part}}</style><button class="b" aria-label="Mehr">${GLYPH}</button>`,
    breaks: "display:none",
    keeps: "",
  },
  {
    rule: "touch-target",
    name: "a checkbox whose words are, and are not, part of the target",
    touch: true,
    page: (part) =>
      `<label style="display:flex;align-items:center;gap:8px;min-height:44px;${part}"><input type="checkbox">Als Standard</label>`,
    breaks: "min-height:0;height:16px",
    keeps: "",
  },
  {
    rule: "page-overflow",
    name: "a row that does not wrap",
    page: (part) =>
      `<div style="display:flex;gap:8px;${part}">${'<button style="flex:none;width:180px">Weiter</button>'.repeat(3)}</div>`,
    breaks: "",
    keeps: "flex-wrap:wrap",
  },
  {
    rule: "spill",
    name: "a word wider than its card",
    page: (part) =>
      `<div style="width:120px;padding:8px;border:1px solid #888;${part}">Vereinsregisternummernblatt</div>`,
    breaks: "",
    keeps: "overflow-wrap:anywhere",
  },
  {
    rule: "letter-column",
    name: "a term squeezed to one letter a line",
    page: (part) =>
      `<div style="overflow-wrap:anywhere;${part}">Mitgliedsnummer</div>`,
    breaks: "width:1px",
    keeps: "width:160px",
  },
  {
    rule: "text-clip",
    name: "a label cut in the middle of a letter",
    page: (part) =>
      `<div style="width:160px;white-space:nowrap;overflow:hidden;${part}">${LONG}</div>`,
    breaks: "",
    keeps: "text-overflow:ellipsis",
  },
  {
    rule: "figure-cut",
    name: "an amount behind an ellipsis",
    page: (part) =>
      `<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${part}">1.234.567,89 €</div>`,
    breaks: "width:60px",
    keeps: "width:160px",
  },
  {
    rule: "figure-cut",
    name: "a field that ends its number in an ellipsis",
    page: (part) =>
      `<input value="1,234,567.891" aria-label="Verbrauch" style="font:inherit;height:44px;box-sizing:border-box;text-overflow:ellipsis;${part}">`,
    breaks: "width:70px",
    keeps: "width:200px",
  },
  {
    rule: "empty-control",
    name: "a segment whose glyph was never passed",
    page: (part) =>
      `<div role="radiogroup" aria-label="Ansicht"><button role="radio" aria-checked="true" aria-label="Liste" style="padding:0;width:44px"><span style="display:grid;place-items:center;${part}">${GLYPH}</span></button></div>`,
    breaks: "display:none",
    keeps: "",
  },
  {
    rule: "covered",
    name: "a badge over the middle of a button",
    page: (part) =>
      `<div style="position:relative;width:120px"><button style="width:120px">Prüfen</button><span style="position:absolute;inset:0;${part}"></span></div>`,
    breaks: "",
    keeps: "pointer-events:none",
  },
  {
    rule: "covered",
    name: "the last row under a bar no scrolling clears",
    page: (part) =>
      `<div style="${part}">${'<a href="#r" style="display:block;height:60px">Zeile</a>'.repeat(30)}</div><div style="position:fixed;inset:auto 0 0;height:80px;background:#fff"></div>`,
    breaks: "",
    keeps: "padding-bottom:80px",
  },
  {
    rule: "pinned-ground",
    name: "a bar one can read through",
    page: (part) =>
      `<div style="position:sticky;top:0;height:48px;${part}"><b>Kunden</b></div>${"<p>Eine Zeile, die darunter durchläuft.</p>".repeat(60)}`,
    breaks: "background:rgb(255 255 255 / 80%)",
    keeps: "background:#fff",
  },
  {
    rule: "row-fill",
    name: "a date field that ends early",
    page: (part) =>
      `<form style="display:grid;gap:16px"><input data-slot="input" style="height:44px;width:100%;border:1px solid #888"><input data-slot="date-field" style="height:44px;border:1px solid #888;${part}"></form>`,
    breaks: "width:60%",
    keeps: "width:100%",
  },
  {
    rule: "row-fill",
    name: "a postcode with, and without, its town beside it",
    page: (part) =>
      `<form style="display:grid;gap:16px"><input data-slot="input" style="height:44px;width:100%"><div style="display:flex;gap:8px"><input data-slot="date-field" style="height:44px;width:112px"><input aria-label="Ort" style="height:44px;flex:1;${part}"></div></form>`,
    breaks: "display:none",
    keeps: "",
  },
  {
    rule: "row-height",
    name: "a search field beside a taller button",
    page: (part) =>
      `<div style="display:flex;gap:8px;align-items:center"><button>Suchen</button><button style="${part}">Neu</button></div>`,
    breaks: "height:40px",
    keeps: "",
  },
  {
    rule: "row-height",
    name: "two one-line fields, and a line beside a note of several",
    page: (part) =>
      `<div style="display:flex;gap:8px;align-items:flex-start"><button>Suchen</button><button style="height:80px;${part}">Neu</button><textarea style="height:80px"></textarea></div>`,
    breaks: "",
    keeps: "height:44px",
  },
  {
    rule: "row-line",
    name: "two buttons on two lines",
    page: (part) =>
      `<div style="display:flex;gap:8px"><button>Suchen</button><button style="${part}">Neu</button></div>`,
    breaks: "margin-top:3px",
    keeps: "",
  },
  {
    rule: "contrast",
    name: "grey text on a grey ground",
    page: (part) => `<p style="background:#eee;${part}">Zuletzt geändert</p>`,
    breaks: "color:oklch(0.65 0 0)",
    keeps: "color:oklch(0.4 0 0)",
  },
  {
    rule: "typeface",
    name: "a message in the system's typeface",
    page: (part) => `<p style="${part}">Gespeichert</p>`,
    breaks: "font-family:system-ui",
    keeps: "font-family:ui-monospace,monospace",
  },
];

test.describe("The geometry lint's rules", () => {
  test("every rule has a proof", () => {
    const proved = new Set(CASES.map((c) => c.rule));
    expect(
      Object.keys(GEOMETRY_RULES).filter((r) => !proved.has(r as GeometryRule)),
    ).toEqual([]);
  });

  for (const c of CASES) {
    test(`${c.rule}: ${c.name}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      const rules = async (part: string) => {
        await page.setContent(
          `<!doctype html><html><style>${BASE}</style><body>${c.page(part)}</body></html>`,
        );
        const found = await page.evaluate(lintGeometry, {
          touch: c.touch ?? false,
        });
        return found.map((f) => f.rule);
      };
      expect(await rules(c.breaks)).toContain(c.rule);
      // The page that keeps the rule keeps every other one as well.
      expect(await rules(c.keeps)).toEqual([]);
    });
  }

  test("a Don't is not a finding", async ({ page }) => {
    const c = CASES[0]!;
    await page.setContent(
      `<style>${BASE}</style><div data-kit-dont>${c.page(c.breaks)}</div>`,
    );
    expect(await page.evaluate(lintGeometry, { touch: false })).toEqual([]);
  });
});
