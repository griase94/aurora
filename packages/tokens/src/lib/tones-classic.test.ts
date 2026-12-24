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
    "%s: every status and chart colour is what it was, but the negative series",
    (mode) => {
      const was = { ...FIXTURE[brand]![mode] };
      for (const name of MOVED) {
        expect(was[name], name).not.toBe(NEGATIVE[mode]);
        was[name] = NEGATIVE[mode];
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
