// @vitest-environment node
/**
 * The contrast gate for the Aurora tokens: a zero-token guard.
 *
 * The sibling of aurora-theme-tokens.test.ts: that one pins VALUES, this one
 * pins the RELATIONS between them. aurora.css is parsed offline (helpers in
 * helpers/aurora-tokens.ts), every var() and color-mix() expression resolved,
 * and every pair of the table below measured in BOTH modes.
 *
 * Why offline instead of rendered: a canvas pixel measurement needs a
 * browser, a build, fixture data and a surface that actually renders, which
 * is exactly the kind of proof that goes quietly green when the branch never
 * existed. A token pair has no preconditions. The render driver stays in
 * charge of everything that only arises from classes (alpha edges, stacked
 * surfaces).
 *
 * TWO STRENGTHS, on purpose:
 *  - WCAG 2 AA BLOCKS. It is the standard the product has to meet.
 *  - APCA REPORTS and RATCHETS. A hard APCA gate would have turned the night
 *    palette red across the board and been switched off again within one
 *    pull request, the worst state of all. Instead each pair's measured Lc
 *    stands in the table as a number: it may rise, never fall. Whoever makes a
 *    colour worse has to write the number down by hand and say why in the
 *    diff.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { readStripped } from "./helpers/source";
import { REPO, sourceRootsAbs } from "./helpers/scan-roots";
import {
  SPHERE_COOL,
  SPHERE_FOREIGN,
  SPHERE_GATES,
  SPHERE_IDS,
  SPHERE_NEIGHBOURS,
  neighbourFloor,
} from "./helpers/sphere-gates";
import {
  deltaEok,
  deltaEokCvd,
  deltaHue,
  hexToOklch,
  hexToRgb,
  lc,
  mixOklab,
  mixOklch,
  mixSrgb,
  overSurface,
  rgbToHex,
  wcag,
} from "./helpers/color";
import { brandTokenMaps } from "../../packages/tokens/src/lib/brand/contract.js";
import { createBrand } from "../../packages/tokens/src/lib/brand/create.js";
import {
  flatten,
  resolveColor,
  toHex,
} from "../../packages/tokens/src/lib/brand/resolve.js";
import {
  auroraCssRaw,
  block,
  DARK,
  DARK_ONLY,
  declMap,
  LIGHT,
  MODES,
  percent,
  px,
  TONE_MODES,
  washStops,
  type Tokens,
} from "./helpers/aurora-tokens";

// The pair table itself lives in helpers/aurora-contrast-pairs.ts, because
// Foundations/Color in the Kit-Handbuch shows the same pairs to a human and
// must not re-type a guarded number. This file still owns the GATES.
import {
  build,
  PRESS_MIX,
  WAITING,
  WCAG_MIN,
} from "./helpers/aurora-contrast-pairs";

// ── Gates ─────────────────────────────────────────────────────────────────

/**
 * What Callout.svelte writes for its actions: the tone's share in each label
 * and the wash of the label under it. Read from the source, so the sheet and
 * the measure below cannot part.
 */
const CALLOUT_ACTION_CSS = (() => {
  const css = readStripped(
    resolve(
      REPO,
      "packages/svelte/src/lib/components/ui/callout/Callout.svelte",
    ),
  );
  const numbers = (re: RegExp) =>
    [...css.matchAll(re)].map((m) => Number(m[1]));
  const [tinted, ghostWashed, tintedWashed] = numbers(
    /[^-]color: color-mix\(in oklab, var\(--tone-on-tint\) (\d+)%, var\(--ink-900\)\)/g,
  );
  const [hover, press] = numbers(
    /linear-gradient\(color-mix\(in oklab, currentColor (\d+)%, transparent\) 0 0\)/g,
  );
  return { tinted, ghostWashed, tintedWashed, hover, press } as Record<
    "tinted" | "ghostWashed" | "tintedWashed" | "hover" | "press",
    number
  >;
})();

describe.each(TONE_MODES)(
  "Kontrast-Kontrakt (%s) — WCAG AA blockiert",
  (mode, tokens, dark) => {
    const i = dark ? 1 : 0;
    for (const p of build(tokens)) {
      const floor = p.wcagFloor?.[i] ?? WCAG_MIN[p.role];
      it(`${p.name} ≥ ${floor}:1`, () => {
        const ratio = Number(wcag(p.fg, p.bg).toFixed(2));
        expect(
          ratio,
          `${mode}: ${p.name} — ${p.fg} auf ${p.bg} misst ${ratio}:1` +
            (p.wcagFloor
              ? " (Floor abweichend von der Rollen-Latte – der Kommentar an" +
                " der Zeile nennt den Grund)"
              : ""),
        ).toBeGreaterThanOrEqual(floor);
      });
    }
  },
);

describe.each(MODES)(
  "APCA-Ratsche (%s) — kein Wert darf fallen",
  (mode, tokens, dark) => {
    const i = dark ? 1 : 0;
    for (const p of build(tokens)) {
      it(`${p.name} hält Lc ${p.lcPin[i]}`, () => {
        const measured = Math.round(lc(p.fg, p.bg));
        expect(
          measured,
          `${mode}: ${p.name} ist von Lc ${p.lcPin[i]} auf ${measured} gefallen ` +
            `(${p.fg} auf ${p.bg}). Entweder die Farbe reparieren oder den Pin ` +
            `bewusst herunterschreiben – nicht stillschweigend.`,
        ).toBeGreaterThanOrEqual(p.lcPin[i]!);
      });
    }
  },
);

it("the pressed pairs measure the steps button.css paints", () => {
  const css = readStripped(
    join(REPO, "packages/svelte/src/lib/components/ui/button/button.css"),
  );
  const painted: Record<string, number> = {};
  const looks = (selector: string) =>
    [...selector.matchAll(/data-look="([\w-]+)"/g)].map(([, look]) => look!);
  for (const [, selector, mix] of css.matchAll(
    /([^{}]+)\{[^{}]*--_press-mix:\s*(\d+)%;\s*\}/g,
  ))
    for (const look of looks(selector!)) painted[look] = Number(mix);
  // The looks the layer leaves out press as they hover; the primary has a press of its own.
  const layer =
    /\[data-button-size\]:not\(([^)]*)\):is\(:active, \[data-pressed\]\)/.exec(
      css,
    );
  const out = looks(layer![1]!);
  expect(out).toContain("primary");
  for (const look of out) if (look !== "primary") painted[look] = 0;
  expect(painted).toEqual(PRESS_MIX);

  const inked = [...css.matchAll(/([^{}]+)\{\s*--_press-ink:\s*black;\s*\}/g)];
  expect(inked.flatMap(([, selector]) => looks(selector!)).sort()).toEqual([
    "critical",
    "success",
  ]);
  // Half a step of the label's colour in Light, a whole one of black in Dark.
  const halved = [
    ...css.matchAll(
      /([^{}]+)\{\s*--_press-ink:\s*light-dark\(color-mix\(in srgb, currentColor 50%, transparent\), black\);/g,
    ),
  ];
  expect(halved.flatMap(([, selector]) => looks(selector!))).toEqual([
    "critical-subtle",
  ]);
});

it("the waiting looks the pairs measure are the ones button.css draws", () => {
  const css = readStripped(
    join(REPO, "packages/svelte/src/lib/components/ui/button/button.css"),
  );
  const drawn = (name: string, into: string) => {
    const mix = String.raw`color-mix\(in oklab, var\(--_act\) (\d+)%, var\(--${into}\)\)`;
    const m = new RegExp(
      String.raw`${name}: light-dark\(\s*${mix},\s*${mix}\s*\);`,
    ).exec(css);
    return m && [Number(m[1]), Number(m[2])];
  };
  expect(drawn("--_gate-tint", "card")).toEqual([...WAITING.ground]);
  expect(drawn("--gate-ink", "ink-900")).toEqual([...WAITING.ink]);
});

