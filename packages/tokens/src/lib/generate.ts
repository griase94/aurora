/**
 * Renders the token list as CSS, a Tailwind `@theme` mapping and a DTCG
 * document. Pure functions: text in, text out, no file system.
 *
 * How a value is written
 * - A colour that differs by mode is written once, as
 *   `light-dark(light, dark)`. The mode comes from `color-scheme`, which the
 *   scope sets: `light` by default, `dark` under `.dark` or
 *   `data-aurora-mode="dark"`, `light dark` under `data-aurora-mode="system"`.
 * - `light-dark()` takes colours only. A shadow whose geometry differs, or a
 *   percentage, has its Dark value in the Dark block, which is written twice:
 *   for the explicit switch and, inside `prefers-color-scheme: dark`, for the
 *   system mode.
 * - A colour pair with an `oklch()` literal goes to the Dark block as well
 *   (see MODERN_COLOR): a build tool's fallback for older browsers must
 *   never touch the other half.
 *
 * Where a value is declared
 * - On every element that carries a brand (`data-aurora-brand`) or the legacy
 *   `data-theme`, never on `:root` alone. A custom property substitutes its
 *   `var()`s on the element that declares it, so a formula declared only on
 *   the root would hand a nested brand scope the root's finished colour.
 * - Except the sizes a density restates: a brand scope declares them only
 *   outside every density scope, and each density scope restates all of
 *   them, so the nearest `data-aurora-density` wins.
 * - Core and the default brand use `:where()`: zero specificity, so any brand
 *   file (`[data-aurora-brand="id"]`) wins without caring about import order.
 */
import {
  ALIAS_DEPRECATION,
  ALIAS_NOTES,
  ALIAS_WINDOW,
  DEPRECATED_ALIASES,
  token as findToken,
} from "./tokens/index.js";
import {
  TAILWIND_COLORS,
  TAILWIND_SHADOWS,
  TAILWIND_SPACING,
} from "./tokens/tailwind.js";
import {
  DENSITIES,
  type BrandValue,
  type BrandValues,
  type TokenDef,
  type TokenDensity,
  type TokenType,
} from "./tokens/types.js";

/** The cascade layers, in order. Every Aurora stylesheet opens with this line. */
export const LAYER_ORDER =
  "@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;";

/** Every element that carries a brand, or the legacy theme attribute. */
export const BRAND_SCOPE = ":where([data-aurora-brand], [data-theme])";
/** The explicit Dark switch: the legacy class or the mode attribute. */
export const DARK_SWITCH = ':where(.dark, [data-aurora-mode="dark"])';
/** The system mode: Dark follows the operating system. */
export const SYSTEM_SWITCH = ':where([data-aurora-mode="system"])';
/** A pointer whose target must be larger: a finger. */
export const COARSE_POINTER = "@media (pointer: coarse)";

/**
 * Appended to a scope's selector for the size tokens a density restates: an
 * element of the scope that sits inside no density scope. A brand scope
 * nested in a density scope declares every other token again, but not these:
 * it inherits them from the nearest density scope around it.
 */
export const OUTSIDE_DENSITY = ":where(:not([data-aurora-density] *))";

/**
 * A density scope: the element that carries `data-aurora-density`. Every
 * scope restates every size token a density moves, and nothing below a
 * density scope declares them again unless it is a density scope itself, so
 * the nearest scope wins by inheritance.
 */
export function densityScope(density: TokenDensity): string {
  return `:where([data-aurora-density="${density}"])`;
}

/**
 * The row scope: inside a toolbar, list head, bulk bar, pager or row-action
 * cell (`data-control-scope="row"`), the default control height is the row
 * height.
 */
export const CONTROL_ROW_RULE = [
  "/* The row scope: toolbars, list heads, bulk bars, pagers and row actions",
  '   (data-control-scope="row") take the row height as their default size. */',
  ':where([data-control-scope="row"]) {',
  "  --au-control-h-md: var(--au-control-h-row);",
  "}",
].join("\n");

