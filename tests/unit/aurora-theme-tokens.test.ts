// @vitest-environment node
/**
 * Aurora slice 1 — token-contract guard.
 *
 * Asserts that:
 *  1. packages/tokens/src/lib/aurora.css defines the COMPLETE frozen token contract
 *     under [data-theme="aurora"], with the exact frozen values for the
 *     tokens whose values are law.
 *  2. the CSS wiring: app.css imports Aurora's CSS entry, which
 *     imports the tokens' Tailwind theme; that theme imports the theme file
 *     and registers every Aurora extension in @theme inline; the kit's
 *     utilities expose the gradient/wash utilities; nothing carries legacy
 *     pink or a static @theme block.
 *  3. app.html carries the static data-theme fallback and the Aurora
 *     theme-color meta.
 *  4. The shadcn Button default variant uses primary-strong (white-on-#FF1E8C
 *     is forbidden by the contrast contract).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { LIGHT } from "./helpers/aurora-tokens";

const repoRoot = resolve(__dirname, "..", "..");
const read = (...p: string[]) => readFileSync(resolve(repoRoot, ...p), "utf8");

const auroraCss = read("packages", "tokens", "src", "lib", "aurora.css");
const entryCss = read(
  "packages",
  "svelte",
  "src",
  "lib",
  "styles",
  "index.css",
);
const tailwindCss = read("packages", "tokens", "src", "lib", "tailwind.css");
const utilitiesCss = read(
  "packages",
  "svelte",
  "src",
  "lib",
  "styles",
  "utilities.css",
);
const wiring = [entryCss, tailwindCss, utilitiesCss];
const buttonSvelte = read(
  "packages",
  "svelte",
  "src",
  "lib",
  "components",
  "ui",
  "button",
  "button.svelte",
);
// InboxCard.svelte was deleted in the Aurora inbox redesign (package A) —
// the InboxList now uses TransactionRow (hex-free by token enforcement there).

// Names AND values are law.
const FROZEN_VALUES: Record<string, string> = {
  // Owner decision (24.10.2026): --primary is the AA fill; #ff1e8c lives on as
  // --brand-vivid, identity only.
  "--primary": "#d6116f",
  "--brand-vivid": "#ff1e8c",
  "--primary-strong": "#d6116f",
  "--primary-text": "#c71e6e",
  "--ring": "#c71e6e",
  "--ink-900": "#181320",
  "--ink-700": "#383442",
  "--ink-500": "#6b6776",
  // Owner decision, 14.09: the ONE rung the token contract no longer freezes. It was
  // #9c92ae and measured 2.94:1 on --card, under the 3:1 that WCAG 1.4.11
  // asks of a control glyph — and the ⋯ row menu, the hero-field
  // placeholder and the calendar outside-days are controls, not decor.
  // L-only step of ΔL -0.0197 in OKLCH, hue and chroma held; the night
  // rung stays where it was. Derivation in the token comment in
  // aurora.css, floors in aurora-theme-contrast.test.ts. The 25.10.2026 pass
  // took a second L-only step, #948e9f -> #8e8899, so the rung
  // holds 3:1 on the --muted hover ground a row sits on while hovered
  // (2.86 before, 3.09 now; 3.42 on the card).
  "--ink-300": "#8e8899",
  "--color-severity-critical": "#dc2626",
  "--color-severity-critical-text": "#b91c1c",
  "--color-severity-warn": "#f59e0b",
  "--color-severity-warn-text": "#b45309",
  // Owner decision (24.10.2026): info is a real blue, no longer the neutral slate.
  "--color-severity-info": "oklch(0.52 0.13 250)",
  // Owner ruling, elevation pass: the plum was the chroma outlier of the
  // family (56 % of the gamut maximum against 94 % income / 87 % donation) and
  // now stands at 70 %. L and H are exactly the old ones (0.546 / 351.2°): the
  // identity does not move, it only becomes as saturated as its siblings. NOT
  // the 87–94 % first proposed: from 87 % the ΔE distance to --primary-text
  // falls to 0.030 and the chroma ratio to 1.0, so the plum WOULD be the brand
  // pink. Derivation in the token comment, guard in
  // aurora-theme-contrast.test.ts („Farbtreue-Invarianten“).
  "--color-type-ausgabe": "#b1407b",
  "--color-type-einnahme": "#1f9e76",
  "--color-type-spende": "#7c3aed",
  // --color-type-*-tint were hand-typed hexes here (#f7e9f1 / #e6f6ee /
  // #efeafb) and are now FORMULA-DERIVED: 12 % of their accent in the card,
  // mixed in oklch, like the severity and series tints. Ratified because the
  // value stays measurably put (ΔE 0.004 / 0.008 / 0.006, under the
  // discrimination threshold) while the hue drift towards the own accent
  // heals. The freeze protects the palette from REPAINTING, not from an
  // invisible unification.
  // This guard can no longer pin them: it follows exactly one var() hop and
  // does not compute color-mix. They are pinned where a real resolver stands:
  // aurora-theme-contrast.test.ts, describe „Tint-Formel“.
  // 25.10.2026: L-only step #a488c8 -> #9b7fbe, so the paid
  // share holds 3:1 on the --muted hover ground (2.73 before).
  "--color-dataviz-paid": "#9b7fbe",
  // White-label CTA fills: dedicated tokens whose value is frozen at an
  // AA-safe ≥4.5:1 contrast against white in BOTH light + dark (they are NOT
  // overridden in the .dark block, unlike --*-ink-aa which flips too light to
  // carry a white label). Freezing the hex here prevents a silent AA regression.
  "--cta-ausgabe": "#a64d79",
  "--cta-einnahme": "#0d7654",
  "--cta-spende": "#7c3aed",
};

// The token reconcile re-points the app-facing `--color-*` tokens onto the
// kit base tokens (e.g. `--color-severity-critical: var(--sev-critical)` with
// `--sev-critical: #dc2626`). Both board reviewers proved the RESOLVED values
// are byte-identical, so the freeze guarantee is intact — the guard just has
// to follow the var() chain through the tokens of the SAME light block
// instead of matching the literal text. This keeps it watching the real colour values while tolerating
// the alias architecture.

// The token maps come from the token list (helpers/aurora-tokens.ts): every
// `--au-*` token, every deprecated name with its token's value, and the
// product tier. The frozen names below are the OLD names on purpose: the
// app and the kit still read them, so they must keep resolving to the same
// colour.
const LIGHT_TOKENS = LIGHT;

/**
 * Resolve a token's value, following `var(--base)` references to the token
 * that holds the value (a role, its primitive, the knob of a look axis).
 * Composite values pass through.
 */
