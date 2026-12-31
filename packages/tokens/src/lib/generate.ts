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
 * - Except the values an attribute's nearest scope decides, the sizes of a
 *   density and the knobs of a look axis: a brand scope declares them only
 *   outside every scope of that attribute, and each scope restates all of
 *   them, so the nearest `data-aurora-density` or `data-aurora-edges` wins.
 *   A knob is a plain number, a literal colour or a keyword. A build lowers
 *   `light-dark()` to a value the declaring element decides, so a preset with
 *   a colour pair also declares its knobs on the brand scopes inside it: a
 *   Dark island in a Light page takes the Dark half there.
 * - A role whose formula reads a knob is declared on every scope of the
 *   knob's axis as well: the scope may be any element inside a brand, and
 *   what it inherits there is the brand scope's finished value.
 * - Core and the default brand use `:where()`: zero specificity, so any brand
 *   file (`[data-aurora-brand="id"]`) wins without caring about import order.
 */
import {
  ALIAS_DEPRECATION,
  ALIAS_NOTES,
  ALIAS_WINDOW,
  DEPRECATED_ALIASES,
  RENAMED_SLOTS,
  token as findToken,
  withRenamedSlots,
} from "./tokens/index.js";
import {
  TAILWIND_AT_REST,
  TAILWIND_COLORS,
  TAILWIND_SHADOWS,
  TAILWIND_SPACING,
} from "./tokens/tailwind.js";
import {
  DENSITIES,
  LOOK_AXES,
  type BrandValue,
  type BrandValues,
  type LookAxis,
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
/** A screen from `md`: a tablet and up. */
export const WIDE_SCREEN = "@media (width >= 48rem)";
/** A reader who asked the system for more contrast. */
export const MORE_CONTRAST = "@media (prefers-contrast: more)";

/**
 * Appended to a scope's selector for the values the nearest scope of an
 * attribute decides: an element that sits inside no scope of the attribute.
 * A brand scope nested in such a scope declares every other token again, but
 * not these: it inherits them from the nearest scope around it.
 */
export function outsideScopes(attribute: string): string {
  return `:where(:not([${attribute}] *))`;
}

/**
 * A scope of an attribute: the elements that carry it, with this value or
 * with any. Every named value restates every token the attribute moves, and
 * nothing below a scope declares them again unless it is a scope itself, so
 * the nearest scope wins by inheritance.
 */
export function attributeScope(attribute: string, value?: string): string {
  return value === undefined
    ? `:where([${attribute}])`
    : `:where([${attribute}="${value}"])`;
}

/**
 * The brand scopes for which a scope with this value is the nearest one of
 * the attribute, and which carry none themselves. A scope with another value
 * between the two excludes them, so nesting two values holds; the one case
 * left out is a value nested in itself with another between, where the brand
 * scope inherits.
 */
export function brandsInScope(attribute: string, value: string): string {
  return `${attributeScope(attribute, value)} ${BRAND_SCOPE}:where(:not([${attribute}], [${attribute}="${value}"] [${attribute}] *))`;
}

const DENSITY_ATTRIBUTE = "data-aurora-density";
/** Outside every density scope (`outsideScopes`). */
export const OUTSIDE_DENSITY = outsideScopes(DENSITY_ATTRIBUTE);
/** A density scope: the element that carries `data-aurora-density`. */
export function densityScope(density: TokenDensity): string {
  return attributeScope(DENSITY_ATTRIBUTE, density);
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
  /** What the nearest scope of an attribute decides, by attribute. */
  nearest?: Map<string, NearestLines>;
  /** The roles that follow a look axis: restated on every scope of it. */
  roles: AxisLine[];
}

/** A declaration every scope of a look axis restates. */
interface AxisLine {
  attribute: string;
  line: string;
}

/** Declarations under a fine pointer, and those a coarse one or a wide screen changes. */
interface PointerLines {
  base: string[];
  coarse: string[];
  wide: string[];
}

/** The lines of one attribute whose nearest scope decides: see `Nearest`. */
interface NearestLines {
  outsideNote: string;
  open: boolean;
  /** Declared on the brand scope only outside every scope (outsideScopes). */
  outside: PointerLines;
  /** Per value of the attribute, in the attribute's order. */
  scopes: Map<string, PointerLines & { note: string }>;
  /** Whether a scope restates its values on the brand scopes inside it. */
  pairs: boolean;
  /** What every scope takes under `prefers-contrast: more`. */
  moreContrast: string[];
}

/** One value, or one of its own under a coarse pointer or on a wide screen. */
interface PointerValue {
  value: string;
  coarse?: string | undefined;
  wide?: string | undefined;
}

/**
 * A token whose value the nearest scope of an attribute decides: its value
 * outside every scope, and in each one. The density and every look axis are
 * read into this one shape, so both are written by the same rules.
 */
interface Nearest {
  attribute: string;
  /**
   * Whether the attribute takes a value no rule restates (`custom`). Its
   * outermost scope then starts from the values outside every scope, so a
   * token the element does not set itself is still defined below it.
   */
  open: boolean;
  outsideNote: string;
  outside: PointerValue;
  scopes: Array<PointerValue & { name: string; note: string }>;
  moreContrast?: string;
}

function nearestOf(t: TokenDef): Nearest | undefined {
  if (t.wide !== undefined && !t.density)
    throw new Error(
      `--${t.name}: \`wide\` needs a \`density\` map, nothing else writes the wide screen's value`,
    );
  if (t.density) {
    // A density the map leaves out restates the comfortable value, so a
    // scope nested in another one reads its own.
    const own: PointerValue = {
      value: t.light,
      coarse: t.coarse,
      wide: t.wide,
    };
    return {
      attribute: DENSITY_ATTRIBUTE,
      open: false,
      outsideNote: [
        "/* The sizes a density restates, outside every density scope: the",
        "   comfortable values. Inside one, the nearest scope's values inherit. */",
      ].join("\n"),
      outside: own,
      scopes: DENSITIES.map((d) => ({
        ...((d === "comfortable" ? undefined : t.density?.[d]) ?? own),
        name: d,
        note: `/* Density ${d}: the values this scope restates. */`,
      })),
    };
  }
  if (t.look) {
    const { axis: name, presets } = t.look;
    const axis: LookAxis = LOOK_AXES[name];
    const values: Readonly<Record<string, string>> = presets;
    return {
      attribute: axis.attribute,
      open: true,
      outsideNote: [
        `/* Look axis ${name}, outside every scope of it and on the outermost one: the`,
        `   ${axis.default} preset. A custom scope sets what it wants on top; further in,`,
        "   the nearest scope's values inherit. */",
      ].join("\n"),
      outside: { value: cssValue(t.type, t.light, t.dark).base },
      scopes: axis.presets.map((preset) => ({
        value: values[preset]!,
        name: preset,
        note: `/* Look axis ${name}, ${preset}: the values this scope restates. */`,
      })),
      ...(axis.moreContrast === undefined
        ? {}
        : { moreContrast: values[axis.moreContrast]! }),
    };
  }
  return undefined;
}

/** The lines of an attribute, made empty on its first token. */
function nearestLines(lines: Lines, n: Nearest): NearestLines {
  lines.nearest ??= new Map();
  let out = lines.nearest.get(n.attribute);
  if (!out) {
    out = {
      outsideNote: n.outsideNote,
      open: n.open,
      outside: { base: [], coarse: [], wide: [] },
      scopes: new Map(
        n.scopes.map((s) => [
          s.name,
          { note: s.note, base: [], coarse: [], wide: [] },
        ]),
      ),
      pairs: false,
      moreContrast: [],
    };
    lines.nearest.set(n.attribute, out);
  }
  return out;
}

function declareNearest(lines: Lines, t: TokenDef, n: Nearest): void {
  const to = nearestLines(lines, n);
  const write = (out: PointerLines, v: PointerValue) => {
    out.base.push(`--${t.name}: ${v.value};`);
    if (v.coarse !== undefined && v.coarse !== v.value)
      out.coarse.push(`--${t.name}: ${v.coarse};`);
    if (v.wide !== undefined && v.wide !== v.value)
      out.wide.push(`--${t.name}: ${v.wide};`);
  };
  to.outside.base.push(`/* ${t.description} */`);
  write(to.outside, n.outside);
  for (const s of n.scopes) write(to.scopes.get(s.name)!, s);
  to.pairs ||= n.scopes.some((s) => s.value.includes("light-dark("));
  if (n.moreContrast !== undefined)
    to.moreContrast.push(`--${t.name}: ${n.moreContrast} !important;`);
}

/**
 * The tokens of a list whose formula follows a look axis, each with the
 * axis's attribute: they read one of its knobs, directly or through another
 * role. A knob itself is not among them.
 */
export function axisRoles(
  tokens: readonly TokenDef[],
): Array<{ token: TokenDef; attribute: string }> {
  const own = new Map(tokens.map((t) => [t.name, t]));
  const attributes = (t: TokenDef): Set<string> => {
    const out = new Set<string>();
    const seen = new Set<string>([t.name]);
    const walk = (value: string) => {
      for (const m of value.matchAll(/var\(\s*--([\w-]+)/g)) {
        const read = own.get(m[1]!) ?? findToken(m[1]!);
        if (!read || seen.has(read.name)) continue;
        seen.add(read.name);
        if (read.look) out.add(LOOK_AXES[read.look.axis].attribute);
        else walk(`${read.light} ${read.dark ?? ""}`);
      }
    };
    if (!t.look) walk(`${t.light} ${t.dark ?? ""}`);
    return out;
  };
  return tokens.flatMap((token) =>
    [...attributes(token)].map((attribute) => ({ token, attribute })),
  );
}

/**
 * The declarations an axis scope restates. The scope may be any element, and
 * no selector says which mode it is in: a role that needs a Dark block of its
 * own cannot be restated and keeps the value of its brand scope. Aurora's own
 * roles put what differs by mode into a token they read (a test holds that).
 */
function axisLines(tokens: readonly TokenDef[]): AxisLine[] {
  return axisRoles(tokens).flatMap(({ token: t, attribute }) => {
    const v = cssValue(t.type, t.light, t.dark);
    return v.dark === undefined
      ? [{ attribute, line: `--${t.name}: ${v.base};` }]
      : [];
  });
}

/**
 * The rules that restate these declarations, one per set of axes that reach
 * them: a line two axes reach stands once, under the scopes of both.
 */
function axisRules(lines: readonly AxisLine[], note: string): string[] {
  const reached = new Map<string, Set<string>>();
  for (const { line, attribute } of lines)
    reached.set(line, (reached.get(line) ?? new Set()).add(attribute));
  const rules = new Map<string, string[]>();
  for (const [line, attributes] of reached) {
    const scopes = [...attributes].sort().map((a) => `[${a}]`);
    const selector = `:where(${scopes.join(", ")})`;
    rules.set(selector, [...(rules.get(selector) ?? []), line]);
  }
  return [...rules].flatMap(([selector, own]) => [
    "",
    note,
    `${selector} {`,
    indent(own, "  "),
    "}",
  ]);
}

function section(title: string): string {
  return `/* ── ${title} ── */`;
}

function declare(lines: Lines, t: TokenDef, groups: { last?: string }): void {
  const nearest = nearestOf(t);
  if (nearest) {
    declareNearest(lines, t, nearest);
    return;
  }
  if (groups.last !== t.group) {
    lines.base.push("", section(t.group));
    groups.last = t.group;
  }
  const v = cssValue(t.type, t.light, t.dark);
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

/**
 * The pointer rules and those of every attribute whose nearest scope decides
 * (the density, the look axes): after every mode block.
 */
function nearestRules(scope: string, lines: Lines): string[] {
  const out: string[] = [];
  const within = (
    media: string,
    selector: string,
    decls: readonly string[],
  ) => {
    if (decls.length === 0) return;
    out.push(
      "",
      `${media} {`,
      `  ${selector} {`,
      indent(decls, "    "),
      "  }",
      "}",
    );
  };
  if (lines.coarse?.length) {
    out.push("", "/* A coarse pointer: the touch floors. */");
    within(COARSE_POINTER, scope, lines.coarse);
  }
  for (const [attribute, n] of lines.nearest ?? []) {
    const any = attributeScope(attribute);
    const outside = [scope, ...(n.open ? [any] : [])]
      .map((s) => `${s}${outsideScopes(attribute)}`)
      .join(", ");
    out.push(
      "",
      n.outsideNote,
      `${outside} {`,
      indent(n.outside.base, "  "),
      "}",
    );
    within(COARSE_POINTER, outside, n.outside.coarse);
    within(WIDE_SCREEN, outside, n.outside.wide);
    for (const [value, block] of n.scopes) {
      const selector = [
        attributeScope(attribute, value),
        ...(n.pairs ? [brandsInScope(attribute, value)] : []),
      ].join(", ");
      out.push("", block.note, `${selector} {`, indent(block.base, "  "), "}");
      within(COARSE_POINTER, selector, block.coarse);
      within(WIDE_SCREEN, selector, block.wide);
    }
    if (n.moreContrast.length > 0)
      out.push(
        "",
        "/* More contrast asked for: every scope takes the preset the axis names",
        "   for it, a `custom` one too, whose own values are often inline (hence",
        "   !important). */",
        `${MORE_CONTRAST} {`,
        `  ${scope}${outsideScopes(attribute)},`,
        `  ${any} {`,
        indent(n.moreContrast, "    "),
        "  }",
        "}",
      );
  }
  out.push(
    ...axisRules(
      lines.roles,
      "/* The roles that read a look axis, on every scope of it: a formula\n   resolves on the element that declares it. */",
    ),
  );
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
  out.push(...nearestRules(scope, lines));
  return out.join("\n");
}

function collect(tokens: readonly TokenDef[]): Lines {
  const lines: Lines = {
    base: [],
    dark: [],
    p3: [],
    p3Dark: [],
    roles: axisLines(tokens),
  };
  const groups: { last?: string } = {};
  for (const t of tokens) declare(lines, t, groups);
  return lines;
}

function aliasLines(tokens: readonly TokenDef[]): string[] {
  const out: string[] = [];
  for (const t of tokens)
    for (const alias of t.aliases ?? [])
      // short: with a longer comment the formatter breaks the longest line in two
      out.push(`--${alias}: var(--${t.name}); /* old */`);
  return out;
}

/**
 * The old names of the roles that read a knob, on every scope of its axis:
 * an alias resolves on the element that declares it, like the role itself.
 */
function aliasScopeRules(tokens: readonly TokenDef[]): string {
  const lines = axisRoles(tokens).flatMap(({ token: t, attribute }) =>
    aliasLines([t]).map((line) => ({ attribute, line })),
  );
  return axisRules(
    lines,
    "/* The old names of the roles an axis scope restates. */",
  )
    .map((l) => `\n${l}`)
    .join("");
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
      ALIAS_DEPRECATION,
      `Every name below took the prefix in ${ALIAS_WINDOW.since}. Reading an old name keeps`,
      "working until a cleanup release removes them together. Setting one no",
      "longer moves the roles derived from it: set the --au-* token instead.",
    ]) +
    "\n" +
    layered(
      `${BRAND_SCOPE} {\n${indent(aliasLines(tokens), "  ")}\n}` +
        aliasScopeRules(tokens),
    )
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
    roles: [...lines.roles, ...product.roles],
    ...(lines.coarse ? { coarse: lines.coarse } : {}),
    ...(lines.nearest ? { nearest: lines.nearest } : {}),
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
        aliasScopeRules([...parts.core, ...parts.slots]) +
        "\n\n" +
        CONTROL_ROW_RULE,
    )
  );
}

