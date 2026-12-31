// @vitest-environment node
/**
 * The look axis `quiet`: what a well, a tile and a neutral chip are made of.
 * `fixed` must paint what a quiet surface always painted. Every other preset
 * keeps a measurable distance from the ground it lies on, a tinted page
 * included, and stays readable.
 */
import { describe, expect, it } from "vitest";
import { NEUTRAL_BRAND_INPUT } from "../../scripts/generate-extra.js";
import { contrast } from "./brand/color.js";
import { brandTokenMaps } from "./brand/contract.js";
import { createBrand } from "./brand/create.js";
import {
  flatten,
  resolveColor,
  splitArgs,
  substitute,
  type Mode,
  type TokenMap,
} from "./brand/resolve.js";
import { AURORA_TOKENS, LOOK_AXES } from "./tokens/index.js";
import type { BrandValues, LookPreset } from "./tokens/types.js";

const MODES = ["light", "dark"] as const;
const QUIET = LOOK_AXES.quiet;
type Preset = LookPreset<"quiet">;

const BRANDS: Record<string, BrandValues> = {
  default: {},
  neutral: createBrand(NEUTRAL_BRAND_INPUT).values,
  ...Object.fromEntries(
    ["#2563eb", "#0f766e", "#facc15", "#b91c1c", "#000000"].map((primary) => [
      primary,
      createBrand({ id: "quiet", primary }).values,
    ]),
  ),
};
const BRAND_MODES = Object.keys(BRANDS).flatMap((id) =>
  MODES.map((mode) => [id, mode] as const),
);

const color = (value: string, tokens: TokenMap, mode: Mode) =>
  resolveColor(value, tokens, mode);
/** `value` as it is seen on the opaque ground `under`. */
const on = (value: string, under: string, tokens: TokenMap, mode: Mode) =>
  flatten(color(value, tokens, mode), color(under, {}, mode));

/** The layers of a box shadow that paint something. */
function painted(role: string, tokens: TokenMap, mode: Mode): string[] {
  return splitArgs(substitute(`var(--${role})`, tokens, mode)).filter(
    (layer) => {
      const paint = splitArgs(layer.replace(/\s+/g, " "), " ").at(-1)!;
      return (color(paint, {}, mode).alpha ?? 1) > 0;
    },
  );
}

describe("quiet: fixed, the default", () => {
  // The roles as they were before the axis, formula by formula.
  const tint = (of: string) =>
    `color-mix(in oklab, var(--${of}) var(--au-tint-mix), var(--au-tint-plane))`;
  const WAS: Record<string, string> = {
    "au-quiet-ground": "var(--au-surface-sunken)",
    "au-quiet-tile": "var(--au-surface-sunken)",
    "au-quiet-track": "var(--au-surface-sunken)",
    "au-quiet-band": "var(--au-surface-sunken)",
    "au-quiet-hover": "var(--au-surface-hover)",
    "au-quiet-icon": "var(--au-surface-raised)",
    "au-quiet-tile-icon": "var(--au-surface-raised)",
    "au-quiet-ink": "var(--au-ink-3)",
    "au-quiet-film": "var(--au-state-hover)",
    "au-quiet-film-press": "var(--au-state-press)",
    "au-neutral-tint": tint("au-ink-3"),
    "au-open-tint": tint("au-open-mark"),
    "au-neutral-edge":
      "color-mix(in oklab, var(--au-ink-3) 32%, var(--au-surface-raised))",
    "au-pill-count":
      "color-mix(in srgb, var(--au-ink-1) 7%, var(--au-surface-raised))",
  };

  it("is the default", () => {
    expect(QUIET.default).toBe("fixed");
  });

  it.each(BRAND_MODES)("%s, %s: every role is what it was", (id, mode) => {
    for (const plane of LOOK_AXES.plane.presets) {
      const tokens = brandTokenMaps(BRANDS[id]!, undefined, { plane })[mode];
      for (const [role, was] of Object.entries(WAS)) {
        const now = color(`var(--${role})`, tokens, mode);
        const before = color(was, tokens, mode);
        for (const channel of ["r", "g", "b", "alpha"] as const)
          expect(now[channel], `${role} ${channel}`).toBeCloseTo(
            before[channel]!,
            9,
          );
      }
    }
  });

  // `bg-muted` at rest reads the quiet ground, which is the sunken surface; before the axis it read the hover one.
  it.each(BRAND_MODES)(
    "%s, %s: the sunken and the hover surface are one colour",
    (id, mode) => {
      const tokens = brandTokenMaps(BRANDS[id]!)[mode];
      expect(color("var(--au-surface-sunken)", tokens, mode)).toEqual(
        color("var(--au-surface-hover)", tokens, mode),
      );
    },
  );

  it.each(BRAND_MODES)("%s, %s: no edge and no depth", (id, mode) => {
    const tokens = brandTokenMaps(BRANDS[id]!)[mode];
    expect(color("var(--au-quiet-edge)", tokens, mode).alpha).toBe(0);
    expect(painted("au-quiet-frame", tokens, mode)).toEqual([]);
    expect(painted("au-quiet-tile-elev", tokens, mode)).toEqual([]);
  });
});