function resolveToken(name: string): string | undefined {
  const raw = LIGHT_TOKENS[name];
  const alias = raw?.match(/^var\((--[\w-]+)\)$/);
  return alias ? resolveToken(alias[1]!) : raw;
}

// Names only (values are Aurora-chosen or composite).
const REQUIRED_TOKENS = [
  "--background",
  "--foreground",
  "--card",
  "--card-foreground",
  "--popover",
  "--popover-foreground",
  "--primary-foreground",
  "--secondary",
  "--secondary-foreground",
  "--muted",
  "--muted-foreground",
  "--accent",
  "--accent-foreground",
  "--destructive",
  "--border",
  "--input",
  "--radius",
  // --chart-1..5 stood here and were deleted in the elevation pass: five
  // shadcn default tokens that were literal copies of the brand and type
  // colours and had not one consumer outside their own @theme wiring. The
  // real series colours are --dataviz-series-*.
  "--gradient-brand",
  // The ramp that carries a white label — its own name so a callsite
  // has to say which of the two it means.
  "--gradient-brand-strong",
  "--gradient-brand-soft",
  "--bg-wash",
  "--glow-brand",
  "--surface-glass",
  "--blur-glass",
  "--hairline",
  "--color-dataviz-track",
  "--shadow-card",
  // the role layer
  "--brand-vivid",
  "--placeholder",
  "--field-edge",
  "--highlight",
  "--selection",
  "--positive",
  "--positive-text",
  "--money-expense",
  "--money-expense-text",
  "--elev-0",
  "--elev-1",
  "--elev-2",
  "--elev-3",
  "--elev-4",
];

