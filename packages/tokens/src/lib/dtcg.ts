/**
 * The token list as a Design Tokens (DTCG 2025.10) document.
 *
 * An export, never the source: the list in `tokens/` stays what the
 * stylesheets are generated from. Tools that speak DTCG (a design tool, a
 * documentation generator, another platform's build) read this file.
 *
 * What is in it
 * - Two documents, one per mode: `tokens.json` (Light) and `tokens.dark.json`
 *   (Dark), with the same names. A tool that speaks modes layers the Dark
 *   document over the Light one (a DTCG resolver modifier `mode`); a tool
 *   that does not reads one of them. The Light document also keeps each
 *   Dark colour in `$extensions` for tools that read only one file.
 * - Colours: a role that is only a reference (`var(--au-x)` in both modes)
 *   is a DTCG alias (`{sys.au-x}`), so a tool keeps the tiers. Any other
 *   colour is resolved: the colour it paints under the default brand. A
 *   formula (`color-mix()`) cannot be a DTCG colour, so the authored CSS is
 *   kept beside it.
 * - Dimensions, percentages and font families as their DTCG types.
 * - Shadows and gradients as their authored CSS only (`$extensions`): their
 *   parts are `var()` references and formulas, which the composite types of
 *   the format cannot hold.
 */
import { brandTokenMaps } from "./brand/contract.js";
import { resolveColor, type Mode } from "./brand/resolve.js";
import { ALIAS_DEPRECATION, ALIAS_NOTES } from "./tokens/index.js";
import type { TokenDef } from "./tokens/types.js";

const EXT = "org.aurora";

interface DtcgColor {
  colorSpace: "srgb";
  components: [number, number, number];
  alpha: number;
  hex: string;
}

const channel = (v: number) =>
  Math.round(Math.min(1, Math.max(0, v)) * 1e4) / 1e4;

function color(
  name: string,
  maps: Record<Mode, Record<string, string>>,
  mode: Mode,
): DtcgColor {
  const c = resolveColor(`var(--${name})`, maps[mode], mode);
  const hexByte = (v: number) =>
    Math.round(Math.min(1, Math.max(0, v)) * 255)
      .toString(16)
      .padStart(2, "0");
  return {
    colorSpace: "srgb",
    components: [channel(c.r), channel(c.g), channel(c.b)],
    alpha: Math.round((c.alpha ?? 1) * 1e4) / 1e4,
    hex: `#${hexByte(c.r)}${hexByte(c.g)}${hexByte(c.b)}`,
  };
}

function dimension(
  value: string,
): { value: number; unit: "px" | "rem" } | undefined {
  const m = /^(-?[\d.]+)(px|rem)$/.exec(value.trim());
  return m ? { value: Number(m[1]), unit: m[2] as "px" | "rem" } : undefined;
}

/** The token a value only refers to: `var(--x)` gives `x`. */
const reference = (value: string | undefined) =>
  value === undefined
    ? undefined
    : /^var\(\s*--([\w-]+)\s*\)$/.exec(value.trim())?.[1];

/**
 * The DTCG document of one mode for a token list (the default brand's
 * values): `light` for `tokens.json`, `dark` for `tokens.dark.json`.
 */
export function renderDtcg(
  tokens: readonly TokenDef[],
  mode: Mode = "light",
): string {
  const maps = brandTokenMaps({}, tokens) as Record<
    Mode,
    Record<string, string>
  >;
  const byName = new Map(tokens.map((t) => [t.name, t]));
  /** `{tier.name}` when the token is a pure reference in both modes. */
  const alias = (t: TokenDef): string | undefined => {
    const to = reference(t.light);
    if (!to || (t.dark !== undefined && reference(t.dark) !== to)) return;
    const target = byName.get(to);
    return target && target.type === t.type
      ? `{${target.tier}.${target.name}}`
      : undefined;
  };
  const doc: Record<string, unknown> = {
    $schema: "https://www.designtokens.org/schemas/2025.10/format.json",
    $description:
      mode === "light"
        ? "Aurora's design tokens, Light, generated from the token list. Colours are resolved under the default brand; a pure reference is an alias. Dark: tokens.dark.json (same names)."
        : "Aurora's design tokens, Dark, generated from the token list: the same names as tokens.json with their Dark values.",
  };
  for (const t of tokens) {
    const group = (doc[t.tier] ??= {
      $description: {
        ref: "Primitives: literal colours no component reads.",
        sys: "Roles: what a component reads.",
        comp: "Component hooks: knobs a brand may turn.",
        product:
          "Product tokens of the first consuming app, deprecated in this package.",
      }[t.tier],
    }) as Record<string, unknown>;
    const ext: Record<string, unknown> = {
      owner: t.owner,
      css:
        t.dark === undefined
          ? { light: t.light }
          : { light: t.light, dark: t.dark },
      ...(t.aliases?.length
        ? {
            deprecatedAliases: t.aliases.map((a) => `--${a}`),
            deprecatedAliasesNote: ALIAS_DEPRECATION,
          }
        : {}),
    };
    const entry: Record<string, unknown> = { $description: t.description };
    if (t.type === "color") {
      entry["$type"] = "color";
      entry["$value"] = alias(t) ?? color(t.name, maps, mode);
      if (mode === "light") ext["dark"] = color(t.name, maps, "dark");
    } else if (t.type === "dimension" && dimension(t.light)) {
      entry["$type"] = "dimension";
      entry["$value"] = dimension(t.light);
    } else if (t.type === "percentage") {
      entry["$type"] = "number";
      const pct = mode === "dark" && t.dark !== undefined ? t.dark : t.light;
      entry["$value"] = Number.parseFloat(pct) / 100;
      if (mode === "light" && t.dark !== undefined)
        ext["dark"] = Number.parseFloat(t.dark) / 100;
    } else if (t.type === "fontFamily") {
      entry["$type"] = "fontFamily";
      entry["$value"] = t.light
        .split(",")
        .map((f) => f.trim().replace(/^"|"$/g, ""));
    } else {
      // A shadow, a gradient or a keyword: its CSS is the value a tool can use.
      continue;
    }
    if (t.tier === "product" || t.description.startsWith("@deprecated"))
      entry["$deprecated"] =
        t.tier === "product"
          ? "A product token of the first consuming app: it leaves this package."
          : ALIAS_DEPRECATION;
    entry["$extensions"] = { [EXT]: ext };
    group[t.name] = entry;
  }
  const composites = Object.fromEntries(
    tokens
      .filter((t) => ["shadow", "gradient", "keyword"].includes(t.type))
      .map((t) => [
        `--${t.name}`,
        {
          type: t.type,
          description: t.description,
          ...(t.dark === undefined
            ? { light: t.light }
            : { light: t.light, dark: t.dark }),
        },
      ]),
  );
  doc["$extensions"] = {
    [EXT]: {
      composites,
      aliasNotes: ALIAS_NOTES,
      aliasDeprecation: ALIAS_DEPRECATION,
    },
  };
  return JSON.stringify(doc, null, 2) + "\n";
}