/** What a quiet surface may lie on: the app's planes and two washes a brand may tint its page with. */
const WASHES = {
  light: ["#fdeef5", "#eef0fd"],
  dark: ["#100315", "#01081b"],
} as const;
function grounds(tokens: TokenMap, mode: Mode): Record<string, string> {
  const plane = (name: string) => on(`var(--${name})`, "#000", tokens, mode);
  // An overlay in Dark is seen under the light its elevation lays over it.
  const film = tokens["--au-elev-4-surface"]!.match(/rgb\([^)]*\)/)?.[0];
  const overlay = plane("au-surface-overlay");
  return {
    page: plane("au-surface"),
    card: plane("au-surface-raised"),
    overlay:
      mode === "dark" && film ? on(film, overlay, tokens, mode) : overlay,
    ...Object.fromEntries(WASHES[mode].map((wash) => [`wash ${wash}`, wash])),
  };
}

const LEAST = { fill: 1.1, edge: 1.25, hover: 1.07, text: 4.5, ui: 3 } as const;

const CASES = QUIET.presets
  .filter((preset) => preset !== "fixed")
  .flatMap((preset) =>
    BRAND_MODES.map(([id, mode]) => [preset, id, mode] as const),
  );

const INKS = ["au-ink-1", "au-ink-2", "au-quiet-ink"] as const;

function look(preset: Preset, id: string, mode: Mode) {
  const tokens = brandTokenMaps(BRANDS[id]!, undefined, { quiet: preset })[
    mode
  ];
  return Object.entries(grounds(tokens, mode)).map(([name, ground]) => {
    const over = (value: string, under: string) =>
      on(value, under, tokens, mode);
    const ratio = (value: string, under: string) =>
      contrast(over(value, under), under);
    const step = (role: string) => {
      const surface = over(`var(--${role})`, ground);
      return {
        surface,
        fill: contrast(surface, ground),
        // The edge is a ring inside the box: it lies on the surface and borders on the ground.
        edge: contrast(over("var(--au-quiet-edge)", surface), ground),
      };
    };
    const well = step("au-quiet-ground");
    const tile = step("au-quiet-tile");
    const wash = over(
      "color-mix(in oklab, var(--au-primary-mix-source) 15%, transparent)",
      ground,
    );
    const inks = (where: string, under: string) =>
      INKS.map((ink) => ({
        where: `${ink} on ${where}, ${name}`,
        ratio: ratio(`var(--${ink})`, under),
      }));
    const film = (under: string) => over("var(--au-quiet-film)", under);
    const open = over("var(--au-open-tint)", ground);
    return {
      name,
      well,
      tile: {
        ...tile,
        /** Paper of its own, no darker than the ground, and a drop that shows. */
        stands:
          lighter(tile.surface, ground) &&
          color("var(--au-quiet-tile)", tokens, mode).alpha! > 0 &&
          painted("au-quiet-tile-elev", tokens, mode).some(
            (layer) => !layer.startsWith("inset"),
          ),
      },
      hover: {
        row: ratio("var(--au-quiet-hover)", ground),
        tile: ratio("var(--au-quiet-film)", tile.surface),
      },
      text: [
        ...inks("a well", well.surface),
        ...inks("a well under the film", film(well.surface)),
        ...inks("a tile", tile.surface),
        ...inks("a tile under the film", film(tile.surface)),
        {
          where: `au-open-on-tint on the open tint, ${name}`,
          ratio: ratio("var(--au-open-on-tint)", open),
        },
        // Chosen, it has no film: quiet-surface.test.ts holds that.
        ...inks("a chosen tile", wash),
        // A row under a pointer keeps the third ink: held on the app's own page and card.
        ...(name === "page" || name === "card"
          ? [
              {
                where: `au-ink-3 on a row under a pointer, ${name}`,
                ratio: ratio(
                  "var(--au-ink-3)",
                  over("var(--au-quiet-hover)", ground),
                ),
              },
            ]
          : []),
      ],
      chosen: contrast(over("var(--au-selected-edge)", wash), ground),
    };
  });
}
/** `a` is as light as `b` or lighter: against black it has at least its contrast. */
const lighter = (a: string, b: string) =>
  contrast(a, "#000000") >= contrast(b, "#000000");