describe("aurora.css token contract (names are law)", () => {
  it("declares the tokens on every brand scope and on the legacy theme attribute", () => {
    expect(auroraCss).toContain(":where([data-aurora-brand], [data-theme])");
  });

  it.each(Object.entries(FROZEN_VALUES))(
    "%s resolves to the frozen value %s (following its references)",
    (name, value) => {
      // The token must be declared in the light block …
      expect(LIGHT_TOKENS[name], `${name} is not declared`).toBeDefined();
      // … and its resolved colour (after one var() alias hop) is frozen.
      expect(resolveToken(name)).toBe(value);
    },
  );

  // The three type tints are now formula-derived and can no longer be pinned
  // as hex here: resolveToken follows exactly one var() hop and does not
  // compute color-mix. What this guard can and must still hold: that they
  // carry the FORMULA and point at their OWN accent. A mistyped reference
  // (--type-spende in the ausgabe tint) would otherwise show only in the
  // contrast guard, and this is the one people read to learn what is law
  // about these tokens.
  // The resolved hex values are pinned by aurora-theme-contrast.test.ts
  // (describe „Tint-Formel“), where a real color-mix resolver stands.
  // The money tints are the one tint formula at --tint-mix-money (16 % Tag,
  // 20 % Nacht). Ausgabe reaches it through the --money-expense role it
  // aliases. Resolved values: aurora-theme-contrast.test.ts.
  it.each([
    ["ausgabe", "--money-expense-tint", "--money-expense"],
    ["einnahme", "--type-einnahme-tint", "--type-einnahme"],
    ["spende", "--type-spende-tint", "--type-spende"],
  ])(
    "the %s tint mixes its OWN accent into the card at --tint-mix-money",
    (_family, tint, accent) => {
      const raw = LIGHT_TOKENS[tint];
      expect(raw, `${tint} is not declared`).toBeDefined();
      const strip = (v: string) => v.replace(/\s+/g, "");
      expect(strip(raw!)).toBe(
        strip(
          `color-mix(in oklab, var(${accent}) var(--tint-mix-money), var(--au-tint-plane))`,
        ),
      );
    },
  );

  it.each(REQUIRED_TOKENS)("defines %s", (name) => {
    expect(auroraCss).toContain(`${name}:`);
  });

  it("defines the frozen gradient + shadow composites", () => {
    expect(LIGHT["--gradient-brand"]).toBe(
      "linear-gradient(92deg, #ff1e8c, #a855f7 55%, #3b82f6)",
    );
    expect(LIGHT["--bg-wash"]).toBe(
      "linear-gradient(135deg, #fff1f6 0%, #f4eeff 52%, #ecf3ff 100%)",
    );
    expect(LIGHT["--glow-brand"]).toBe("0 3px 10px rgb(255 30 140 / 0.3)");
    // The card shadow derives from ink, no literal violet any more.
    expect(auroraCss).toContain("--shadow-card: var(--au-elev-1-drop);");
    expect(auroraCss).not.toContain("rgb(168 85 247 / 0.05)");
  });
});

describe("the CSS wiring", () => {
  it("the entry brings the theme file", () => {
    expect(entryCss).toContain(
      '@import "@griase94/aurora-tokens/tailwind.css";',
    );
    expect(tailwindCss).toContain('@import "./aurora.css";');
  });

  it("has no static @theme block and no legacy pink", () => {
    for (const css of wiring) {
      expect(css).not.toMatch(/@theme\s*\{/);
      expect(css.toLowerCase()).not.toContain("#be185d");
      expect(css).not.toContain("--color-primary-50");
    }
  });

  it("registers every Aurora extension in the generated @theme mapping", () => {
    // The colour and shadow lines are generated into tailwind.css: each
    // utility name stands, whatever token it points at, and none points at
    // itself.
    const mapping = tailwindCss;
    for (const name of [
      "--color-primary-strong",
      "--color-primary-text",
      "--color-ink-900",
      "--color-ink-700",
      "--color-ink-500",
      "--color-ink-300",
      "--color-hairline",
      "--color-severity-critical",
      "--color-severity-critical-text",
      "--color-severity-warn",
      "--color-severity-warn-text",
      "--color-severity-info",
      "--color-type-ausgabe",
      "--color-type-ausgabe-tint",
      "--color-type-einnahme",
      "--color-type-einnahme-tint",
      "--color-type-spende",
      "--color-type-spende-tint",
      "--color-dataviz-paid",
      "--color-dataviz-track",
      "--shadow-card",
      "--shadow-glow-brand",
    ]) {
      // A utility that a quiet surface turns reads that surface's name first.
      const line = new RegExp(
        `${name}: var\\((?:--au-quiet[\\w-]+, var\\((--[\\w-]+)\\)|(--[\\w-]+))\\);`,
      ).exec(mapping);
      expect(line, `${name} is mapped`).not.toBeNull();
      expect(line![1] ?? line![2], `${name} must not point at itself`).not.toBe(
        name,
      );
    }
  });

  it("exposes the gradient/wash/glass utilities", () => {
    expect(utilitiesCss).toContain("@utility bg-wash");
    expect(utilitiesCss).toContain("@utility bg-gradient-brand");
    expect(utilitiesCss).toContain("@utility bg-gradient-brand-soft");
    // Gradient text is banned (craft floor); the utility is gone.
    for (const css of wiring)
      expect(css).not.toContain("@utility text-gradient-brand");
    expect(utilitiesCss).toContain("@utility surface-glass");
  });

  it("no longer carries the old :root token block or .dark zinc block", () => {
    for (const css of wiring) {
      expect(css).not.toMatch(/\.dark\s*\{/);
      expect(css).not.toContain("oklch(0.145 0 0)");
    }
  });
});

describe("AA compliance of filled controls", () => {
  it("Button primary fills with the duo (every stop the AA fill), never raw primary", () => {
    // The duo carries white; --primary is --primary-strong wherever
    // it carries white, and the contrast test guards every duo stop.
    expect(buttonSvelte).toContain("var(--c-duo)");
    expect(buttonSvelte).not.toMatch(
      /primary:\s*"bg-primary text-primary-foreground/,
    );
  });

  it("Button link variant uses the text-tier pink", () => {
    expect(buttonSvelte).toContain("text-primary-text");
  });
});
