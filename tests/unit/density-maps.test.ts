// @vitest-environment node
/**
 * The density map: one row per size token, a value per density and pointer.
 *
 * - compact only holds or shrinks a value, never grows one;
 * - under a coarse pointer no row or control floor drops below 2.75rem (44px),
 *   in any density;
 * - a height never drops below comfortable under touch;
 * - the token package's densities are the Svelte package's `Density`.
 */
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  CORE_TOKENS,
  DENSITIES,
  type TokenDef,
  type TokenDensity,
} from "../../packages/tokens/src/lib/tokens/index.js";
import type { Density } from "../../packages/svelte/src/lib/components/ui/density/index.js";

const rem = (v: string): number => {
  const m = /^([\d.]+)rem$/.exec(v);
  if (!m) throw new Error(`not a rem literal: ${v}`);
  return Number(m[1]);
};

/** What a token resolves to under one density and pointer. */
function valueOf(
  t: TokenDef,
  density: TokenDensity,
  pointer: "fine" | "coarse",
): string {
  const scoped = density === "comfortable" ? undefined : t.density?.[density];
  if (scoped)
    return pointer === "coarse"
      ? (scoped.coarse ?? scoped.value)
      : scoped.value;
  return pointer === "coarse" ? (t.coarse ?? t.light) : t.light;
}

/** The literal size rows: the density map. */
const MAP = CORE_TOKENS.filter(
  (t) =>
    (t.group === "Size" || t.group === "Density") &&
    !t.light.startsWith("var("),
);
/** Rows that are a height a pointer must be able to hit. */
const FLOORS = MAP.filter((t) =>
  /^au-(control-h-|row-h$|option-h$|row-floor$|hit-min$)/.test(t.name),
);

describe("the density map", () => {
  it("holds the rows every scope and component reads", () => {
    expect(MAP.map((t) => t.name)).toEqual(
      expect.arrayContaining([
        "au-control-h-sm",
        "au-control-h-md",
        "au-control-h-lg",
        "au-control-h-xl",
        "au-control-h-row",
        "au-row-h",
        "au-option-h",
        "au-row-floor",
        "au-row-pad-y",
        "au-card-pad",
        "au-section-gap",
        "au-hit-min",
      ]),
    );
  });

  it("names the same densities as the Svelte package", () => {
    expectTypeOf<TokenDensity>().toEqualTypeOf<Density>();
    expect([...DENSITIES]).toEqual([
      "comfortable",
      "compact",
      "touch",
      "kiosk",
    ]);
  });

  describe.each(["fine", "coarse"] as const)("%s pointer", (pointer) => {
    it.each(MAP.map((t) => [t.name, t] as const))(
      "%s: compact <= comfortable",
      (_, t) => {
        expect(rem(valueOf(t, "compact", pointer))).toBeLessThanOrEqual(
          rem(valueOf(t, "comfortable", pointer)),
        );
      },
    );
    // Spacing may tighten under touch (a phone's narrow card); a height a
    // finger must hit never does.
    it.each(FLOORS.map((t) => [t.name, t] as const))(
      "%s: touch >= comfortable",
      (_, t) => {
        expect(rem(valueOf(t, "touch", pointer))).toBeGreaterThanOrEqual(
          rem(valueOf(t, "comfortable", pointer)),
        );
      },
    );
  });

  it.each(FLOORS.map((t) => [t.name, t] as const))(
    "%s: no coarse floor under 2.75rem, in any density",
    (_, t) => {
      for (const d of DENSITIES)
        expect(rem(valueOf(t, d, "coarse")), d).toBeGreaterThanOrEqual(2.75);
    },
  );

  it("the field height is the default control height and no density moves it", () => {
    const field = CORE_TOKENS.find((t) => t.name === "au-field-h")!;
    expect(field.light).toBe("var(--au-control-h-md)");
    expect(field.density).toBeUndefined();
    const md = CORE_TOKENS.find((t) => t.name === "au-control-h-md")!;
    expect(md.density).toBeUndefined();
    expect(md.coarse).toBeUndefined();
  });

  it("only size tokens carry pointer or density values", () => {
    for (const t of CORE_TOKENS)
      if (t.coarse !== undefined || t.density !== undefined)
        expect(t.type, t.name).toBe("dimension");
  });
});
