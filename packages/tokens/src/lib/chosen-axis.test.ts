/**
 * The look axis `chosen`: what a chosen filter pill paints under each preset.
 * `solid` must paint what a chosen pill always painted; `tint` must hold its
 * contrast in every brand, a grey one included.
 */
import { describe, expect, it } from "vitest";
import { createBrand } from "./brand/create.js";
import { brandTokenMaps, measurePair } from "./brand/contract.js";
import { resolveColor, toHex, type Mode } from "./brand/resolve.js";
import type { BrandValues } from "./tokens/types.js";

const MODES = ["light", "dark"] as const;
const maps = (values: BrandValues, chosen?: "tint" | "solid") =>
  brandTokenMaps(values, undefined, chosen ? { chosen } : {});
const paint = (
  name: string,
  mode: Mode,
  chosen?: "tint" | "solid",
  values: BrandValues = {},
) => resolveColor(`var(--${name})`, maps(values, chosen)[mode], mode);

const BRANDS: Record<string, BrandValues> = {
  default: {},
  ...Object.fromEntries(
    [
      "#737373",
      "#0f766e",
      "#0f7a4d",
      "#2563eb",
      "#d97706",
      "#0891b2",
      "#1e3a8a",
      "#eab308",
      "#111111",
    ].map((primary) => [
      primary,
      createBrand({ id: "chosen", primary }).values,
    ]),
  ),
};

describe("chosen: solid, the default", () => {
  it.each(MODES)("%s: ground and ring are nothing under the fill", (mode) => {
    expect(paint("au-pill-on-ground", mode).alpha).toBe(0);
    for (const [role, ink] of [
      ["--au-pill-on-ring", "var(--au-selected-edge)"],
      ["--au-pill-on-ring-hover", "var(--au-selected-text)"],
      ["--au-pill-on-ring-press", "color-mix(in srgb, var(--au-selected-text)"],
    ] as const)
      expect(maps({})[mode][role], role).toContain(
        `color-mix(in srgb, transparent var(--au-chosen-fill), ${ink}`,
      );
  });

  it.each(MODES)("%s: label and counter wear the fill's own pair", (mode) => {
    for (const [role, from] of [
      ["au-pill-on-ink", "au-primary-on"],
      ["au-pill-count-on", "au-primary-on"],
      ["au-pill-count-on-ink", "au-primary-fill"],
    ] as const)
      expect(toHex(paint(role, mode)), role).toBe(toHex(paint(from, mode)));
  });
});

describe("chosen: tint", () => {
  // The edge and the chosen ink are one colour in most brands, so a ring that
  // only changes its colour does not answer a pointer there.
  it("a pointer makes the ring firmer, not only another colour", () => {
    const { light } = maps({}, "tint");
    expect(light["--au-pill-on-ring"]).toContain("0 var(--au-chosen-ring) ");
    expect(light["--au-pill-on-ring-hover"]).toContain(
      "0 calc(var(--au-chosen-ring) + 1px) ",
    );
  });

  it.each(Object.keys(BRANDS))("%s: text holds 4.5:1, the ring 3:1", (id) => {
    const failing = MODES.flatMap((mode) => {
      const tokens = maps(BRANDS[id]!, "tint")[mode];
      return (
        [
          ["au-pill-on-ink", "au-pill-on-ground", "text"],
          ["au-pill-count-on-ink", "au-pill-count-on", "text"],
          ["au-selected-edge", "au-surface-raised", "ui"],
          ["au-selected-text", "au-surface-raised", "ui"],
        ] as const
      )
        .map(([fg, bg, kind]) => measurePair({ fg, bg, kind }, tokens, mode))
        .filter((r) => !r.pass)
        .map((r) => `${mode} ${r.fg} on ${r.bg}: ${r.ratio}`);
    });
    expect(failing).toEqual([]);
  });

  it.each(MODES)(
    "%s: it marks with the roles every chosen thing reads",
    (mode) => {
      expect(toHex(paint("au-pill-on-ground", mode, "tint"))).toBe(
        toHex(paint("au-selected-tint", mode)),
      );
      expect(toHex(paint("au-pill-on-ink", mode, "tint"))).toBe(
        toHex(paint("au-selected-text", mode)),
      );
    },
  );
});
