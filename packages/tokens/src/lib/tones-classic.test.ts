// @vitest-environment node
/**
 * The default status tones paint what they painted before they became a look
 * axis. `tones-classic.test.json` holds every colour of the groups Critical,
 * Warn, Success and Charts, every token that reads one of them through any
 * number of roles, their old names and their Tailwind colours, resolved in
 * both modes on three brands. It was written from the token list as it stood
 * before the axis and is never regenerated: a value that is meant to move is
 * listed here with its new colour.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { NEUTRAL_BRAND_INPUT } from "../../scripts/generate-extra.js";
import { brandTokenMaps } from "./brand/contract.js";
import { createBrand } from "./brand/create.js";
import { resolveColor, substitute, type Mode } from "./brand/resolve.js";
import { DEPRECATED_ALIASES, token, TOKENS } from "./tokens/index.js";
import { TAILWIND_COLORS } from "./tokens/tailwind.js";
import type { BrandValues } from "./tokens/types.js";

type Table = Record<string, string>;
const FIXTURE: Record<string, Record<Mode, Table>> = JSON.parse(
  readFileSync(
    resolve(dirname(fileURLToPath(import.meta.url)), "tones-classic.test.json"),
    "utf8",
  ),
);

const BRANDS: Record<string, BrandValues> = {
  default: {},
  neutral: createBrand(NEUTRAL_BRAND_INPUT).values,
  sample: createBrand({ id: "sample", primary: "#0f766e", accent: "#f59e0b" })
    .values,
};

/** The token a name of the fixture stands for: a token, an old name, a utility. */
function tokenOf(name: string): string {
  if (name.startsWith("utility ")) return TAILWIND_COLORS[name.slice(8)]!;
  return DEPRECATED_ALIASES[name] ?? name;
}

/** A colour as its sRGB channels and alpha, any other value as its text. */
function paints(
  name: string,
  maps: ReturnType<typeof brandTokenMaps>,
  mode: Mode,
): string {
  const t = token(tokenOf(name));
  if (!t) return "missing";
  if (t.type !== "color")
    return substitute(`var(--${t.name})`, maps[mode], mode);
  const c = resolveColor(`var(--${t.name})`, maps[mode], mode);
  const channel = (v: number) => String(Math.round(v * 255_000) / 1000);
  return `${channel(c.r)} ${channel(c.g)} ${channel(c.b)} / ${Math.round((c.alpha ?? 1) * 1e5) / 1e5}`;
}

/**
 * What moved on purpose: the mark of the negative series was the critical
 * fill, and is a data tone of its own.
 */
const NEGATIVE = { light: "225 29 72 / 1", dark: "239 80 119 / 1" };
const MOVED = ["dataviz-deficit", "utility dataviz-deficit"];

/**
 * And in Dark the grounds and edges of critical, which were a brown close to
 * warn's: they are drawn from a cooler red. Their colours are not listed but
 * measured, in the last test of this file.
 */
const COOLER_IN_DARK = new Set([
  "au-critical-tint",
  "au-critical-tint-hover",
  "au-critical-edge",
  "au-critical-tile",
]);

const SETS = [
  ["no attribute", {}],
  ["classic", { tones: "classic" }],
] as const;
const CASES = Object.keys(BRANDS).flatMap((brand) =>
  SETS.map(([set, looks]) => ({ brand, set, looks })),
);

describe.each(CASES)("$set, $brand brand", ({ brand, looks }) => {
  const maps = brandTokenMaps(BRANDS[brand], TOKENS, looks);
  it.each(["light", "dark"] as const)(
    "%s: every status and chart colour is what it was, but the ones named above",
    (mode) => {
      const was = { ...FIXTURE[brand]![mode] };
      for (const name of MOVED) {
        expect(was[name], name).not.toBe(NEGATIVE[mode]);
        was[name] = NEGATIVE[mode];
      }
      if (mode === "dark")
        for (const name of Object.keys(was)) {
          if (!COOLER_IN_DARK.has(token(tokenOf(name))?.name ?? "")) continue;
          expect(paints(name, maps, mode), name).not.toBe(was[name]);
          delete was[name];
        }
      expect(Object.keys(was).length).toBeGreaterThan(0);
      expect(
        Object.fromEntries(
          Object.keys(was).map((name) => [name, paints(name, maps, mode)]),
        ),
      ).toEqual(was);
    },
  );
});

/** Lightness, a and b of OKLab: what the distance of two grounds is measured in. */
function oklab(name: string, maps: ReturnType<typeof brandTokenMaps>) {
  const c = resolveColor(`var(--${name})`, maps.dark, "dark");
  const [r, g, b] = [c.r, c.g, c.b].map((v) =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ] as const;
}

it.each(Object.keys(BRANDS))(
  "in Dark a critical ground is a red, not the brown of a warning (%s brand)",
  (brand) => {
    const maps = brandTokenMaps(BRANDS[brand], TOKENS, {});
    const critical = oklab("au-critical-tint", maps);
    const warn = oklab("au-warn-tint", maps);
    const hue = (Math.atan2(critical[2], critical[1]) * 180) / Math.PI;
    // 25 degrees and 0.046 were the brown; under 5 degrees it meets the plum
    // of a chosen thing.
    expect(hue).toBeGreaterThan(5);
    expect(hue).toBeLessThan(20);
    expect(Math.hypot(...critical.map((v, i) => v - warn[i]!))).toBeGreaterThan(
      0.048,
    );
  },
);