/**
 * A colour function a build tool rewrites for older browsers. Lightning CSS
 * (the minifier of Vite and of Tailwind's own build) adds a `lab()` copy of
 * a declaration that holds `oklch()`, and converts every colour in that
 * declaration with it. Inside one `light-dark(#fff, oklch(…))` the white half
 * would become `lab(100% 0 0)`, which no longer paints 255.
 */
const MODERN_COLOR = /\b(?:oklch|oklab|lab|lch|color)\(/;

/** The CSS of one value: the base declaration and, where needed, a Dark one. */
export function cssValue(
  type: TokenType,
  light: string,
  dark?: string,
): { base: string; dark?: string } {
  if (dark === undefined || dark === light) return { base: light };
  // A pair with an OKLCH literal keeps two declarations, so each half is
  // rewritten (or left alone) on its own, exactly as a single value is.
  if (type === "color" && !MODERN_COLOR.test(light) && !MODERN_COLOR.test(dark))
    return { base: `light-dark(${light}, ${dark})` };
  return { base: light, dark };
}

/** Split a value on its `light-dark(a, b)` calls: what it is in each mode. */
export function splitLightDark(value: string): { light: string; dark: string } {
  let light = "";
  let dark = "";
  let i = 0;
  while (i < value.length) {
    const at = value.indexOf("light-dark(", i);
    if (at < 0) {
      light += value.slice(i);
      dark += value.slice(i);
      break;
    }
    light += value.slice(i, at);
    dark += value.slice(i, at);
    let depth = 0;
    let comma = -1;
    let end = -1;
    for (let j = at + "light-dark".length; j < value.length; j++) {
      const ch = value[j];
      if (ch === "(") depth++;
      else if (ch === ")") {
        depth--;
        if (depth === 0) {
          end = j;
          break;
        }
      } else if (ch === "," && depth === 1 && comma < 0) comma = j;
    }
    if (comma < 0 || end < 0)
      throw new Error(`malformed light-dark(): ${value}`);
    const a = splitLightDark(
      value.slice(at + "light-dark(".length, comma).trim(),
    );
    const b = splitLightDark(value.slice(comma + 1, end).trim());
    light += a.light;
    dark += b.dark;
    i = end + 1;
  }
  return { light, dark };
}

interface Lines {
  base: string[];
  dark: string[];
  p3: string[];
  /** Wide-gamut values whose Dark half goes through the Dark block. */
  p3Dark: string[];
  /** Values under a coarse pointer. */
  coarse?: string[];
  /**
   * The size tokens a density restates, fine and coarse pointer: declared on
   * the scope only outside every density scope (OUTSIDE_DENSITY).
   */
  sized?: { base: string[]; coarse: string[] };
  /** Values per density scope, fine and coarse pointer. */
  density?: Partial<Record<TokenDensity, { base: string[]; coarse: string[] }>>;
}

function scoped(
  lines: Lines,
  density: TokenDensity,
): { base: string[]; coarse: string[] } {
  lines.density ??= {};
  return (lines.density[density] ??= { base: [], coarse: [] });
}

function section(title: string): string {
  return `/* ── ${title} ── */`;
}

function declare(lines: Lines, t: TokenDef, groups: { last?: string }): void {
  if (groups.last !== t.group) {
    lines.base.push("", section(t.group));
    groups.last = t.group;
  }
  const v = cssValue(t.type, t.light, t.dark);
  if (t.density) {
    // Outside every density scope, the comfortable values. Every density
    // scope restates every value, a density the map leaves out with the
    // comfortable one, so a scope nested in another one reads its own.
    const sized = (lines.sized ??= { base: [], coarse: [] });
    sized.base.push(`/* ${t.description} */`, `--${t.name}: ${v.base};`);
    if (t.coarse !== undefined && t.coarse !== t.light)
      sized.coarse.push(`--${t.name}: ${t.coarse};`);
    for (const d of DENSITIES) {
      const own = d === "comfortable" ? undefined : t.density[d];
      const value = own?.value ?? t.light;
      const coarse = own ? own.coarse : t.coarse;
      const out = scoped(lines, d);
      out.base.push(`--${t.name}: ${value};`);
      if (coarse !== undefined && coarse !== value)
        out.coarse.push(`--${t.name}: ${coarse};`);
    }
    return;
  }
  lines.base.push(`/* ${t.description} */`, `--${t.name}: ${v.base};`);
  if (v.dark !== undefined) lines.dark.push(`--${t.name}: ${v.dark};`);
  if (t.p3) {
    const p = cssValue(t.type, t.p3.light, t.p3.dark);
    lines.p3.push(`--${t.name}: ${p.base};`);
    if (p.dark !== undefined) lines.p3Dark.push(`--${t.name}: ${p.dark};`);
  }
  if (t.coarse !== undefined && t.coarse !== t.light)
    (lines.coarse ??= []).push(`--${t.name}: ${t.coarse};`);
}

/** The pointer and density rules: after every mode block, in density order. */
function sizeRules(scope: string, lines: Lines): string[] {
  const out: string[] = [];
  const coarse = (selector: string, decls: readonly string[]) => {
    if (decls.length === 0) return;
    out.push(
      "",
      `${COARSE_POINTER} {`,
      `  ${selector} {`,
      indent(decls, "    "),
      "  }",
      "}",
    );
  };
  if (lines.coarse?.length) {
    out.push("", "/* A coarse pointer: the touch floors. */");
    coarse(scope, lines.coarse);
  }
  if (lines.sized) {
    const outside = `${scope}${OUTSIDE_DENSITY}`;
    out.push(
      "",
      "/* The sizes a density restates, outside every density scope: the",
      "   comfortable values. Inside one, the nearest scope's values inherit. */",
      `${outside} {`,
      indent(lines.sized.base, "  "),
      "}",
    );
    coarse(outside, lines.sized.coarse);
  }
  for (const d of DENSITIES) {
    const block = lines.density?.[d];
    if (!block) continue;
    out.push(
      "",
      `/* Density ${d}: the values this scope restates. */`,
      `${densityScope(d)} {`,
      indent(block.base, "  "),
      "}",
    );
    coarse(densityScope(d), block.coarse);
  }
  return out;
}

function indent(lines: readonly string[], by: string): string {
  return lines.map((l) => (l === "" ? "" : by + l)).join("\n");
}

/**
 * The rules of one scope: the base block, the Dark block (explicit and
 * system) and the wide-gamut block. `scope` is the selector of the base
 * block; the switches are appended to it.
 */
function scopeRules(
  scope: string,
  lines: Lines,
  options: { colorScheme?: boolean } = {},
): string {
  const out: string[] = [];
  const head = options.colorScheme ? ["color-scheme: light;"] : [];
  out.push(`${scope} {`, indent([...head, ...lines.base], "  "), "}");
  if (options.colorScheme) {
    out.push(
      "",
      `${scope}${SYSTEM_SWITCH} {`,
      "  color-scheme: light dark;",
      "}",
      "",
      `${scope}${DARK_SWITCH} {`,
      "  color-scheme: dark;",
      "}",
    );
  }
  // The wide-gamut block comes before the Dark block: both have the same
  // specificity, so the later one wins, and a Dark value must never lose to
  // a Light P3 value on a P3 screen. A P3 value with a Dark half of its own
  // follows the Dark block inside the same media query.
  if (lines.p3.length > 0) {
    out.push(
      "",
      "/* Display-P3 headroom for bare brand surfaces only: a fill that carries",
      "   text stays sRGB, so its measured contrast holds on every screen. */",
      "@media (color-gamut: p3) {",
      `  ${scope} {`,
      indent(lines.p3, "    "),
      "  }",
      "}",
    );
  }
  if (lines.dark.length > 0) {
    out.push(
      "",
      "/* Dark: the values this mode restates. */",
      `${scope}${DARK_SWITCH} {`,
      indent(lines.dark, "  "),
      "}",
      "",
      "@media (prefers-color-scheme: dark) {",
      `  ${scope}${SYSTEM_SWITCH} {`,
      indent(lines.dark, "    "),
      "  }",
      "}",
    );
  }
  if (lines.p3Dark.length > 0) {
    out.push(
      "",
      "@media (color-gamut: p3) {",
      `  ${scope}${DARK_SWITCH} {`,
      indent(lines.p3Dark, "    "),
      "  }",
      "}",
      "",
      "@media (color-gamut: p3) and (prefers-color-scheme: dark) {",
      `  ${scope}${SYSTEM_SWITCH} {`,
      indent(lines.p3Dark, "    "),
      "  }",
      "}",
    );
  }
  out.push(...sizeRules(scope, lines));
  return out.join("\n");
}

function collect(tokens: readonly TokenDef[]): Lines {
  const lines: Lines = { base: [], dark: [], p3: [], p3Dark: [] };
  const groups: { last?: string } = {};
  for (const t of tokens) declare(lines, t, groups);
  return lines;
}

function aliasLines(tokens: readonly TokenDef[]): string[] {
  const out: string[] = [];
  for (const t of tokens)
    for (const alias of t.aliases ?? [])
      out.push(`--${alias}: var(--${t.name});`);
  return out;
}

function layered(body: string): string {
  return `@layer aurora.tokens {\n${indent(body.split("\n"), "  ")}\n}\n`;
}

const GENERATED =
  "GENERATED from the token list (packages/tokens/src/lib/tokens) by `pnpm tokens:gen`. Do not edit.";

function header(title: string, body: readonly string[]): string {
  return [
    "/*",
    ` * ${title}`,
    " *",
    ...body.map((l) => ` * ${l}`.trimEnd()),
    " *",
    ` * ${GENERATED}`,
    " */",
    LAYER_ORDER,
    "",
  ].join("\n");
}

/** `core.css`: refs and roles that are the same in every brand. No brand hue. */
export function renderCoreCss(core: readonly TokenDef[]): string {
  return (
    header("Aurora core tokens: the roles every brand shares.", [
      "Status tones as primitives (--au-ref-*), and the roles a component reads",
      "(--au-*) as references and formulas over them and over the brand slots.",
      "It names no brand colour: load a brand file beside it",
      "(brands/default.css, or your own).",
    ]) +
    "\n" +
    layered(
      scopeRules(BRAND_SCOPE, collect(core), { colorScheme: true }) +
        "\n\n" +
        CONTROL_ROW_RULE,
    )
  );
}

/** `brands/default.css`: the default brand's value for every brand slot. */
export function renderDefaultBrandCss(slots: readonly TokenDef[]): string {
  return (
    header(
      "Aurora's default brand: a value for every slot of the brand contract.",
      [
        "It applies to every brand scope at zero specificity, so a brand file",
        '(`[data-aurora-brand="id"]`) refills only the slots it wants to.',
      ],
    ) +
    "\n" +
    layered(scopeRules(BRAND_SCOPE, collect(slots)))
  );
}

/** `aliases.css`: the old unprefixed names, each a `var()` of its `--au-*` token. */
export function renderAliasCss(tokens: readonly TokenDef[]): string {
  return (
    header("Deprecated names: every pre-`--au-` custom property as an alias.", [
      `${ALIAS_DEPRECATION}: every name below arrives with the prefix in`,
      `${ALIAS_WINDOW.since} and is removed in ${ALIAS_WINDOW.removeIn}. Reading an old name keeps working until`,
      "then. Setting one no longer moves the roles derived from it: set the",
      "--au-* token instead.",
    ]) +
    "\n" +
    layered(`${BRAND_SCOPE} {\n${indent(aliasLines(tokens), "  ")}\n}`)
  );
}

/** `product.css`: the product tier, under its old names. */
export function renderProductCss(product: readonly TokenDef[]): string {
  return (
    header("Product tokens the package still carries, deprecated.", [
      "Money types, the fee ladder, the spheres and the paper belong to the",
      "first consuming app. They stay until no kit component, story or",
      "specimen reads one, and are not part of core.css.",
    ]) +
    "\n" +
    layered(scopeRules(BRAND_SCOPE, collect(product)))
  );
}

/**
 * `aurora.css`: core, the default brand, the aliases and the product tier in
 * one file and one block per mode. The kit's stylesheet imports it; it is
 * also the file the token readers (the Handbook's generator, the contrast
 * gate, the mail resolver) parse.
 */
export function renderBundleCss(parts: {
  core: readonly TokenDef[];
  slots: readonly TokenDef[];
  product: readonly TokenDef[];
}): string {
  const lines = collect([...parts.core, ...parts.slots]);
  const product = collect(parts.product);
  const all: Lines = {
    base: [
      ...lines.base,
      "",
      section(
        `Deprecated names (aliases of the tokens above), ${ALIAS_DEPRECATION}`,
      ),
      ...aliasLines([...parts.core, ...parts.slots]),
      "",
      section("Product tier (deprecated, old names)"),
      ...product.base,
    ],
    dark: [...lines.dark, ...product.dark],
    p3: [...lines.p3, ...product.p3],
    p3Dark: [...lines.p3Dark, ...product.p3Dark],
    ...(lines.coarse ? { coarse: lines.coarse } : {}),
    ...(lines.sized ? { sized: lines.sized } : {}),
    ...(lines.density ? { density: lines.density } : {}),
  };
  return (
    header(
      "Aurora's tokens in one file: core, the default brand, the deprecated names and the product tier.",
      [
        "Light and Dark are one block: a colour that differs is written as",
        "light-dark(light, dark) and follows color-scheme, which `.dark` or",
        'data-aurora-mode="dark" switches (data-aurora-mode="system" follows the',
        "operating system). Values that are not colours have a Dark block.",
        "",
        "Declared on every element that carries data-aurora-brand or the legacy",
        "data-theme, so a nested scope resolves every formula against its own",
        "values. A consumer overrides a token from a brand file, from any later",
        "layer or from unlayered CSS.",
      ],
    ) +
    "\n" +
    layered(
      scopeRules(BRAND_SCOPE, all, { colorScheme: true }) +
        "\n\n" +
        CONTROL_ROW_RULE,
    )
  );
}

export interface BrandCssOptions {
  /** The brand's id: the value of `data-aurora-brand`. */
  id: string;
  /** A value per slot it refills. Unknown slot names throw. */
  values: BrandValues;
  /** Extra colour primitives the brand declares (`au-ref-primary-9` …). */
  refs?: BrandValues;
  /**
   * The base selector. Default `[data-aurora-brand="<id>"]`; an app that
   * still stamps the legacy attribute passes `[data-theme="<id>"]`.
   */
  selector?: string;
  /**
   * `true` (default) wraps the rules in `@layer aurora.tokens`, for a brand
   * file imported with the kit's stylesheet. `false` leaves them unlayered,
   * for a runtime `<style>` or stylesheet route that must win wherever it
   * lands in the document.
   */
  layer?: boolean;
  /** A comment for the top of the file. */
  banner?: string;
  /**
   * `true` (default) writes a colour pair once, as `light-dark()`: right for
   * a file that goes through a build, which lowers it for older browsers.
   * `false` writes plain values and a Dark block, for a stylesheet that is
   * served as it is (a tenant's brand at runtime) and must work in a browser
   * without `light-dark()`.
   */
  lightDark?: boolean;
}

/** A brand as CSS: the slots it refills, written under its own selector. */
export function renderBrandCss(options: BrandCssOptions): string {
  const scope = options.selector ?? `[data-aurora-brand="${options.id}"]`;
  const lines: Lines = { base: [], dark: [], p3: [], p3Dark: [] };
  const write = (name: string, type: TokenType, value: BrandValue) => {
    let v = cssValue(type, value.light, value.dark);
    if (options.lightDark === false) {
      const base = splitLightDark(v.base);
      const dark =
        v.dark === undefined ? base.dark : splitLightDark(v.dark).dark;
      v =
        dark === base.light ? { base: base.light } : { base: base.light, dark };
    }
    lines.base.push(`--${name}: ${v.base};`);
    if (v.dark !== undefined) lines.dark.push(`--${name}: ${v.dark};`);
  };
  for (const [name, value] of Object.entries(options.refs ?? {}))
    write(name, "color", value);
  for (const [name, value] of Object.entries(options.values)) {
    const slot = findToken(name);
    if (!slot || slot.owner !== "brand")
      throw new Error(
        `renderBrandCss: "${name}" is not a slot of the brand contract`,
      );
    write(name, slot.type, value);
    if (value.p3) {
      const p = cssValue(slot.type, value.p3.light, value.p3.dark);
      lines.p3.push(`--${name}: ${p.base};`);
      if (p.dark !== undefined) lines.p3Dark.push(`--${name}: ${p.dark};`);
    }
  }
  const rules = scopeRules(scope, lines);
  const banner = options.banner ? `/* ${options.banner} */\n` : "";
  // A layered file states the layer order first, like every Aurora
  // stylesheet, so it lands in the right place whatever is imported first.
  return (
    banner +
    (options.layer === false
      ? rules + "\n"
      : `${LAYER_ORDER}\n\n${layered(rules)}`)
  );
}

export interface TokensCssOptions {
  /** The tokens to declare; each one's `aliases` follow it as `var()`s. */
  tokens: readonly TokenDef[];
  /** The selector of the base block. */
  selector: string;
  /** `true` (default) wraps the rules in `@layer aurora.tokens`. */
  layer?: boolean;
  /** A comment for the top of the file. */
  banner?: string;
}

/**
 * Any token list as CSS under a selector, with the same rules as Aurora's
 * own files (`light-dark()` for colours, a Dark block for the rest). An app
 * uses it for the tokens it owns: its product tier under its own prefix,
 * with the old names as aliases.
 */
export function renderTokensCss(options: TokensCssOptions): string {
  const lines = collect(options.tokens);
  const aliases = aliasLines(options.tokens);
  const all: Lines = {
    ...lines,
    base:
      aliases.length > 0
        ? [...lines.base, "", section("Old names"), ...aliases]
        : lines.base,
  };
  const rules = scopeRules(options.selector, all);
  const banner = options.banner ? `/* ${options.banner} */\n` : "";
  return (
    banner +
    (options.layer === false
      ? rules + "\n"
      : `${LAYER_ORDER}\n\n${layered(rules)}`)
  );
}

/** The markers of the generated region inside `tailwind.css`. */
export const THEME_REGION_BEGIN =
  "/* tokens:gen theme begin: generated from the token list by `pnpm tokens:gen`. Edit the list, not these lines. */";
export const THEME_REGION_END = "/* tokens:gen theme end */";

/**
 * The colour, shadow and size lines of the Tailwind `@theme` mapping: one
 * `--color-<utility>`, `--shadow-<utility>` or `--spacing-<utility>` line per
 * utility, each pointing
 * at its token. Aurora's own utilities come first, the product tier's after
 * them. No line points at itself.
 */
export function renderThemeLines(): string[] {
  const own: string[] = [];
  const product: string[] = [];
  const push = (line: string, name: string) => {
    const t = findToken(name);
    if (!t) throw new Error(`renderThemeLines: no token "${name}"`);
    (t.tier === "product" ? product : own).push(line);
  };
  for (const [utility, name] of Object.entries(TAILWIND_COLORS))
    push(`--color-${utility}: var(--${name});`, name);
  for (const [utility, name] of Object.entries(TAILWIND_SHADOWS))
    push(`--shadow-${utility}: var(--${name});`, name);
  for (const [utility, name] of Object.entries(TAILWIND_SPACING))
    push(`--spacing-${utility}: var(--${name});`, name);
  return [
    THEME_REGION_BEGIN,
    "/* Stable utility names over --au-* tokens. */",
    ...own,
    "/* The product tier (deprecated with it). */",
    ...product,
    THEME_REGION_END,
  ];
}

/** `tailwind.css` with its generated region rewritten from the token list. */
export function replaceThemeRegion(tailwindCss: string): string {
  const begin = tailwindCss.indexOf(THEME_REGION_BEGIN);
  const end = tailwindCss.indexOf(THEME_REGION_END);
  if (begin < 0 || end < 0)
    throw new Error("tailwind.css has no tokens:gen theme region");
  const lineStart = tailwindCss.lastIndexOf("\n", begin) + 1;
  const pad = tailwindCss.slice(lineStart, begin);
  return (
    tailwindCss.slice(0, lineStart) +
    indent(renderThemeLines(), pad) +
    tailwindCss.slice(end + THEME_REGION_END.length)
  );
}

/**
 * The token list as two plain blocks: every name with its Light value, then
 * what Dark restates. For tools that read a value per mode (the Handbook's
 * generator, the static design plates, the guards) and cannot evaluate
 * `light-dark()`. Never shipped as a stylesheet.
 *
 * Every `--au-*` token is in it, every deprecated name with its token's own
 * value and note, and the product tier. The selectors are the legacy ones,
 * so a reader written for the hand-written theme file parses it unchanged.
 */
export function renderModeBlocks(tokens: readonly TokenDef[]): string {
  const light: string[] = [];
  const dark: string[] = [];
  let group: string | undefined;
  const emit = (name: string, note: string, l: string, d: string) => {
    light.push(`/* ${note} */`, `--${name}: ${l};`);
    if (d !== l) dark.push(`--${name}: ${d};`);
  };
  for (const t of tokens) {
    if (group !== t.group) {
      light.push("", section(t.group));
      group = t.group;
    }
    const css = cssValue(t.type, t.light, t.dark);
    const split = splitLightDark(css.base);
    const d =
      css.dark === undefined ? split.dark : splitLightDark(css.dark).dark;
    emit(t.name, t.description, split.light, d);
    for (const alias of t.aliases ?? [])
      emit(alias, ALIAS_NOTES[alias] ?? t.description, split.light, d);
  }
  return [
    '[data-theme="aurora"] {',
    indent(light, "  "),
    "}",
    "",
    '[data-theme="aurora"].dark {',
    indent(dark, "  "),
    "}",
    "",
  ].join("\n");
}

/** Old name to new name, for a codemod or a migration table. */
export function aliasTable(): Array<{
  old: string;
  token: string;
  since: string;
  removeIn: string;
}> {
  return Object.entries(DEPRECATED_ALIASES).map(([old, name]) => ({
    old: `--${old}`,
    token: `--${name}`,
    ...ALIAS_WINDOW,
  }));
}

/**
 * `deprecated.json`: the deprecated custom properties as data for tools, from
 * the same table as `aliases.css`. `replacedBy` is the `--au-*` token that
 * took over, or null for a name removed without successor.
 */
export function renderDeprecatedJson(): string {
  const names: Record<
    string,
    { replacedBy: string | null; since: string; removeIn: string }
  > = {};
  for (const row of aliasTable().sort((a, b) => (a.old < b.old ? -1 : 1)))
    names[row.old] = {
      replacedBy: row.token,
      since: row.since,
      removeIn: row.removeIn,
    };
  return `${JSON.stringify({ version: 1, names }, null, 2)}\n`;
}

/**
 * The sheets that declare custom properties, in the order that decides a
 * name declared in several: the first one wins, so a brand slot belongs to
 * the default brand and not to a demo brand that fills it again.
 * `aurora.css` is left out: it only bundles the others.
 */
export const DECLARING_SHEETS = [
  "core.css",
  "brands/default.css",
  "brands/neutral.css",
  "aliases.css",
  "product.css",
  "tailwind.css",
] as const;

/**
 * `custom-properties.json`: every custom property the sheets declare, with
 * the first sheet (`DECLARING_SHEETS` order) that declares it. Read from the
 * rendered sheets, because `tailwind.css` is partly hand-written.
 */
export function renderCustomPropertiesJson(
  sheets: Readonly<Record<string, string>>,
): string {
  const found = new Map<string, string>();
  for (const sheet of DECLARING_SHEETS) {
    const css = (sheets[sheet] ?? "").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of css.matchAll(/(?:^|[;{}\s])(--[\w-]+)\s*:/g))
      if (!found.has(m[1]!)) found.set(m[1]!, sheet);
  }
  const names: Record<string, { source: string }> = {};
  for (const name of [...found.keys()].sort())
    names[name] = { source: found.get(name)! };
  return `${JSON.stringify({ version: 1, names }, null, 2)}\n`;
}
