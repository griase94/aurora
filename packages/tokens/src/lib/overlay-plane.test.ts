// @vitest-environment node
/**
 * What a tint lies on (`data-aurora-plane`). In Dark an overlay is lighter than
 * a card, so a tint made for the card is hardly there: on an overlay it is
 * mixed into a darker ground and lies there like a well, in its own hue.
 */
import { describe, expect, it } from "vitest";
import { NEUTRAL_BRAND_INPUT } from "../../scripts/generate-extra.js";
import {
  brandTokenMaps,
  CONTRAST_PAIRS,
  measurePair,
} from "./brand/contract.js";
import { deltaE, parseColor } from "./brand/color.js";
import { createBrand } from "./brand/create.js";
import {
  flatten,
  resolveColor,
  toHex,
  type Mode,
  type TokenMap,
} from "./brand/resolve.js";
import { axisRoles } from "./generate.js";
import { AURORA_TOKENS, LOOK_AXES } from "./tokens/index.js";
import type { BrandValues, LookPreset } from "./tokens/types.js";

const BRANDS: Record<string, BrandValues> = {
  default: {},
  neutral: createBrand(NEUTRAL_BRAND_INPUT).values,
  teal: createBrand({ id: "teal", primary: "#0f766e" }).values,
  amber: createBrand({ id: "amber", primary: "#d97706" }).values,
};

/** Every role that is mixed into what a tint lies on. */
const ROLES = axisRoles(AURORA_TOKENS)
  .filter((r) => r.attribute === LOOK_AXES.plane.attribute)
  .map((r) => r.token)
  .filter((t) => t.type === "color")
  .map((t) => t.name);
/** The grounds among them that say what something is, not that it is pointed at. */
const GROUNDS = ROLES.filter((name) => name.endsWith("-tint"));

const maps = (
  id: string,
  plane: LookPreset<"plane">,
  tones: LookPreset<"tones">,
  mode: Mode,
) => brandTokenMaps(BRANDS[id]!, undefined, { plane, tones })[mode];

/**
 * An overlay as it is seen in Dark: its ground under the light its elevation
 * lays over it (`--au-elev-<n>-surface`). The bare ground is darker than that.
 */
function painted(tokens: TokenMap, elevation: string) {
  const light = tokens[`--${elevation}-surface`]!.match(/rgb\([^)]*\)/)![0];
  return parseColor(
    flatten(
      resolveColor(light, tokens, "dark"),
      resolveColor("var(--au-surface-overlay)", tokens, "dark"),
    ),
  );
}

const CASES = Object.keys(BRANDS).flatMap((id) =>
  LOOK_AXES.tones.presets.map((tones) => [id, tones] as const),
);

describe("a tint on an overlay", () => {
  it("the roles are the tints", () => {
    expect(ROLES).toEqual(
      expect.arrayContaining([
        "au-critical-tint",
        "au-warn-tint",
        "au-success-tint",
        "au-info-tint",
        "au-neutral-tint",
        "au-primary-tint",
        "au-selected-tint",
        "au-chart-negative-tint",
        "au-chart-positive-tint",
        "au-figure-negative-tint",
        "au-figure-positive-tint",
      ]),
    );
  });

  it.each(CASES)("%s, %s: Light is what it is on a card", (id, tones) => {
    const card = maps(id, "page", tones, "light");
    const overlay = maps(id, "overlay", tones, "light");
    for (const name of ROLES)
      expect(
        toHex(resolveColor(`var(--${name})`, overlay, "light")),
        name,
      ).toBe(toHex(resolveColor(`var(--${name})`, card, "light")));
  });

  it.each(CASES)(
    "%s, %s: in Dark every tone lies below the overlay, plainly",
    (id, tones) => {
      const tokens = maps(id, "overlay", tones, "dark");
      const lost: string[] = [];
      for (const elevation of ["au-elev-3", "au-elev-4"]) {
        const ground = painted(tokens, elevation);
        for (const name of GROUNDS) {
          const tint = parseColor(
            toHex(resolveColor(`var(--${name})`, tokens, "dark")),
          );
          if (deltaE(tint, ground) < 0.03 || tint.l >= ground.l)
            lost.push(`${name} on ${elevation}`);
        }
      }
      expect(lost).toEqual([]);
    },
  );

  // A ground with the brand's hue would turn an amber brown and a green blue.
  it.each(CASES)("%s, %s: a tone keeps its hue", (id, tones) => {
    const hue = (plane: LookPreset<"plane">, name: string) =>
      parseColor(
        toHex(
          resolveColor(
            `var(--${name})`,
            maps(id, plane, tones, "dark"),
            "dark",
          ),
        ),
      ).h;
    for (const name of GROUNDS.filter((g) =>
      /critical|warn|success|info|chart|figure/.test(g),
    )) {
      const turn = Math.abs(hue("overlay", name) - hue("page", name)) % 360;
      expect(Math.min(turn, 360 - turn), name).toBeLessThan(8);
    }
  });

  // A fullscreen dialog drops the light of its step: on that bare ground a well would be the ground itself.
  it.each(CASES)(
    "%s, %s: on the bare ground of a fullscreen dialog the page's tints show",
    (id, tones) => {
      const tokens = maps(id, "page", tones, "dark");
      const ground = parseColor(
        toHex(resolveColor("var(--au-surface-overlay)", tokens, "dark")),
      );
      const lost = GROUNDS.filter(
        (name) =>
          deltaE(
            parseColor(toHex(resolveColor(`var(--${name})`, tokens, "dark"))),
            ground,
          ) < 0.02,
      );
      expect(lost).toEqual([]);
    },
  );

  it.each(CASES)("%s, %s: no text loses contrast in Dark", (id, tones) => {
    const pairs = CONTRAST_PAIRS.filter((p) => ROLES.includes(p.bg));
    expect(pairs.length).toBeGreaterThan(0);
    const card = maps(id, "page", tones, "dark");
    const overlay = maps(id, "overlay", tones, "dark");
    const worse = pairs.filter(
      (p) =>
        measurePair(p, overlay, "dark").ratio <
        measurePair(p, card, "dark").ratio,
    );
    expect(worse.map((p) => `${p.fg} on ${p.bg}`)).toEqual([]);
  });
});