export interface BrandCssOptions {
  /** The brand's id: the value of `data-aurora-brand`. */
  id: string;
  /**
   * A value per slot it refills. Unknown slot names throw. The earlier name
   * of a slot (`RENAMED_SLOTS`, deprecated) is written as it is, which pins
   * that role on the brand's own scope, and fills the new slot too when that
   * is missing: an axis scope below takes its share of this brand's edge.
   */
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
  const lines: Lines = { base: [], dark: [], p3: [], p3Dark: [], roles: [] };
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
  for (const [name, value] of Object.entries(
    withRenamedSlots(options.values),
  )) {
    const slot = findToken(name);
    const renamed = slot && RENAMED_SLOTS[slot.name];
    if (!slot || (slot.owner !== "brand" && !renamed))
      throw new Error(
        `renderBrandCss: "${name}" is not a slot of the brand contract`,
      );
    if (renamed)
      lines.base.push(
        `/* Deprecated slot name: it pins the role on this scope. Fill --${renamed} alone. */`,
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
  const rules =
    scopeRules(options.selector, all) + aliasScopeRules(options.tokens);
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
    push(
      TAILWIND_AT_REST[utility]
        ? `--color-${utility}: var(--${TAILWIND_AT_REST[utility]}, var(--${name}));`
        : `--color-${utility}: var(--${name});`,
      name,
    );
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
  const names: Record<string, { replacedBy: string | null; since: string }> =
    {};
  for (const row of aliasTable().sort((a, b) => (a.old < b.old ? -1 : 1)))
    names[row.old] = {
      replacedBy: row.token,
      since: row.since,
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
