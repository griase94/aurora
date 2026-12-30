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
  button{font:inherit;color:inherit;border:1px solid #888;background:#fff;border-radius:8px;height:44px;padding:0 16px}
  input{font-family:inherit}`;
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
    rule: "row-line",
    name: "a pinned bar beside what has scrolled there",
    page: (part) =>
      `<div style="display:grid;grid-template-columns:auto 1fr;gap:8px"><button>Suchen</button><div style="margin-top:3px;${part}"><button>Neu</button></div></div>`,
    breaks: "",
    keeps: "position:sticky",
  },
  {
    rule: "row-line",
    name: "a neighbour on another line, behind a pinned bar that stands nearer",
    page: (part) =>
      `<div style="display:grid;grid-template-columns:100px 100px;gap:20px"><button>Von</button><button style="${part}">Bis</button><div style="position:fixed;left:128px;top:24px;width:12px"><button style="width:12px;padding:0">i</button></div></div>`,
    breaks: "margin-top:3px",
    keeps: "",
  },
  {
    rule: "row-line",
    name: "a sticky button in a toolbar's own row",
    page: (part) =>
      `<div style="display:flex;gap:8px"><button>Suchen</button><div style="position:sticky;${part}"><button>Neu</button></div></div>`,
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
    rule: "contrast",
    name: "a pale glyph that is all a button shows",
    page: (part) =>
      `<button aria-label="Mehr" style="width:44px;padding:0;display:grid;place-items:center;${part}">${GLYPH}</button>`,
    breaks: "color:#bbb",
    keeps: "",
  },
  {
    rule: "contrast",
    name: "a label in an element without a box of its own",
    page: (part) =>
      `<button><span style="display:contents;${part}">Speichern</span></button>`,
    breaks: "color:#bbb",
    keeps: "",
  },
  {
    rule: "figure-cut",
    name: "a whole amount with its currency before it",
    page: (part) =>
      `<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${part}">CHF 12.500</div>`,
    breaks: "width:50px",
    keeps: "width:160px",
  },
  {
    rule: "figure-cut",
    name: "a field that cuts its amount without a sign",
    page: (part) =>
      `<input value="1.234.567,89 EUR" aria-label="Betrag" style="font:inherit;height:44px;box-sizing:border-box;${part}">`,
    breaks: "width:80px",
    keeps: "width:240px",
  },
  {
    rule: "empty-control",
    name: "a bare icon button without its icon",
    page: (part) =>
      `<button aria-label="Mehr" style="width:44px;padding:0;border:0;display:grid;place-items:center"><span style="${part}">${GLYPH}</span></button>`,
    breaks: "display:none",
    keeps: "display:grid",
  },
  {
    rule: "touch-target",
    name: "a hit area that the box around the button cuts off",
    touch: true,
    page: (part) =>
      `<style>.b{position:relative;display:grid;place-items:center;width:32px;height:32px;padding:0}.b::before{content:"";position:absolute;inset:-7px}</style><div style="width:32px;height:32px;${part}"><button class="b" aria-label="Mehr">${GLYPH}</button></div>`,
    breaks: "overflow:hidden",
    keeps: "",
  },
  {
    rule: "touch-target",
    name: "a hit area that lies to one side, wide enough or not",
    touch: true,
    page: (part) =>
      `<style>.b{position:relative;display:grid;place-items:center;width:24px;height:24px;padding:0;border:0}.b svg{width:12px;height:12px}.b::before{content:"";position:absolute;inset:-10px -4px -10px -16px;${part}}</style><button class="b" aria-label="Schließen">${GLYPH}</button>`,
    breaks: "right:4px",
    keeps: "",
  },
  {
    rule: "touch-target",
    name: "a hit area to one side that lies on the button beside it, or clear of it",
    touch: true,
    page: (part) =>
      `<style>.b{position:relative;display:grid;place-items:center;width:24px;height:24px;padding:0;border:0}.b svg{width:12px;height:12px}.b::before{content:"";position:absolute;inset:-10px -4px -10px -16px}.a{position:relative;width:96px;height:24px;padding:0;border:0}.a::before{content:"";position:absolute;inset:-10px 0}</style><div style="display:flex;align-items:center;${part}"><button class="a">Ansehen</button><button class="b" aria-label="Schließen">${GLYPH}</button></div>`,
    breaks: "gap:4px",
    keeps: "gap:16px",
  },
  {
    rule: "pinned-gap",
    name: "rows that go by in a gap above a bar",
    page: (part) =>
      `<div style="position:sticky;top:0;height:48px;background:#fff;${part}"><b>Kunden</b></div>${"<p>Eine Zeile, die darunter durchläuft.</p>".repeat(60)}`,
    breaks: "top:16px",
    keeps: "",
  },
  {
    rule: "pinned-gap",
    name: "a bar below a caption, scrolled close to the edge and not pinned yet",
    page: (part) =>
      `<div style="height:300px;overflow-y:auto"><div style="height:1300px;line-height:20px"><div style="height:345px"></div><div>Zweite Liste</div><div style="position:sticky;height:48px;background:#fff;${part}"><b>Kunden</b></div>${"<div>Eine Zeile, die darunter durchläuft.</div>".repeat(40)}</div></div>`,
    breaks: "top:15px",
    keeps: "top:0",
  },
  {
    rule: "row-fill",
    name: "a short field at the end of its column",
    page: (part) =>
      `<form style="display:grid;gap:16px"><input data-slot="input" style="height:44px;width:100%"><input data-slot="date-field" style="height:44px;justify-self:end;${part}"></form>`,
    breaks: "width:60%",
    keeps: "width:100%",
  },
  {
    rule: "typeface",
    name: "a message in the system's typeface",
    page: (part) => `<p style="${part}">Gespeichert</p>`,
    breaks: "font-family:system-ui",
    keeps: "font-family:ui-monospace,monospace",
  },
  {
    rule: "typeface",
    name: "a field that keeps the system's typeface",
    page: (part) =>
      `<input aria-label="Name" value="Erika" style="width:100%;height:44px;${part}">`,
    breaks: "font-family:system-ui",
    keeps: "font-family:inherit",
  },
  {
    rule: "figure-cut",
    name: "a small amount with its currency, and a time without one",
    page: (part) =>
      `<p style="width:40px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis" title="ganz">${part}</p>`,
    breaks: "12.50 CHF",
    keeps: "09.30 Uhr",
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

  test("two parts of one name: the worse one is reported", async ({ page }) => {
    const tile = (by: number) =>
      `<button aria-label="Mehr" style="width:44px;padding:0 0 0 ${by}px;display:grid;place-items:center;margin:16px">${GLYPH}</button>`;
    await page.setContent(`<style>${BASE}</style>${tile(4)}${tile(12)}`);
    const found = await page.evaluate(lintGeometry, {
      touch: false,
      only: ["glyph-centre"],
    });
    expect(found.map((f) => f.size)).toEqual([6]);
  });

  test("a Don't is not a finding", async ({ page }) => {
    const c = CASES[0]!;
    await page.setContent(
      `<style>${BASE}</style><div data-kit-dont>${c.page(c.breaks)}</div>`,
    );
    expect(await page.evaluate(lintGeometry, { touch: false })).toEqual([]);
  });
});