const show = (n: number) => n.toFixed(3);
/** `outline` has hardly a fill: its line alone has to be found. */
const LINE = 1.4;
const told = (s: { fill: number; edge: number }, preset: Preset) =>
  preset === "outline"
    ? s.edge >= LINE
    : s.fill >= LEAST.fill || s.edge >= LEAST.edge;

describe("quiet: a surface keeps its distance from its ground", () => {
  it.each(CASES)("%s, %s, %s: it is told from it", (preset, id, mode) => {
    const lost = look(preset, id, mode).flatMap(({ name, well, tile }) => [
      ...(told(well, preset)
        ? []
        : [`well, ${name}: ${show(well.fill)}, edge ${show(well.edge)}`]),
      ...(told(tile, preset) || tile.stands
        ? []
        : [`tile, ${name}: ${show(tile.fill)}, edge ${show(tile.edge)}`]),
    ]);
    expect(lost).toEqual([]);
  });

  it.each(CASES)("%s, %s, %s: a pointer shows", (preset, id, mode) => {
    const lost = look(preset, id, mode).flatMap(({ name, hover }) =>
      Object.entries(hover)
        .filter(([, ratio]) => ratio < LEAST.hover)
        .map(([what, ratio]) => `${what}, ${name}: ${show(ratio)}`),
    );
    expect(lost).toEqual([]);
  });

  it.each(CASES)("%s, %s, %s: text on it holds 4.5:1", (preset, id, mode) => {
    const lost = look(preset, id, mode)
      .flatMap((l) => l.text)
      .filter(({ ratio }) => ratio < LEAST.text)
      .map(({ where, ratio }) => `${where}: ${show(ratio)}`);
    expect(lost).toEqual([]);
  });

  it.each(CASES)(
    "%s, %s, %s: the edge of a chosen tile holds 3:1",
    (preset, id, mode) => {
      const lost = look(preset, id, mode)
        .filter(({ chosen }) => chosen < LEAST.ui)
        .map(({ name, chosen }) => `${name}: ${show(chosen)}`);
      expect(lost).toEqual([]);
    },
  );
});

it("a brand's stylesheet that is older than the slot still gives every surface a fill", () => {
  // Without a value for the slot a role that read it alone would be no colour at all.
  const readers = AURORA_TOKENS.filter((t) =>
    `${t.light} ${t.dark ?? ""}`.includes("--au-quiet-source"),
  );
  expect(readers.map((t) => [t.name, t.light])).toEqual([
    ["au-quiet-hue", "var(--au-quiet-source, var(--au-ink-3))"],
  ]);
});

it("lift raises what can be pressed and nothing else", () => {
  for (const mode of MODES) {
    const tokens = brandTokenMaps({}, undefined, { quiet: "lift" })[mode];
    expect(painted("au-quiet-elev", tokens, mode)).toEqual([]);
    expect(painted("au-quiet-tile-elev", tokens, mode)).not.toEqual([]);
  }
});