// A brand's own fill can be light (yellow, lime, cyan carry a dark label), so
// the share of it in the waiting label is what keeps the label readable.
it("a waiting button keeps 4.5:1 for every hue createBrand takes", () => {
  const hex = (h: number, l: number, s: number) => {
    const a = s * Math.min(l, 1 - l);
    const f = (n: number) => {
      const k = (n + h / 30) % 12;
      const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(v * 255)
        .toString(16)
        .padStart(2, "0");
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  };
  const seeds = ["#808080", "#ffffff", "#000000"];
  for (let h = 0; h < 360; h += 30)
    for (const l of [0.35, 0.5, 0.7]) seeds.push(hex(h, l, 0.9));
  const weak: string[] = [];
  for (const primary of seeds) {
    const maps = brandTokenMaps(createBrand({ id: "sweep", primary }).values);
    for (const [i, mode] of (["light", "dark"] as const).entries()) {
      const role = (name: string) =>
        toHex(resolveColor(`var(--${name})`, maps[mode], mode));
      const act = role("au-primary-fill");
      const label = mixOklab(act, WAITING.ink[i]!, role("au-ink-1"));
      const tint = mixOklab(act, WAITING.ground[i]!, role("au-surface-raised"));
      for (const [name, ground] of [
        ["its tint", tint],
        ["the card", role("au-surface-raised")],
        ["the muted ground", role("au-surface-sunken")],
      ] as const)
        if (wcag(label, ground) < 4.5)
          weak.push(
            `${primary} ${mode} on ${name}: ${wcag(label, ground).toFixed(2)}`,
          );
      // The quiet ink moves with the brand, and a bordered act waits in it. In
      // Dark its ground is half the neutral button's layer of white.
      for (const tone of ["critical", "warn"])
        for (const surface of ["raised", "overlay"]) {
          const under = role(`au-surface-${surface}`);
          const ratio = wcag(
            mixOklab(role(`au-${tone}-text`), WAITING.hint, role("au-ink-3")),
            i ? mixSrgb("#ffffff", 4.5, under) : under,
          );
          if (ratio < 4.5)
            weak.push(
              `${primary} ${mode} ${tone} on ${surface}: ${ratio.toFixed(2)}`,
            );
        }
    }
  }
  expect(weak).toEqual([]);
});

describe("Flächen-Leiter", () => {
  // The Nacht card moved down to L 0.21 and the wash with it (L 0.14).
  // The floor is 1.12: the card also carries a hairline ring and a top
  // highlight (--elev-1), so the step is not the only separation any more.
  it("jeder Nacht-Wash-Stop trägt die Karte (≥ 1.12:1)", () => {
    const card = px("--card", DARK);
    const stops = washStops(DARK);
    expect(stops.length, "drei Stops erwartet").toBe(3);
    for (const stop of stops) {
      expect(
        Number(wcag(card, stop).toFixed(3)),
        `Wash-Stop ${stop} gegen Karte ${card} – vor dem Elevation-Pass brach ` +
          `das blaue Ende auf 1.017 zusammen, die Karte lag dort auf dem Grund auf`,
      ).toBeGreaterThanOrEqual(1.12);
    }
  });

  it("the card hairline is a visible edge in both themes", () => {
    for (const [mode, tokens] of MODES) {
      const card = px("--card", tokens);
      const edge = overSurface(tokens["--hairline"]!, card);
      const ratio = Number(wcag(edge, card).toFixed(3));
      expect(
        ratio,
        `${mode}: Hairline ${tokens["--hairline"]} auf ${card} misst ${ratio}`,
      ).toBeGreaterThanOrEqual(1.05);
    }
  });
});

describe("the pill — edge, counter and brand fill", () => {
  /**
   * The pill's own guard, because its three surfaces each fail differently
   * and none of them fits the PAIRS table above:
   *
   *   --pill-edge     is an ALPHA line over whatever the row stands on, so it
   *                   has no single background — it is measured against the
   *                   card AND against every wash stop.
   *   --pill-fill-on  is a GRADIENT, which is not a colour; both stops are
   *                   pulled out and measured separately, because the top one
   *                   is the AA risk (that is exactly where --gradient-cta
   *                   fails, at 3.27:1) and the bottom one is where the fill
   *                   sits against the ground.
   *   --pill-count    is an ordinary surface and could live in PAIRS, but it
   *                   belongs beside the two above: the counter's polarity
   *                   flip is one decision with the fill.
   *
   * The edge is resolved from the token list at the default preset of the
   * edges axis, never repeated here: a quieter default reddens this guard.
   */
  const edgeOn = (ground: string, dark: boolean): string => {
    const mode = dark ? "dark" : "light";
    const edge = resolveColor(
      "var(--au-pill-edge)",
      brandTokenMaps()[mode],
      mode,
    );
    return flatten(edge, resolveColor(ground, {}, mode));
  };

  const fillStops = (tokens: Tokens): string[] =>
    [...tokens["--pill-fill-on"]!.matchAll(/#[0-9a-f]{6}/gi)].map((m) => m[0]);

  it("the edge is the edge of a neutral button, in both themes", () => {
    // A pill, a button and a field in one toolbar row draw one outline.
    for (const [mode, tokens] of MODES)
      expect(tokens["--pill-edge"], mode).toBe("var(--au-button-edge)");
  });

  it("the edge is visible against the card AND against the wash", () => {
    // A floor, not a decoration: the inactive pill is card-white on the wash
    // (1.10–1.13:1), so this line is its ONLY boundary.
    for (const [mode, tokens, dark] of MODES) {
      const grounds: Array<[string, string]> = [
        ["card", px("--card", tokens)],
        ...washStops(tokens).map(
          (s, i) => [`wash stop ${i + 1}`, s] as [string, string],
        ),
      ];
      for (const [what, ground] of grounds) {
        const r = Number(wcag(edgeOn(ground, dark), ground).toFixed(2));
        expect(
          r,
          `${mode}: the edge on the ${what} (${ground}) measures ${r}:1`,
        ).toBeGreaterThanOrEqual(1.4);
      }
    }
  });

  it("white on the active fill holds AA at BOTH gradient stops", () => {
    // --gradient-cta fails exactly here (3.27:1 at its top stop), which is
    // why --pill-fill-on starts one step darker.
    for (const [mode, tokens] of MODES) {
      const stops = fillStops(tokens);
      expect(stops.length, `${mode}: two stops expected`).toBe(2);
      for (const stop of stops) {
        const r = Number(wcag("#ffffff", stop).toFixed(2));
        expect(
          r,
          `${mode}: white on the fill stop ${stop} measures ${r}:1`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("the active fill separates from the ground it stands on", () => {
    for (const [mode, tokens] of MODES) {
      for (const stop of fillStops(tokens)) {
        for (const ground of washStops(tokens)) {
          const r = Number(wcag(stop, ground).toFixed(2));
          expect(
            r,
            `${mode}: fill stop ${stop} against wash stop ${ground} measures ${r}:1`,
          ).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });

  it("the counter digit reads on its own surface, active and inactive", () => {
    for (const [mode, tokens] of MODES) {
      const inactive = Number(
        wcag(px("--ink-700", tokens), px("--pill-count", tokens)).toFixed(2),
      );
      expect(
        inactive,
        `${mode}: --ink-700 on --pill-count measures ${inactive}:1`,
      ).toBeGreaterThanOrEqual(4.5);
      // Active: the badge flips polarity. The shield must NOT be --card —
      // measured 3.33:1 in the night, which is how this line was found.
      const active = Number(
        wcag(
          px("--pill-count-on-ink", tokens),
          px("--pill-count-on", tokens),
        ).toFixed(2),
      );
      expect(
        active,
        `${mode}: --pill-count-on-ink on the --pill-count-on shield measures ${active}:1`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("--control-border identifies an unchecked switch (1.4.11)", () => {
    for (const [mode, tokens] of MODES) {
      const card = px("--card", tokens);
      const border = overSurface(tokens["--control-border"]!, card);
      const r = Number(wcag(border, card).toFixed(2));
      expect(
        r,
        `${mode}: --control-border ${tokens["--control-border"]} on ${card} ` +
          `measures ${r}:1 — an unchecked checkbox is nothing BUT its border`,
      ).toBeGreaterThanOrEqual(3);
    }
  });

  it("the pill family is not repeated in the night block", () => {
    // Five of the six are color-mix formulas over --ink-900/--card, which the
    // night block already flips; --pill-fill-on is the brand fill and keeps
    // its light stops. A repetition here would be a second copy free to drift
    // — the same failure --primary-strong once had against the P3 block.
    for (const t of [
      "--pill-edge",
      "--pill-edge-ring",
      "--pill-fill-hover",
      "--pill-fill-press",
      "--pill-fill-on",
      "--pill-count",
      "--pill-count-on",
      "--pill-count-on-ink",
    ]) {
      expect(
        DARK_ONLY[t],
        `${t} must not be repeated in .dark`,
      ).toBeUndefined();
    }
  });
});

describe("Farbtreue-Invarianten", () => {
  it("--type-ausgabe bleibt von BEIDEN Marken-Pinks unterscheidbar", () => {
    for (const [mode, tokens] of MODES) {
      const plum = px("--type-ausgabe", tokens);
      for (const pink of ["--primary", "--primary-text", "--primary-strong"]) {
        const d = Number(deltaEok(plum, px(pink, tokens)).toFixed(3));
        expect(
          d,
          `${mode}: ${plum} liegt nur ΔE ${d} von ${pink} entfernt. Unter 0.04 ` +
            `lesen die beiden als dieselbe Farbe – und der Plum ist laut Farbvertrag ` +
            `ausdrücklich KEIN Marken-Pink. Diesen Abstand trägt allein die ` +
            `Chroma: der Hue liegt nur 8° auseinander.`,
        ).toBeGreaterThanOrEqual(0.04);
      }
    }
  });

  it("the pinned bg-wash stop really is the worst of the three", () => {
    // The pair above pins „the worst stop" as a computed value. This names the
    // stop, so a repaint that moves the floor from the middle to an edge is a
    // visible change rather than a silently still-green one. A review
    // measured light #f4eeff at 2.800, below --muted's 2.855; the ink stepped
    // to 3.02 here and 3.09 on --muted, so the Light floor is WCAG's 3:1
    // since the review (26.10.2026).
    const expected: Record<string, [string, number]> = {
      Light: ["#f4eeff", 3.0],
      Dark: ["#01081b", 3.97],
    };
    for (const [mode, tokens] of MODES) {
      const ink = px("--ink-300", tokens);
      const stops = washStops(tokens);
      expect(stops.length, `${mode}: drei Stops erwartet`).toBe(3);
      const worst = stops.reduce((a, b) =>
        wcag(ink, a) < wcag(ink, b) ? a : b,
      );
      const [stop, floor] = expected[mode]!;
      expect(
        worst,
        `${mode}: der schlechteste Stopp ist ${worst} (${wcag(ink, worst).toFixed(3)}:1), ` +
          `gepinnt war ${stop}. Entweder die Palette hat sich bewegt oder der Pin ist alt.`,
      ).toBe(stop);
      expect(Number(wcag(ink, worst).toFixed(2))).toBeGreaterThanOrEqual(floor);
    }
    // And the claim that produced the finding: in the light theme the wash sits
    // BELOW --muted. If that ever flips, the sentence in the token comment has
    // to change with it.
    const inkLight = px("--ink-300", LIGHT);
    expect(
      wcag(inkLight, "#f4eeff"),
      "hell: der Wash-Boden soll unter --muted liegen – sonst stimmt der " +
        "Kommentar in aurora.css nicht mehr",
    ).toBeLessThan(wcag(inkLight, px("--muted", LIGHT)));
  });

  it("die Nacht-Ink-Leiter hat unterscheidbare Sprossen", () => {
    const rungs = ["--ink-300", "--ink-500", "--ink-700", "--ink-900"].map(
      (t) => hexToOklch(px(t, DARK)).L,
    );
    for (let i = 1; i < rungs.length; i++) {
      const gap = Number((rungs[i]! - rungs[i - 1]!).toFixed(3));
      expect(
        gap,
        `Sprosse ${i} liegt nur ΔL ${gap} über der darunter – eine Leiter mit ` +
          `ununterscheidbaren Stufen ist keine Leiter. Genau daran wäre eine ` +
          `flächige Lc-75-Hebung gescheitert: ink-500 wäre auf ink-700 gelandet.`,
      ).toBeGreaterThanOrEqual(0.04);
    }
  });
});

describe("Sphere identity is its own colour family", () => {
  /**
   * THE RULE, in one sentence: a sphere hue may never BE a meaning hue.
   *
   * One token per sphere now serves badge, dot, tile swatch and chart bar share ONE token per
   * sphere, and the test at the bottom of this file still pins that wiring.
   * What it could not fix is that two of those tokens pointed at values the
   * money palette already owned: `--sphere-ideeller` was byte-identical to
   * `--type-einnahme` and `--sphere-wirtschaftlich` to `--type-spende`. So a
   * green amount stood beside a green sphere badge, and on the dashboard the
   * green bar read as „income" and the violet one as „donations" — an
   * identity token doing a status token's job, the colour rule in
   * reverse. The audit called the equality pin below the pin of the defect;
   * it pinned the truth, and the truth was wrong.
   *
   * Three guards, because equality and closeness fail differently:
   *
   *  · NO EQUALITY. No `--sphere-*` and no `--dataviz-series-*` value may
   *    equal a meaning, severity or brand value, in either theme. This is the
   *    defect an earlier fix closed, stated so it cannot come back.
   *  · HUE SPREAD. The four spheres stay at least 30° apart from EACH OTHER
   *    in OKLCH hue. A categorical set whose members share a hue is not a
   *    set. Measured minimum on 25.10.2026: 56° Light / 68° Dark, so the bar
   *    has real headroom and is not merely a photograph of the status quo.
   *  · DISTANCE FLOOR. Byte equality was not enough: a first revision put the Dark
   *    Zweckbetrieb (#8d96fd) ΔEok 0.043 from the Spende violet (#a78bfa),
   *    0.006 under deuteranopia, and the equality guard stayed green. Every
   *    sphere now keeps ΔEok >= 0.10 from every money, status, selection and
   *    brand mark in both themes, and >= 0.08 under protan and deutan from the
   *    cool marks it shares a row with (Spende, info, selection), the family
   *    where the collision happened. Under CVD the warm spheres meet the red
   *    and green marks (olive against critical is 0.02 for a protanope); no
   *    four-hue set clears that, and every status mark ships with an icon and
   *    a label, every sphere badge with its name.
   *
   * ONE NAMED EXCEPTION: terracotta against the Light warn mark
   * (`--sev-warn-accent` #ba7c16) has a 0.06 floor, measured 0.062. Moving
   * terracotta further from amber puts it on the critical red or under the
   * protan floor against olive; the warn mark never appears without its
   * icon and label. Lowered from 0.075 in the review
   * (26.10.2026): the mark stepped darker to hold 3:1 on the --muted hover
   * ground, which a WCAG floor requires and a ΔE preference does not.
   */
  // The floors and lists live in helpers/sphere-gates.ts, shared with the
  // a palette specimen so an option there shows what this block says.
  const SPHERES = SPHERE_IDS;
  const FOREIGN = SPHERE_FOREIGN;
  const MIN_HUE_GAP = SPHERE_GATES.hueGap;
  const NEIGHBOURS = SPHERE_NEIGHBOURS;
  const COOL = SPHERE_COOL;
  const NEIGHBOUR_FLOOR = SPHERE_GATES.neighbour;
  const NEIGHBOUR_CVD_FLOOR = SPHERE_GATES.neighbourCvd;

  it.each(MODES)(
    "%s: no sphere colour is a meaning, a severity or the brand",
    (mode, tokens) => {
      for (const s of SPHERES) {
        for (const own of [`--sphere-${s}`, `--dataviz-series-${s}`]) {
          const value = px(own, tokens);
          for (const foreign of FOREIGN) {
            expect(
              px(foreign, tokens),
              `${mode}: ${own} resolves to ${value}, byte-identical to ` +
                `${foreign}. A sphere is WHERE the money sits, a type is WHAT ` +
                `it is — one colour cannot answer both questions on the same ` +
                `row. Pick a hue no meaning token owns (see the colour-family ` +
                `comment in aurora.css).`,
            ).not.toBe(value);
          }
        }
      }
    },
  );

  it.each(MODES)(
    "%s: every sphere keeps ΔEok 0.10 from the money, status and selection marks",
    (mode, tokens, dark) => {
      for (const s of SPHERES) {
        const own = px(`--sphere-${s}`, tokens);
        for (const mark of NEIGHBOURS) {
          const other = px(mark, tokens);
          const d = Number(deltaEok(own, other).toFixed(3));
          expect(
            d,
            `${mode}: --sphere-${s} ${own} is only ΔEok ${d} from ${mark} ` +
              `${other}. A sphere dot beside a money glyph or a status dot ` +
              `must not read as the same colour.`,
          ).toBeGreaterThanOrEqual(neighbourFloor(s, mark, dark));
        }
        for (const mark of COOL) {
          const other = px(mark, tokens);
          for (const kind of ["protan", "deutan"] as const) {
            const d = Number(deltaEokCvd(own, other, kind).toFixed(3));
            expect(
              d,
              `${mode}: --sphere-${s} and ${mark} collapse under ${kind} ` +
                `(ΔEok ${d})`,
            ).toBeGreaterThanOrEqual(NEIGHBOUR_CVD_FLOOR);
          }
        }
      }
    },
  );

  it("… and the distance floor would see the round-1 Dark indigo (counter-check)", () => {
    // Dark Zweckbetrieb and Spende as shipped.
    expect(deltaEok("#8d96fd", "#a78bfa")).toBeLessThan(NEIGHBOUR_FLOOR);
    expect(deltaEokCvd("#8d96fd", "#a78bfa", "deutan")).toBeLessThan(
      NEIGHBOUR_CVD_FLOOR,
    );
  });

  it("… and the equality guard would see the relapse (counter-check)", () => {
    // The exact earlier value, put back into a THROWAWAY token map: the
    // guard above must be able to tell this apart from today's file, or it is
    // decoration. Building the map here rather than editing aurora.css keeps
    // the counter-check runnable on every CI run (a guard needs a red probe
    // that lives next to it).
    const relapsed: Tokens = {
      ...LIGHT,
      "--dataviz-series-ideeller": "#1f9e76",
    };
    expect(px("--sphere-ideeller", relapsed)).toBe(
      px("--type-einnahme", relapsed),
    );
    // …while the shipped file does NOT have that property.
    expect(px("--sphere-ideeller", LIGHT)).not.toBe(
      px("--type-einnahme", LIGHT),
    );
  });

  it.each(MODES)(
    `%s: the four spheres stay ≥ ${MIN_HUE_GAP}° apart in hue`,
    (mode, tokens) => {
      const hues = SPHERES.map((s) => ({
        s,
        H: hexToOklch(px(`--sphere-${s}`, tokens)).H,
      }));
      for (let i = 0; i < hues.length; i++) {
        for (let j = i + 1; j < hues.length; j++) {
          const gap = Number(
            Math.abs(deltaHue(hues[i]!.H, hues[j]!.H)).toFixed(2),
          );
          expect(
            gap,
            `${mode}: ${hues[i]!.s} and ${hues[j]!.s} are only ${gap}° apart. ` +
              `Four spheres share every list, every legend and every bar ` +
              `chart in the app; two of them in one hue family is a set with ` +
              `three members and a rounding error.`,
          ).toBeGreaterThanOrEqual(MIN_HUE_GAP);
        }
      }
    },
  );

  /**
   * Owner decision (24.10.2026): the Sphären were re-spaced with the dataviz
   * skill's validate_palette.js (`--pairs all`, both themes). These gates
   * restate its separation checks offline, so a later nudge cannot undo the
   * re-step quietly: every pair at least ΔEok 0.15 apart under normal vision
   * and 0.12 under protanopia, deuteranopia and tritanopia, the owner's bar for
   * the pick (the validator's own target is 0.08, and it does not check
   * tritanopia at all; the 25.10.2026 pass raised tritan from 0.10 to the same 0.12
   * by darkening Zweckbetrieb away from olive). The 3:1 checks are covered
   * by the role-pair walk. The validator's Dark lightness band (0.48 to 0.67)
   * is deliberately not restated: the Dark Zweckbetrieb has to sit at L 0.58,
   * below the Spende violet and the info blue, and the light pair above
   * info, which leaves no room inside the band.
   */
  const pairsOf = <T>(xs: readonly T[]) =>
    xs.flatMap((a, i) => xs.slice(i + 1).map((b) => [a, b] as const));

  it.each(MODES)(
    "%s: every sphere pair is ΔEok ≥ 0.15 apart, ≥ 0.12 under protan, deutan and tritan",
    (mode, tokens) => {
      for (const [a, b] of pairsOf(SPHERES)) {
        const ca = px(`--sphere-${a}`, tokens);
        const cb = px(`--sphere-${b}`, tokens);
        const normal = Number(deltaEok(ca, cb).toFixed(3));
        expect(
          normal,
          `${mode}: ${a} ${ca} and ${b} ${cb} are only ΔEok ${normal} apart`,
        ).toBeGreaterThanOrEqual(SPHERE_GATES.mark);
        for (const kind of ["protan", "deutan", "tritan"] as const) {
          const d = Number(deltaEokCvd(ca, cb, kind).toFixed(3));
          expect(
            d,
            `${mode}: ${a} and ${b} collapse under ${kind} (ΔEok ${d})`,
          ).toBeGreaterThanOrEqual(SPHERE_GATES.markCvd);
        }
      }
    },
  );

  /**
   * The badge inks carry the sphere NAME as text, so their floor is lower
   * than the marks': ΔEok >= 0.12 under normal vision
   * and >= 0.09 under protan, deutan and tritan. Measured lows: Tag
   * vermögen~wirtschaftlich protan 0.092, Zweckbetrieb~wirtschaftlich tritan
   * 0.095; Nacht 0.098. docs/design/kit/dataviz.md states the same floor.
   */
  it.each(MODES)(
    "%s: every sphere ink pair is ΔEok ≥ 0.12 apart, ≥ 0.09 under protan, deutan and tritan",
    (mode, tokens) => {
      for (const [a, b] of pairsOf(SPHERES)) {
        const ca = px(`--sphere-${a}-ink`, tokens);
        const cb = px(`--sphere-${b}-ink`, tokens);
        expect(
          Number(deltaEok(ca, cb).toFixed(3)),
          `${mode}: ${a} ink and ${b} ink`,
        ).toBeGreaterThanOrEqual(SPHERE_GATES.ink);
        for (const kind of ["protan", "deutan", "tritan"] as const) {
          expect(
            Number(deltaEokCvd(ca, cb, kind).toFixed(3)),
            `${mode}: ${a} ink and ${b} ink under ${kind}`,
          ).toBeGreaterThanOrEqual(SPHERE_GATES.inkCvd);
        }
      }
    },
  );

  /**
   * Info beside every sphere, not only Zweckbetrieb: a
   * StatusPill and a SphereBadge share list rows. Zweckbetrieb is held to
   * 0.12 below. Ideeller petrol cannot reach 0.12 from the info blue: it sits
   * between the Einnahme green (frozen by charts and mail) and the info blue
   * (the owner's info-blue value), and a search of every in-gamut petrol that keeps its
   * other floors topped out at 0.113 (Tag). So the floor for the other three
   * is the neighbour floor, 0.10, with 0.07 under colour-vision deficiency
   * (measured low: Nacht tritan 0.074) and 0.085 for info text against the
   * sphere ink (Tag 0.090); the label always names both. dataviz.md records
   * the exception.
   */
  it.each(MODES)(
    "%s: the info blue keeps its distance from every sphere, mark and text",
    (mode, tokens) => {
      const info = px("--sev-info", tokens);
      const text = px("--sev-info-text", tokens);
      for (const s of SPHERES) {
        const mark = px(`--sphere-${s}`, tokens);
        const ink = px(`--sphere-${s}-ink`, tokens);
        expect(
          Number(deltaEok(info, mark).toFixed(3)),
          `${mode}: --sev-info vs --sphere-${s}`,
        ).toBeGreaterThanOrEqual(SPHERE_GATES.info);
        for (const kind of ["protan", "deutan", "tritan"] as const) {
          expect(
            Number(deltaEokCvd(info, mark, kind).toFixed(3)),
            `${mode}: --sev-info vs --sphere-${s} under ${kind}`,
          ).toBeGreaterThanOrEqual(SPHERE_GATES.infoCvd);
        }
        expect(
          Number(deltaEok(text, ink).toFixed(3)),
          `${mode}: --sev-info-text vs --sphere-${s}-ink`,
        ).toBeGreaterThanOrEqual(SPHERE_GATES.infoText);
      }
    },
  );

  /**
   * An owner decision put info on a real blue (h 250) and asked it to stay clear of
   * Zweckbetrieb. The surfaces people compare are a StatusPill (info text on
   * the info tint, an info dot) beside a SphereBadge (Zweckbetrieb ink on its
   * tint) in one list row, so every part is measured, not only the marks.
   * Zweckbetrieb is indigo (h 277) and the darkest sphere for this. The
   * floors are one principled bar, not the shipped values: ink and mark
   * ΔEok >= 0.12 in both themes (25.10.2026: the Sphären pair bar, stricter
   * than the 0.10 neighbour floor, because this pair shares a hue family),
   * plus a 20° hue gap. A 13 to 18 % tint cannot carry a perceptual step (compare the
   * brand/critical tint floor), so the tint floor only asks the two not to
   * be the same colour; the ink, the dot and the hue gap carry the
   * distinction. Ideeller is the other cool sphere, so its dot is held to the
   * same mark floor.
   */
  // text: info text vs Zweckbetrieb ink [Light, Dark]; mark: the dots;
  // tint: info tint vs Zweckbetrieb tint.
  const INFO_VS_ZWECK = SPHERE_GATES.infoVsZweck;
  it.each(MODES)(
    "%s: the info blue stays clear of Zweckbetrieb in text, mark and tint",
    (mode, tokens, dark) => {
      const i = dark ? 1 : 0;
      const parts = [
        ["text", "--sev-info-text", "--sphere-zweckbetrieb-ink"],
        ["mark", "--sev-info", "--sphere-zweckbetrieb"],
        ["tint", "--sev-info-tint", "--sphere-zweckbetrieb-tint"],
        ["mark", "--sev-info", "--sphere-ideeller"],
      ] as const;
      for (const [part, info, zweck] of parts) {
        // Ideeller is held to the neighbour floor; the 0.12 bar is the
        // Zweckbetrieb pair's.
        const floor =
          zweck === "--sphere-ideeller"
            ? SPHERE_GATES.info
            : INFO_VS_ZWECK[part][i];
        const d = Number(
          deltaEok(px(info, tokens), px(zweck, tokens)).toFixed(3),
        );
        expect(d, `${mode}: ${info} vs ${zweck}`).toBeGreaterThanOrEqual(floor);
      }
      const gap = Math.abs(
        deltaHue(
          hexToOklch(px("--sev-info-text", tokens)).H,
          hexToOklch(px("--sphere-zweckbetrieb-ink", tokens)).H,
        ),
      );
      expect(
        gap,
        `${mode}: info and Zweckbetrieb hue gap`,
      ).toBeGreaterThanOrEqual(SPHERE_GATES.infoZweckHue);
    },
  );

  it("… and the info guard would see the round-0 pair (counter-check)", () => {
    // Info text oklch(0.45 0.13 250) against the h 255 Zweckbetrieb ink as
    // shipped before this round: 0.041 in Light.
    expect(deltaEok("#00579a", "#185faf")).toBeLessThan(INFO_VS_ZWECK.text[0]);
  });

  it("… and the separation gate would see the pre-re-spacing Tag set (counter-check)", () => {
    // Petrol and blue as shipped before the re-spacing: 0.143 apart, under the floor.
    expect(deltaEok("#0f8aa0", "#3b82f6")).toBeLessThan(SPHERE_GATES.mark);
    // Olive and terracotta before the re-spacing under protanopia: 0.053, under the
    // colour-blind floor between two spheres.
    expect(deltaEokCvd("#616e0f", "#c2683f", "protan")).toBeLessThan(
      SPHERE_GATES.markCvd,
    );
  });

  it("… and the hue guard would see a collapsed pair (counter-check)", () => {
    // Wirtschaftlich moved onto the vermoegen hue — the shape of „somebody
    // picked a second warm tone" — again in a throwaway map.
    const collapsed: Tokens = {
      ...LIGHT,
      "--dataviz-series-wirtschaftlich": "#c26b3f",
    };
    const gap = Math.abs(
      deltaHue(
        hexToOklch(px("--sphere-vermoegen", collapsed)).H,
        hexToOklch(px("--sphere-wirtschaftlich", collapsed)).H,
      ),
    );
    expect(gap).toBeLessThan(MIN_HUE_GAP);
    // …and the shipped file clears it.
    const real = Math.abs(
      deltaHue(
        hexToOklch(px("--sphere-vermoegen", LIGHT)).H,
        hexToOklch(px("--sphere-wirtschaftlich", LIGHT)).H,
      ),
    );
    expect(real).toBeGreaterThanOrEqual(MIN_HUE_GAP);
  });
});

describe("Tint-Formel", () => {
  /**
   * ONE tint formula for every tinted surface, both themes:
   *   color-mix(in oklab, <accent> var(--tint-mix[-money]), var(--tint-ground))
   * Tag mixes 13 % into the card; Nacht mixes 18 % into the card's lightness WITHOUT its violet
   * chroma (--tint-ground), mixed in oklab. Why not oklch into the card, as
   * the spec first wrote it: hue interpolates by percentage there, so a 20 %
   * tint lands 80 % of the way to the violet card hue (the warn tint turned
   * H 321°, success H 266°). Over an achromatic ground in oklab the hue is the
   * accent's own by construction.
   *
   * ±1 LSB: these hexes are computed offline (helpers/color.ts); Chromium
   * occasionally rounds one step differently. Compare the rule, not a pixel.
   */
  const EXPECTED: Record<string, string> = {
    "--money-expense-tint": "#f9ecf1",
    "--type-einnahme-tint": "#ebf5f1",
    "--type-spende-tint": "#f0edff",
    "--sev-critical-tint": "#ffe6e3",
    "--sev-warn-tint": "#fff3e6",
    // --sev-success-tint is an alias of --positive-tint since the one green.
    "--positive-tint": "#e2ede7",
  };
  const TINTS = [
    "--brand-tint",
    "--sev-critical-tint",
    "--sev-warn-tint",
    "--sev-info-tint",
    "--positive-tint",
    "--neutral-tint",
    "--open-tint",
    "--money-expense-tint",
    "--type-einnahme-tint",
    "--type-spende-tint",
    "--dataviz-series-ideeller-tint",
    "--dataviz-series-zweckbetrieb-tint",
    "--dataviz-series-vermoegen-tint",
    "--dataviz-series-wirtschaftlich-tint",
  ];
  // A status tint takes its space, and in Light its share, from the tones axis.
  const FORMULA =
    /^color-mix\(\s*in (?:oklab|var\(--au-tones-mix\)),\s*var\((--[\w-]+)\) var\(--(?:au-tint-mix|tint-mix-money|au-tones-(?:critical|warn|success)-tint)\),\s*var\(--au-tint-plane\)\s*\)$/;
  const STATUS = /critical|warn|positive/;
  // The neutral and the open tint are quiet surfaces as well: the formula is the
  // whole of them under `data-aurora-quiet="fixed"`, and gives way to a look of that axis.
  const QUIET = ["--neutral-tint", "--open-tint"];
  const WRAPPED =
    /^color-mix\(in srgb, (color-mix\(.*\)) var\(--au-quiet-fixed\), var\(--au-quiet-ground\)\)$/;
  const formulaOf = (token: string) =>
    QUIET.includes(token)
      ? (LIGHT[token]!.match(WRAPPED)?.[1] ?? "")
      : LIGHT[token]!;

  it.each(Object.entries(EXPECTED))("%s löst hell auf %s auf", (token, hex) => {
    expect(px(token, LIGHT)).toBe(hex);
  });

  it("every tint carries the formula, declared once in the Tag block", () => {
    for (const token of TINTS) {
      expect(formulaOf(token), `${token} soll die Formel tragen`).toMatch(
        FORMULA,
      );
      if (STATUS.test(token))
        expect(DARK[token], token).toBe(
          LIGHT[token]!.replace(
            /var\(--au-tones-(?:critical|warn|success)-tint\)/,
            // In Dark critical takes more, so an error is no warning's brown.
            token === "--sev-critical-tint" ? "24%" : "var(--au-tint-mix)",
          ),
        );
      else
        expect(
          DARK_ONLY[token],
          `${token} must not be restated in Nacht`,
        ).toBeUndefined();
    }
    // By default the formula is all there is of a quiet tint, in both modes.
    for (const mode of [LIGHT, DARK])
      expect(mode["--au-quiet-fixed"]).toBe("100%");
    // The ground is the card's in Light, on every plane.
    expect(LIGHT["--au-tint-plane"]).toBe("var(--au-tint-ground)");
    expect(LIGHT["--tint-mix"]).toBe("13%");
    // Money is lighter in Tag: the Einnahme mark holds 3:1 on its tint.
    expect(LIGHT["--tint-mix-money"]).toBe("10%");
    expect(DARK_ONLY["--tint-mix"]).toBe("18%");
    expect(DARK_ONLY["--tint-mix-money"]).toBe("18%");
  });

  it.each(MODES)(
    "%s: every tint keeps its own accent's hue (drift ≤ 7°)",
    (mode, tokens) => {
      for (const token of TINTS) {
        const accent = formulaOf(token).match(FORMULA)![1]!;
        const a = hexToOklch(px(accent, tokens));
        // the neutral, open and slate-info greys have too little hue to keep
        if (a.C < 0.05) continue;
        const drift = Math.abs(deltaHue(a.H, hexToOklch(px(token, tokens)).H));
        expect(
          Number(drift.toFixed(1)),
          `${mode}: ${token} liegt ${drift.toFixed(1)}° neben ${accent}`,
        ).toBeLessThanOrEqual(7); // 8-bit rounding at tint chroma ≈ 0.02 alone moves hue ~5°
      }
    },
  );

  it("… and the hue guard sees the oklch-into-card relapse (counter-check)", () => {
    // The formula the spec first named, measured: the Nacht warn tint.
    const relapse = mixOklch(px("--sev-warn", DARK), 18, px("--card", DARK));
    const drift = Math.abs(
      deltaHue(hexToOklch(px("--sev-warn", DARK)).H, hexToOklch(relapse).H),
    );
    expect(drift).toBeGreaterThan(5);
  });
});

describe("Der Marken-Verlauf trägt sein Label", () => {
  /**
   * A GRADIENT IS NOT A COLOUR, and that is exactly how this one went
   * unmeasured. The table above pins hex pairs; `--gradient-brand` is three
   * stops and everything between them, so no row could hold it — while the one
   * CTA of every public sign-in and Auslagen screen (then `Button variant="brand"`, since removed)
   * painted white on it. Measured: 3.61 / 3.96 / 3.68:1, below AA on all three.
   *
   * Two things are pinned here. The FILL under a white label
   * (`--gradient-brand-strong`) must hold AA at every point along the ramp, not
   * merely at the stops — two stops can pass while the interpolation between
   * them dips, and the label sits wherever the button happens to be wide. And
   * the bare surface (`--gradient-brand`) keeps the 3:1 non-text bar, because a
   * 2px spine is a graphical object (WCAG 1.4.11).
   */
  const stopsOf = (token: string, mode: Tokens): string[] => {
    const raw = mode[token];
    if (raw === undefined) throw new Error(`Token not declared: ${token}`);
    const stops = [...raw.matchAll(/#[0-9a-f]{6}/gi)].map((m) => m[0]!);
    if (stops.length < 2)
      throw new Error(`${token} hat ${stops.length} Stops – kein Verlauf`);
    return stops;
  };

  /**
   * The worst white-on-fill ratio ANYWHERE along the ramp. CSS interpolates a
   * gradient in sRGB unless told otherwise, so this walks the same path the
   * browser paints; `positions` are the stop offsets of the declaration.
   */
  const worstAlong = (stops: string[], positions: number[]) => {
    let worst = { ratio: Infinity, colour: stops[0]!, at: 0 };
    for (let t = 0; t <= 200; t++) {
      const p = t / 200;
      let i = 0;
      while (i < positions.length - 2 && p > positions[i + 1]!) i++;
      const span = positions[i + 1]! - positions[i]!;
      const f = span === 0 ? 0 : (p - positions[i]!) / span;
      const a = hexToRgb(stops[i]!);
      const b = hexToRgb(stops[i + 1]!);
      const colour = rgbToHex([
        a[0] + (b[0] - a[0]) * f,
        a[1] + (b[1] - a[1]) * f,
        a[2] + (b[2] - a[2]) * f,
      ]);
      const ratio = wcag("#ffffff", colour);
      if (ratio < worst.ratio) worst = { ratio, colour, at: p };
    }
    return worst;
  };

  // The declaration's own offsets: `linear-gradient(92deg, A, B 55%, C)`.
  const POSITIONS = [0, 0.55, 1];

  describe.each(MODES)("%s", (mode, tokens) => {
    it("white on gradient-brand-strong holds AA at EVERY point of the ramp", () => {
      const stops = stopsOf("--gradient-brand-strong", tokens);
      const worst = worstAlong(stops, POSITIONS);
      expect(
        Number(worst.ratio.toFixed(2)),
        `${mode}: das dunkelste Weiß-auf-Marke liegt bei ${worst.colour} ` +
          `(${(worst.at * 100).toFixed(0)} % der Rampe) und misst ` +
          `${worst.ratio.toFixed(2)}:1. Dieser Verlauf trägt das Label der ` +
          `einen CTA auf jedem öffentlichen Screen – er ist eine Textfläche, ` +
          `keine Dekoration.`,
      ).toBeGreaterThanOrEqual(4.5);
    });

    it("white on the CTA duo (--c-duo) holds AA at every stop and between them", () => {
      // The decision keeps the duo gradient under the white CTA label. Its stops are
      // var() references, so they are resolved here rather than read as hex.
      const raw = tokens["--c-duo"]!;
      const refs = [...raw.matchAll(/var\((--[\w-]+)\)\s+(\d+)%/g)];
      expect(refs.length, `${mode}: --c-duo stops`).toBeGreaterThanOrEqual(2);
      const stops = refs.map((m) => px(m[1]!, tokens));
      const positions = refs.map((m) => Number(m[2]) / 100);
      for (const stop of stops) {
        expect(
          Number(wcag("#ffffff", stop).toFixed(2)),
          `${mode}: white on duo stop ${stop}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
      const worst = worstAlong(stops, positions);
      expect(
        Number(worst.ratio.toFixed(2)),
        `${mode}: white on the duo at ${worst.colour} (${(worst.at * 100).toFixed(0)} %)`,
      ).toBeGreaterThanOrEqual(4.5);
    });

    it("every single stop holds AA, not merely the average", () => {
      for (const stop of stopsOf("--gradient-brand-strong", tokens)) {
        expect(
          Number(wcag("#ffffff", stop).toFixed(2)),
          `${mode}: Stop ${stop} misst ${wcag("#ffffff", stop).toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("the gradient's APCA ratchet cannot fall", () => {
      // Measured Lc 76 / 78 / 78 — the ratchet may rise, never fall.
      for (const stop of stopsOf("--gradient-brand-strong", tokens)) {
        expect(
          Math.round(lc("#ffffff", stop)),
          `${mode}: Stop ${stop} ist unter Lc 76 gefallen`,
        ).toBeGreaterThanOrEqual(76);
      }
    });

    it("the chroma each stop gives up is the gamut's price, not a repaint", () => {
      // Stop 0 loses 7 % of its chroma because at L 0.584 on 359.5° sRGB has no
      // more to give; the other two keep theirs. Pinned as a CEILING per stop
      // so a future hand cannot quietly desaturate the brand and call it the
      // gamut, and as a floor so it cannot drift the other way either.
      const bare = stopsOf("--gradient-brand", tokens);
      const strong = stopsOf("--gradient-brand-strong", tokens);
      const lost = bare.map((hex, i) => {
        const a = hexToOklch(hex);
        const b = hexToOklch(strong[i]!);
        return (a.C - b.C) / a.C;
      });
      expect(lost[0]!, "pink stop: chroma given up to the gamut").toBeLessThan(
        0.09,
      );
      expect(
        lost[0]!,
        "pink stop: chroma given up to the gamut",
      ).toBeGreaterThan(0.05);
      for (const i of [1, 2]) {
        expect(
          Math.abs(lost[i]!),
          `stop ${i} has gamut room and must keep its chroma`,
        ).toBeLessThan(0.02);
      }
    });

    it("gradient-brand stays a bare surface above the 3:1 bar", () => {
      // Nothing is painted on it any more (the role guard below holds that),
      // but a 2px spine is a graphical object and has to lift off the ground.
      for (const stop of stopsOf("--gradient-brand", tokens)) {
        expect(
          Number(wcag(stop, px("--card", tokens)).toFixed(2)),
          `${mode}: ${stop} auf --card`,
        ).toBeGreaterThanOrEqual(3);
      }
    });

    it("the strong ramp is the SAME gradient, only darker", () => {
      // A „darker pink" must not become a different brand. Hue exact (±1°),
      // the distance small (ΔEok < 0.12), the lightness genuinely lower.
      //
      // CHROMA is pinned separately below, and deliberately NOT as „exact":
      // the token comment used to claim hue AND chroma were held, and at the
      // pink stop that is not what the gamut allows. A comment
      // that overstates what a value does is the thing the next hand believes.
      const bare = stopsOf("--gradient-brand", tokens);
      const strong = stopsOf("--gradient-brand-strong", tokens);
      expect(strong).toHaveLength(bare.length);
      for (let i = 0; i < bare.length; i++) {
        const a = hexToOklch(bare[i]!);
        const b = hexToOklch(strong[i]!);
        expect(b.H, `Stop ${i}: Hue gewandert`).toBeCloseTo(a.H, 0);
        expect(b.L, `Stop ${i}: nicht dunkler`).toBeLessThan(a.L);
        expect(
          Number(deltaEok(bare[i]!, strong[i]!).toFixed(3)),
          `Stop ${i}: ΔEok – das ist eine andere Farbe, keine Stufe`,
        ).toBeLessThan(0.12);
      }
    });
  });
});

describe("P3-Kopfraum", () => {
  /**
   * Vitest renders no @media (color-gamut: p3), so nobody would notice the
   * block vanishing or a stop drifting. Only BARE brand surfaces get
   * the headroom; every text-bearing fill stays sRGB so the measured
   * contrast holds on every screen.
   */
  const P3 = block("@media (color-gamut: p3)");

  it("--brand-vivid gets the lifted value; --primary stays the sRGB AA fill", () => {
    expect(declMap(P3)["--au-identity"]).toBe("oklch(0.656 0.273 359.5)");
    // Owner decision (24.10.2026): --primary carries white, so it is the AA fill and
    // takes no P3 lift; the vivid pink stays identity-only. Both old names
    // are the one fill token.
    expect(LIGHT["--primary"]).toBe(LIGHT["--au-primary-fill"]);
    expect(LIGHT["--primary-strong"]).toBe(LIGHT["--au-primary-fill"]);
  });

  it("the bare brand ramp is set in the P3 block", () => {
    expect(declMap(P3)["--au-gradient-brand"]).toContain("oklch(");
  });

  it("L and H stay exactly at the sRGB values (only chroma moves)", () => {
    const [, L, , H] = declMap(P3)["--au-identity"]!.match(
      /oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/,
    )!;
    const ref = hexToOklch("#ff1e8c");
    expect(Number(L)).toBeCloseTo(ref.L, 2);
    expect(Number(H)).toBeCloseTo(ref.H, 0);
  });

  it("carries the bare brand surfaces and nothing that bears text", () => {
    const m = declMap(P3);
    expect(Object.keys(m).sort()).toEqual([
      "--au-gradient-brand",
      "--au-identity",
    ]);
    for (const t of [
      "--au-primary-fill",
      "--au-primary-partner",
      "--au-pill-fill-on",
    ]) {
      expect(m[t], `${t} bears text and stays sRGB`).toBeUndefined();
    }
  });

  it("the P3 block does not lock the night theme out", () => {
    // `[data-theme="aurora"].dark` is more specific than the media block's
    // selector: restating the pinks in Nacht would cut the headroom there.
    for (const t of ["--primary", "--brand-vivid", "--primary-strong"]) {
      expect(
        DARK_ONLY[t],
        `${t} must not be restated in .dark`,
      ).toBeUndefined();
    }
  });
});

describe("Role boundaries — which tone does which job", () => {
  /**
   * The three findings of the night sweep were NOT broken
   * tokens but tokens in the wrong role: a decoration rung used as running
   * text, a brand accent used as text, a foreign palette on paper. A contrast
   * value alone cannot guard that — the colour was, after all, „correct". So
   * the roles stand here as source guards.
   *
   * Both guards read the source WITHOUT comments (a guard that fires on its own rationale gets defused at the first false alarm instead of being obeyed) and each carries a self-test showing it would see the banned case
   * at all.
   */
  // The application's src/ when the tree has one, and Aurora's package sources.

  function* walk(dir: string): Generator<string> {
    for (const entry of readdirSync(dir)) {
      if (entry === "node_modules" || entry.startsWith(".")) continue;
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) yield* walk(full);
      else if (full.endsWith(".svelte") || full.endsWith(".ts")) yield full;
    }
  }

  const sources = sourceRootsAbs()
    .flatMap((root) => [...walk(root)])
    .map((f) => ({ rel: relative(REPO, f), body: readStripped(f) }));

  const hits = (re: RegExp) =>
    sources.filter((s) => re.test(s.body)).map((s) => s.rel);

  // The accent as TEXT — 3.38:1 light, and it alone: plum reads 5.40:1, violet
  // 5.70:1. Money keeps its type colour; the green just wears it as ink-aa.
  const GREEN_AS_TEXT = /\btext-type-einnahme\b(?!-)/;
  it("the Einnahme green is never set as a text utility", () => {
    expect(
      hits(GREEN_AS_TEXT),
      "text-type-einnahme measures 3.38:1 as a glyph on white. For TEXT the " +
        "tone is text-einnahme-ink-aa (5.30:1 rest / 4.77:1 hover); the raw " +
        "accent stays for marks (bg-type-einnahme, bars, dots).",
    ).toEqual([]);
  });
  it("… and this guard would see the case (counter-check)", () => {
    expect(GREEN_AS_TEXT.test('class="text-type-einnahme"')).toBe(true);
    // The tint is not a hit — otherwise the guard would be useless.
    expect(GREEN_AS_TEXT.test('class="bg-type-einnahme-tint"')).toBe(false);
  });

  // The critical FILL used as ink. `--sev-critical` is tuned to sit
  // BEHIND white on buttons and badges; as 12 px glyphs on the card it measures
  // 4.83:1 light and 3.37:1 dark. The reading tone of the same family is
  // `--sev-critical-text`, and FieldGroup — the single source for every form
  // error — paints with it. The pattern also catches `hover:`, because a hover
  // step on a danger surface is where this class of finding hides.
  const CRITICAL_AS_TEXT = /\btext-severity-critical\b(?!-)/;
  it("the critical fill is never set as a text utility", () => {
    expect(
      hits(CRITICAL_AS_TEXT),
      "text-severity-critical measures 3.37:1 as 12 px ink on the night card. " +
        "For TEXT (and for the glyphs that stand beside it — the required " +
        "asterisk, an error-state icon) the tone is text-severity-critical-text " +
        "(6.47:1 / 6.52:1); the raw fill stays for surfaces (bg-, border-, ring-).",
    ).toEqual([]);
  });
  it("… and this guard would see the case (counter-check)", () => {
    expect(CRITICAL_AS_TEXT.test('class="text-severity-critical"')).toBe(true);
    expect(CRITICAL_AS_TEXT.test('class="hover:text-severity-critical"')).toBe(
      true,
    );
    // Neither the tone this guard asks for nor the fill on its own surfaces may
    // be a hit — otherwise it would forbid its own remedy.
    expect(CRITICAL_AS_TEXT.test('class="text-severity-critical-text"')).toBe(
      false,
    );
    expect(CRITICAL_AS_TEXT.test('class="bg-severity-critical-tint"')).toBe(
      false,
    );
  });

  /**
   * THE SAME BAN, UNDER THE TOKEN'S SECOND NAME.
   *
   * `aurora.css` says `--destructive: var(--sev-critical)`. So
   * `text-destructive` is the fill above, aliased — and the guard one block up
   * cannot see it. The sweep that knew only the first name left five ink lines
   * painting 4.83:1 light and 3.18:1 dark, including two different reds for the
   * same required asterisk on one form. A guard that promises „this cannot
   * drift back" while a second name is unguarded promises nothing.
   *
   * The fill on its OWN tint (`bg-destructive/10 text-destructive`) is NOT
   * correct by design: it measures 4.14:1 Tag and 2.97:1 Nacht in a dialog,
   * so the app's error banners moved to
   * `text-severity-critical-text`, and the Kit Button and Badge moved their
   * `destructive` variants to `bg-destructive-tint text-destructive-text`.
   * No file is exempt any more.
   */
  const DESTRUCTIVE_AS_INK = /text-destructive(?![-\w/])/;
  const usesDestructiveAsInk = (body: string): boolean =>
    body.split("\n").some((line) => DESTRUCTIVE_AS_INK.test(line));

  it("the critical fill is never set as ink under its alias either", () => {
    expect(
      sources.filter((s) => usesDestructiveAsInk(s.body)).map((s) => s.rel),
      "text-destructive IS --sev-critical (aurora.css: `--destructive: " +
        "var(--sev-critical)`), so as ink it measures the same 4.83:1 / 3.18:1 " +
        "the sibling guard bans. Use text-severity-critical-text. The fill keeps " +
        "its own tint (bg-destructive/10 text-destructive) and its surfaces.",
    ).toEqual([]);
  });
  it("… and this guard would see a planted case (counter-check)", () => {
    // The mutant runs through the SAME predicate the scan uses, not through the
    // regex alone: an inversion that only exercises a sub-expression proves the
    // sub-expression.
    expect(usesDestructiveAsInk('<p class="text-destructive">Fehler</p>')).toBe(
      true,
    );
    expect(
      usesDestructiveAsInk('<span class="text-xs text-destructive">'),
    ).toBe(true);
    // The fill on its own tint is a hit everywhere, the Kit Badge included
    // (2.97:1 Dark in a dialog): the exemption it once had is gone.
    expect(
      usesDestructiveAsInk(
        '<p class="bg-destructive/10 px-3 text-sm text-destructive">',
      ),
    ).toBe(true);
    expect(
      usesDestructiveAsInk('destructive: "bg-destructive/10 text-destructive"'),
    ).toBe(true);
    // The pair the variants use now is not a hit.
    expect(
      usesDestructiveAsInk(
        'destructive: "bg-destructive-tint text-destructive-text"',
      ),
    ).toBe(false);
    // The shapes that must NOT be hits, or the guard forbids its own remedy.
    expect(usesDestructiveAsInk('class="text-destructive/10"')).toBe(false);
    expect(usesDestructiveAsInk('class="border-destructive/40"')).toBe(false);
  });

  /**
   * THE BARE BRAND RAMP NEVER CARRIES A LABEL.
   *
   * `--gradient-brand` starts on `--primary`, and `--primary` is the non-text
   * accent — that is written at the top of aurora.css and it is the whole
   * reason `--primary-strong` exists. The gradient nevertheless became the fill
   * under the one CTA of every public screen, where white measures 3.61:1. The
   * contrast pin above stops the STRONG ramp from drifting; this stops the
   * bare one from acquiring a label again, which is the way back in.
   *
   * Line-local like its sibling above: it asks whether a foreground tone sits
   * in the same class string as the gradient. Tailwind class strings are one
   * line, so that window holds.
   */
  const BARE_BRAND_RAMP = /--gradient-brand\)|\bbg-gradient-brand\b(?!-)/;
  const FOREGROUND_INK = /\btext-(?:white|primary-foreground)\b(?!\/)/;
  const paintsInkOnBareBrand = (body: string): boolean =>
    body
      .split("\n")
      .some((line) => BARE_BRAND_RAMP.test(line) && FOREGROUND_INK.test(line));

  it("nothing paints white on the bare brand ramp", () => {
    expect(
      sources.filter((s) => paintsInkOnBareBrand(s.body)).map((s) => s.rel),
      "white on --gradient-brand measures 3.61 / 3.96 / 3.68:1 against its " +
        "three stops — under AA on all three. The ramp that carries a label is " +
        "--gradient-brand-strong (≥ 4.80:1 along the whole ramp); the bare one " +
        "stays for surfaces nothing is painted on: a 2px spine, a rank-1 rail, " +
        "a status dot.",
    ).toEqual([]);
  });
  it("… and this guard would see a planted case (counter-check)", () => {
    // Through the predicate the scan uses, not the regex alone.
    expect(
      paintsInkOnBareBrand(
        '"[background-image:var(--gradient-brand)] text-white shadow-x"',
      ),
    ).toBe(true);
    expect(
      paintsInkOnBareBrand(
        '<span class="bg-gradient-brand text-primary-foreground">AG</span>',
      ),
    ).toBe(true);
    // The remedy must not be a hit, or the guard forbids its own cure …
    expect(
      paintsInkOnBareBrand(
        '"[background-image:var(--gradient-brand-strong)] text-white"',
      ),
    ).toBe(false);
    // … nor may the bare ramp on its own surfaces, nor the soft tint.
    expect(
      paintsInkOnBareBrand('<div class="h-1 w-full bg-gradient-brand"></div>'),
    ).toBe(false);
    expect(
      paintsInkOnBareBrand('class="bg-gradient-brand-soft text-primary-text"'),
    ).toBe(false);
  });

  // Tailwind's grey palette is NOT the design system (DESIGN-SYSTEM: „never
  // introduce a new hex/colour" covers palette classes too). `text-neutral-open`
  // is a kit token and may stay — hence the digit in the pattern.
  const TAILWIND_NEUTRAL = /\b(?:text|bg|border|ring|fill|stroke)-neutral-\d/;
  it("no Tailwind neutral palette in the source", () => {
    expect(
      hits(TAILWIND_NEUTRAL),
      "The invoice preview carried `text-neutral-400` = 2.58:1 on the sheet, " +
        "in BOTH themes. Always-light surfaces have --paper-*.",
    ).toEqual([]);
  });
  it("… and this guard would see its case too (counter-check)", () => {
    expect(TAILWIND_NEUTRAL.test('class="text-neutral-400"')).toBe(true);
    expect(TAILWIND_NEUTRAL.test('class="text-neutral-open"')).toBe(false);
  });

  /**
   * THE 18d GUARD. `text-einnahme-ink-aa` and `text-paper-ink-500` are classes
   * only while the token has a `--color-` alias in the tokens' Tailwind theme
   * (packages/tokens/src/lib/tailwind.css) — otherwise they
   * look like utilities, never reach the built CSS, and the glyph inherits body
   * ink. That is exactly what happened in the endgame PR, and svelte-check,
   * units and lint were all blind to it.
   */
  const appCss = readStripped(
    resolve(
      __dirname,
      "..",
      "..",
      "packages",
      "tokens",
      "src",
      "lib",
      "tailwind.css",
    ),
  );
  it.each([
    "einnahme-ink-aa",
    "paper",
    "paper-ink-900",
    "paper-ink-700",
    "paper-ink-500",
    "paper-rule",
    "paper-rule-soft",
    "paper-rule-strong",
    "paper-accent",
    "paper-accent-tint",
    "cta-ausgabe",
    "cta-einnahme",
    "cta-spende",
  ])(
    "--color-%s is registered in the Tailwind theme (or the class is a lie)",
    (token) => {
      expect(
        appCss,
        `Without --color-${token} in @theme inline Tailwind emits no utility — ` +
          `the class then renders nothing at all.`,
      ).toMatch(new RegExp(`--color-${token}: var\\(--[\\w-]+\\);`));
    },
  );

  it("the paper ladder is NOT overridden in the .dark block", () => {
    // Like --cta-*: the sheet stays white when the theme flips. A Nacht value
    // here would turn the three paper pairs above into two different
    // measurements, and the 2.58:1 finding would come back in dark mode.
    for (const t of [
      "--paper",
      "--paper-ink-900",
      "--paper-ink-700",
      "--paper-ink-500",
      "--paper-rule",
      "--paper-rule-soft",
      "--paper-rule-strong",
      "--paper-accent",
      "--paper-accent-tint",
    ]) {
      expect(
        DARK_ONLY[t],
        `${t} must not have a Nacht counterpart`,
      ).toBeUndefined();
    }
  });
});

describe("Token-Hygiene", () => {
  it("deleted tokens are deleted, not deprecated", () => {
    for (const t of [
      "--chart-1",
      "--chart-5",
      "--shadow-hero",
      "--key-edge",
      "--key-soft",
      "--info-tint",
      // The pill's edge, fill and plaque families. A later redesign replaced the
      // look; PR B removed the tokens once the last consumer was gone, so a
      // 3.29:1 edge rationale can no longer sit beside a 1.61:1 hairline and
      // calibrate the next reader wrong.
      "--c-edge",
      "--c-edge-hi",
      "--c-edge-ring",
      "--c-fill-1",
      "--c-fill-2",
      "--c-plak-in",
      "--c-plak-edge",
      "--c-plak-on",
      "--c-pill-elev",
      // No callers, deleted.
      "--gradient-cta",
      "--gradient-text",
      "--sidebar",
      "--sidebar-primary",
      "--detail-tint",
      "--control-tint",
    ]) {
      expect(
        auroraCssRaw,
        `${t} hatte keinen Konsument – ein unbenutztes Token kalibriert den ` +
          `nächsten Agenten falsch`,
      ).not.toContain(`${t}:`);
    }
  });

  it("--sphere-* point at the series tokens via var() (the ONE switch)", () => {
    // These four lines ARE the „one sphere, one colour" decision. While
    // they stay var() references, badge, dot, tile and chart bar cannot drift
    // apart; a copied hex here would be exactly the relapse the ruling ended.
    for (const s of [
      "ideeller",
      "zweckbetrieb",
      "vermoegen",
      "wirtschaftlich",
    ]) {
      expect(LIGHT[`--sphere-${s}`]).toBe(`var(--dataviz-series-${s})`);
      expect(LIGHT[`--dataviz-series-${s}`]).toMatch(/^#[0-9a-f]{6}$/i);
      // The -ink rung derives from the SAME token, never from a hex of its
      // own — otherwise the badge's text would have a private palette again,
      // just one level down.
      expect(LIGHT[`--sphere-${s}-ink`]).toContain(`var(--sphere-${s})`);
      // Nacht lifts the same token towards white (24.10.2026: the
      // validator's Dark band keeps the marks at L 0.56 to 0.66, too dim to
      // carry text on their own tint).
      expect(DARK_ONLY[`--sphere-${s}-ink`]).toContain(`var(--sphere-${s})`);
    }
    expect(
      auroraCssRaw,
      "the section of the switch is in the stylesheet",
    ).toContain("── Spheres ──");
  });

  it("--sphere-* and --dataviz-series-* resolve to equal values (no broken lock)", () => {
    for (const [, tokens] of MODES) {
      for (const s of [
        "ideeller",
        "zweckbetrieb",
        "vermoegen",
        "wirtschaftlich",
      ]) {
        expect(px(`--sphere-${s}`, tokens)).toBe(
          px(`--dataviz-series-${s}`, tokens),
        );
        expect(px(`--sphere-${s}-tint`, tokens)).toBe(
          px(`--dataviz-series-${s}-tint`, tokens),
        );
      }
    }
  });
});

describe("Role-pair walk: every foreground and on-tint pair, both themes", () => {
  /**
   * The table above pins the pairs components are known to use. This walk
   * pins the CONTRACT: any token named `--X-foreground` must read on `--X`,
   * and any `--X-on-tint` on `--X-tint`, in Tag and Nacht. A new role that
   * forgets its partner fails here by name, without a table row.
   */
  // An owner decision (24.10.2026) closed the one carve-out this walk had: white on the
  // vivid pink measured 3.61:1; --primary is now the AA fill (5.04:1).

  const pairsOf = (suffix: string, base: (name: string) => string) =>
    Object.keys(LIGHT)
      .filter((t) => t.endsWith(suffix) && !t.startsWith("--color-"))
      .map((fg) => [fg, base(fg)] as const)
      .filter(([, bg]) => LIGHT[bg] !== undefined);

  const FOREGROUND = pairsOf("-foreground", (fg) =>
    fg.slice(0, -"-foreground".length),
  );
  const ON_TINT = pairsOf(
    "-on-tint",
    (fg) => `${fg.slice(0, -"-on-tint".length)}-tint`,
  );

  it("the walk finds the role pairs this file declares", () => {
    expect(FOREGROUND.map(([, bg]) => bg)).toEqual(
      expect.arrayContaining([
        "--card",
        "--primary",
        "--sev-critical",
        "--positive",
      ]),
    );
    expect(ON_TINT.map(([, bg]) => bg)).toEqual(
      expect.arrayContaining([
        "--brand-tint",
        "--sev-critical-tint",
        "--sev-warn-tint",
        "--sev-info-tint",
        "--sev-success-tint",
        "--neutral-tint",
        "--open-tint",
      ]),
    );
  });

  describe.each(TONE_MODES)("%s", (mode, tokens) => {
    it.each([...FOREGROUND, ...ON_TINT])("%s on %s ≥ 4.5:1", (fg, bg) => {
      const ratio = Number(wcag(px(fg, tokens), px(bg, tokens)).toFixed(2));
      expect(ratio, `${mode}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    });

    it.each([
      "--ink-300",
      "--brand-vivid",
      "--sev-critical",
      "--sev-warn-accent",
      "--sev-info",
      "--sev-success",
      "--positive",
      "--neutral-open",
      "--dataviz-paid",
      "--money-expense",
      "--type-spende",
      "--selection",
      "--sphere-ideeller",
      "--sphere-zweckbetrieb",
      "--sphere-vermoegen",
      "--sphere-wirtschaftlich",
    ])("UI mark %s on card ≥ 3:1", (mark) => {
      const ratio = Number(
        wcag(px(mark, tokens), px("--card", tokens)).toFixed(2),
      );
      expect(ratio, `${mode}: ${mark} on --card`).toBeGreaterThanOrEqual(3);
    });

    // A hovered row sits on --muted, so a chevron, a status dot or a bar
    // share must still reach 3:1 there (an audit measured the Tag ink-300
    // family at 2.7 to 2.9). The warn mark joined at 3:1
    // finish review (26.10.2026); it had been pinned at 2.7.
    it.each([
      "--ink-300",
      "--st-exempt",
      "--neutral-open",
      "--dataviz-paid",
      "--sev-critical",
      "--sev-info",
      "--sev-success",
      "--money-expense",
      "--type-spende",
      "--sphere-ideeller",
      "--sphere-zweckbetrieb",
      "--sphere-vermoegen",
      "--sphere-wirtschaftlich",
      "--sev-warn-accent",
    ])("UI mark %s on the --muted hover ground ≥ 3:1", (mark) => {
      const floor = 3;
      const ratio = Number(
        wcag(px(mark, tokens), px("--muted", tokens)).toFixed(2),
      );
      expect(ratio, `${mode}: ${mark} on --muted`).toBeGreaterThanOrEqual(
        floor,
      );
    });

    it("the text placeholder reads on the card and in the hero well", () => {
      for (const bg of ["--card", "--au-surface-hero"]) {
        expect(
          Number(wcag(px("--placeholder", tokens), px(bg, tokens)).toFixed(2)),
          `${mode}: --placeholder on ${bg}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    });
  });

  describe.each(TONE_MODES)("%s icon tile", (mode, tokens) => {
    // The Callout / ResultBalance / WirkungsKarte icon tile is the tone at
    // alpha (--sev-*-tile), so it sits one step deeper than its ground: the
    // callout's own tint, or the bare card. The glyph is the tone's -text
    // ink; it has to read as an icon (3:1) on both grounds, and the tile has
    // to show at all against the callout tint it sits on.
    const TONES = ["critical", "warn", "info", "success"] as const;
    it.each(TONES)(
      "%s: the glyph reads and the tile shows on card and tint",
      (tone) => {
        const raw = tokens[`--sev-${tone}-tile`]!;
        const m = raw.match(
          /var\((--[\w-]+)\)\s+([\d.]+%|var\(--[\w-]+\)),\s*transparent/,
        );
        expect(
          m,
          `${mode}: --sev-${tone}-tile is the tone over transparent`,
        ).not.toBeNull();
        const mark = px(m![1]!, tokens);
        for (const ground of ["--card", `--sev-${tone}-tint`]) {
          const bg = px(ground, tokens);
          const tile = mixSrgb(mark, percent(m![2]!, tokens), bg);
          expect(
            Number(wcag(px(`--sev-${tone}-text`, tokens), tile).toFixed(2)),
            `${mode}: --sev-${tone}-text on the ${tone} tile over ${ground}`,
          ).toBeGreaterThanOrEqual(3);
          expect(
            deltaEok(tile, bg),
            `${mode}: the ${tone} tile against ${ground}`,
          ).toBeGreaterThanOrEqual(0.03);
        }
      },
    );
    it.each(TONES)(
      "%s: a callout's action reads at rest, under a pointer and while pressed",
      (tone) => {
        const tint = px(`--sev-${tone}-tint`, tokens);
        const m = tokens[`--sev-${tone}-tile`]!.match(
          /var\((--[\w-]+)\)\s+([\d.]+%|var\(--[\w-]+\)),\s*transparent/,
        )!;
        const tile = mixSrgb(px(m[1]!, tokens), percent(m[2]!, tokens), tint);
        const css = CALLOUT_ACTION_CSS;
        for (const [look, ground, state, share, wash] of [
          ["tinted", tile, "at rest", css.tinted, 0],
          ["tinted", tile, "hover", css.tintedWashed, css.hover],
          ["tinted", tile, "pressed", css.tintedWashed, css.press],
          ["ghost", tint, "hover", css.ghostWashed, css.hover],
          ["ghost", tint, "pressed", css.ghostWashed, css.press],
        ] as const) {
          const ink = mixOklab(
            px(`--sev-${tone}-on-tint`, tokens),
            share,
            px("--ink-900", tokens),
          );
          expect(
            wcag(ink, mixSrgb(ink, wash, ground)),
            `${mode}: a ${look} ${tone} action, ${state}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      },
    );
    it("no tone's tile vanishes on its callout: critical steps as far as its siblings", () => {
      const step = (tone: string) => {
        const m = tokens[`--sev-${tone}-tile`]!.match(
          /var\((--[\w-]+)\)\s+([\d.]+%|var\(--[\w-]+\)),\s*transparent/,
        )!;
        const tint = px(`--sev-${tone}-tint`, tokens);
        return wcag(
          mixSrgb(px(m[1]!, tokens), percent(m[2]!, tokens), tint),
          tint,
        );
      };
      const siblings = Math.min(...["warn", "info", "success"].map(step));
      expect(
        step("critical"),
        `${mode}: the critical tile against its tint`,
      ).toBeGreaterThanOrEqual(siblings - 0.03);
    });
    it("neutral: ink at alpha, so it also sits a step deeper than its ground", () => {
      // The neutral callout sits on --secondary; a bg-card tile was lighter
      // than that ground in Light and darker in Dark, the one tone that
      // broke the rule.
      const m = tokens["--neutral-tile"]!.match(
        /var\((--[\w-]+)\)\s+([\d.]+)%,\s*transparent/,
      );
      expect(
        m,
        `${mode}: --neutral-tile is ink over transparent`,
      ).not.toBeNull();
      const mark = px(m![1]!, tokens);
      for (const ground of ["--card", "--secondary"]) {
        const bg = px(ground, tokens);
        const tile = mixSrgb(mark, Number(m![2]), bg);
        expect(
          Number(wcag(px("--ink-500", tokens), tile).toFixed(2)),
          `${mode}: --ink-500 on the neutral tile over ${ground}`,
        ).toBeGreaterThanOrEqual(3);
        expect(
          deltaEok(tile, bg),
          `${mode}: the neutral tile against ${ground}`,
        ).toBeGreaterThanOrEqual(0.03);
      }
    });
  });

  describe.each(MODES)("%s skeleton", (mode, tokens) => {
    // 25.10.2026: one loading ground for every Skeleton shape (bg-skeleton).
    // It is ink at --skeleton-mix ALPHA (a mix with transparent), so it
    // composes over the ground it sits on; mixed into the card it vanished
    // on a well or a popover (ΔEok 1.4 on --secondary in Light).
    // The browser composites in sRGB, so the test does too. Under 1.25:1 a
    // card of bars looks empty on a bright screen when nothing sweeps (reduced
    // motion); above 1.35 a placeholder starts to read as a filled field.
    it("is ink over transparent, retuned only by its mix", () => {
      expect(LIGHT["--skeleton"]).toMatch(
        /var\(--au-ink-1\) var\(--au-skeleton-mix\),\s*transparent/,
      );
      expect(DARK_ONLY["--skeleton"]).toBeUndefined();
    });

    it.each([
      "--card",
      "--secondary",
      "--muted",
      "--popover",
      "--au-surface-hero",
      "--background",
    ])("shows on %s without reading as a control", (ground) => {
      const mix = Number(tokens["--skeleton-mix"]!.trim().replace("%", ""));
      const bg = px(ground, tokens);
      const block = mixSrgb(px("--ink-900", tokens), mix, bg);
      const ratio = wcag(block, bg);
      expect(ratio, `${mode}: skeleton on ${ground}`).toBeGreaterThanOrEqual(
        1.25,
      );
      expect(ratio, `${mode}: skeleton on ${ground}`).toBeLessThanOrEqual(1.35);
      expect(
        deltaEok(block, bg),
        `${mode}: skeleton on ${ground}, ΔEok`,
      ).toBeGreaterThanOrEqual(0.04);
    });
  });

  it("Nacht ink steps sit in their bands on the card", () => {
    const card = px("--card", DARK);
    const r500 = wcag(px("--ink-500", DARK), card);
    const r300 = wcag(px("--ink-300", DARK), card);
    expect(r500, "ink-500 on Nacht card").toBeGreaterThanOrEqual(5.5);
    expect(r500, "ink-500 on Nacht card").toBeLessThanOrEqual(6.5);
    expect(r300, "ink-300 on Nacht card").toBeGreaterThanOrEqual(3.0);
    // The upper edge rose from 3.6: ink-300 must still reach 3:1 on the
    // lifted Nacht surfaces (elev-2 popover, elev-3 menu), which start from
    // the card's 4:1. ink-500 keeps a clear step above it.
    expect(r300, "ink-300 on Nacht card").toBeLessThanOrEqual(4.2);
    expect(r500 / r300, "ink-500 over ink-300").toBeGreaterThanOrEqual(1.3);
  });
});
