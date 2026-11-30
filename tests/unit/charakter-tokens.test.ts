/**
 * The character guard around `--c-plum` (design direction C, owner decision, 26.08).
 *
 * `--c-plum` is the direction's only new colour value, and it is not picked
 * but constructed. Two of its properties carry proofs that are claimed as
 * numbers elsewhere; whoever moves the value "just a little" breaks them
 * silently:
 *
 *  1. ISOLUMINANCE. Both ends of the duo have the same L. Only because of
 *     that does a white label measure the same at EVERY point of the
 *     gradient, and only because of that may hover shift the surface without
 *     anyone measuring again. A different L turns a structural promise into
 *     a hope.
 *
 *  2. IDENTITY DISTANCE. An ACTION may never borrow an IDENTITY. The plum
 *     stands next to `--type-ausgabe` (a pink violet too) and `--type-spende`
 *     (the donation violet), two hues that carry a MEANING in the same list.
 *     If the plum moves too close to them, the toolbar reads the button as a
 *     type marker.
 *
 * Measured in OKLab, because the tokens are built in OKLCH and a hex
 * distance says nothing about "does this look the same?".
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DARK, DARK_ONLY, LIGHT, type Tokens } from "./helpers/aurora-tokens";

const cssPath = resolve(
  __dirname,
  "..",
  "..",
  "packages",
  "tokens",
  "src",
  "lib",
  "aurora.css",
);
/**
 * Parsed without comments, and not for tidiness: the token file EXPLAINS
 * itself at length, and several of those explanations name exactly the token
 * names searched for here ("--primary-strong stood here as a byte-equal
 * repeat …"). A text match over the raw text reads prose as a declaration.
 */
const css = readFileSync(cssPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/**
 * The token maps of the shared helper (built from the token list): the old
 * names carry their token's value, so `--c-plum` reads the partner's hex.
 */
function token(source: Tokens, name: string): string {
  const value = source[name];
  if (value === undefined) throw new Error(`token ${name} not found`);
  return value;
}

type Lab = { L: number; a: number; b: number };

function hexToOklab(hex: string): Lab {
  const h = hex.trim().replace("#", "");
  const to = (i: number) => parseInt(h.slice(i, i + 2), 16) / 255;
  const lin = (c: number) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  const r = lin(to(0));
  const g = lin(to(2));
  const b = lin(to(4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

const deltaE = (x: Lab, y: Lab) =>
  Math.sqrt((x.L - y.L) ** 2 + (x.a - y.a) ** 2 + (x.b - y.b) ** 2);

/**
 * The bar. The just-noticeable difference in OKLab is about 0.02; 0.08 is
 * four times that and still leaves room under today's measured distances:
 * the guard should catch a REAL approach, not every decimal of palette care.
 */
const MIN_IDENTITY_DISTANCE = 0.08;

describe("CHARAKTER — --c-plum", () => {
  const light = LIGHT;
  const dark = DARK;

  it("is isoluminant with --primary-strong (the other half of the duo)", () => {
    const plum = hexToOklab(token(light, "--c-plum"));
    const rose = hexToOklab(token(light, "--primary-strong"));
    expect(
      Math.abs(plum.L - rose.L),
      `L(--c-plum)=${plum.L.toFixed(4)} vs L(--primary-strong)=${rose.L.toFixed(4)} — ` +
        "ohne gleiches L misst Weiß nicht mehr überall dasselbe auf dem Duo",
    ).toBeLessThan(0.005);
  });

  it("keeps its distance from the identity hues, in BOTH themes", () => {
    const plum = hexToOklab(token(light, "--c-plum"));
    // The plum is deliberately not overridden in .dark (the night would take
    // away its P3 headroom); the identity hues are.
    const cases: [string, string][] = [
      // --type-ausgabe aliases the --money-expense role.
      ["hell/--money-expense", token(light, "--money-expense")],
      ["hell/--type-spende", token(light, "--type-spende")],
      ["nacht/--money-expense", token(dark, "--money-expense")],
      ["nacht/--type-spende", token(dark, "--type-spende")],
    ];
    for (const [label, hex] of cases) {
      const d = deltaE(plum, hexToOklab(hex));
      expect(
        d,
        `${label}: ΔE ${d.toFixed(3)} – eine Aktion darf sich keine Identität borgen`,
      ).toBeGreaterThan(MIN_IDENTITY_DISTANCE);
    }
  });

  it("stays sRGB like the other duo half: text-bearing fills get no P3 lift", () => {
    const p3 = css.slice(css.indexOf("@media (color-gamut: p3)"));
    const p3Block = p3.slice(0, p3.indexOf("\n}"));
    // White sits on the duo; both halves stay sRGB so the measured AA holds
    // on every screen. Lifting only one half would also be a different ramp.
    expect(p3Block).toContain("--au-identity:");
    expect(p3Block).not.toContain("--au-primary-partner:");
    expect(p3Block).not.toContain("--au-primary-fill:");
    expect(DARK_ONLY["--c-plum"]).toBeUndefined();
  });

  it("night overrides the edge mixes, not the brand fill", () => {
    // The color-mix edges need other percentages at night: the ink ladder
    // turns around, and the same number would give a different edge.
    //
    // The list used to be longer: --c-edge/-hi and --c-fill-1/2 belonged to
    // the pill that A0 replaced, and stood in both blocks without a
    // consumer afterwards. PR B deleted them rather than deprecating them —
    // an unused token calibrates the next agent wrong. What is left is the
    // button's disabled pair, and that still has one.
    for (const name of ["--c-off", "--c-off-edge"]) {
      expect(
        DARK_ONLY[name],
        `${name} has no Dark value of its own`,
      ).toBeDefined();
    }
    expect(DARK_ONLY["--primary-strong"]).toBeUndefined();
  });
});
