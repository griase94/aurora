/**
 * Aurora's tokens offline: two resolved token maps (Light and Dark).
 *
 * Its own module instead of test-local helpers, so the same resolver serves
 * the guard (`aurora-theme-contrast.test.ts`) and an ad-hoc measuring script.
 * A guard whose numbers cannot be reproduced outside the guard is hard to
 * maintain, and the pins in it are exactly such numbers.
 *
 * The maps are built from the token list (packages/tokens/src/lib/tokens),
 * the source the stylesheets are generated from. Every token is in them under
 * its `--au-*` name and under every deprecated name (with the same value),
 * and the product tier under its old names; a colour written once as
 * `light-dark(a, b)` is `a` in the Light map and `b` in the Dark one.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve as resolvePath } from "node:path";
import { fileURLToPath } from "node:url";
import {
  cssValue,
  splitLightDark,
} from "../../../packages/tokens/src/lib/generate.js";
import {
  LOOK_AXES,
  TOKENS,
  type TokenDef,
} from "../../../packages/tokens/src/lib/tokens/index.js";
import { mixOklab, mixOklch, mixSrgb, oklchToHex } from "./color";

// `import.meta.url`, not `__dirname`: this module also runs as a real ESM
// script (`pnpm kit:gen`, `pnpm mail:tokens`), where `__dirname` does not
// exist.
const repoRoot = resolvePath(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "..",
);

/** The generated one-file stylesheet, for the tests that read its text. */
export const auroraCssRaw = readFileSync(
  resolvePath(repoRoot, "packages", "tokens", "src", "lib", "aurora.css"),
  "utf8",
);

/** Comments leave first, from the whole file, so a block search never lands
 * in prose that quotes a selector. */
const CSS = auroraCssRaw.replace(/\/\*[\s\S]*?\*\//g, "");

/** The content of a `<selector> { … }` block, braces counted. */
export function block(marker: string): string {
  const start = CSS.indexOf(marker);
  if (start < 0) throw new Error(`block not found: ${marker}`);
  const open = CSS.indexOf("{", start);
  let depth = 0;
  let i = open;
  for (; i < CSS.length; i++) {
    if (CSS[i] === "{") depth++;
    else if (CSS[i] === "}" && --depth === 0) break;
  }
  return CSS.slice(open + 1, i);
}

export function declMap(src: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const m of src.matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
    map[m[1]!] = m[2]!.trim().replace(/\s+/g, " ");
  }
  return map;
}

export type Tokens = Record<string, string>;
type TonesPreset = (typeof LOOK_AXES.tones.presets)[number];

/**
 * One mode's map from a token list: names with their dashes, values as CSS.
 * A look axis stands at its default preset; `tones` names another set of
 * status tones.
 */
export function tokenMaps(
  tokens: readonly TokenDef[],
  tones: TonesPreset = LOOK_AXES.tones.default,
): {
  light: Tokens;
  dark: Tokens;
} {
  const light: Tokens = {};
  const dark: Tokens = {};
  for (const t of tokens) {
    const css =
      t.look?.axis === "tones"
        ? { base: t.look.presets[tones], dark: undefined }
        : cssValue(t.type, t.light, t.dark);
    const split = splitLightDark(css.base);
    light[`--${t.name}`] = split.light;
    dark[`--${t.name}`] =
      css.dark === undefined ? split.dark : splitLightDark(css.dark).dark;
    // A deprecated name is the same token: it carries the token's own
    // value here, so a guard written against the old name still reads the
    // formula or the literal, not a one-hop `var()`.
    for (const alias of t.aliases ?? []) {
      light[`--${alias}`] = light[`--${t.name}`]!;
      dark[`--${alias}`] = dark[`--${t.name}`]!;
    }
  }
  return { light, dark };
}

const MAPS = tokenMaps(TOKENS);

export const LIGHT: Tokens = MAPS.light;
export const DARK: Tokens = MAPS.dark;
/** Only what Dark restates: the tokens whose Dark value differs from Light. */
export const DARK_ONLY: Tokens = Object.fromEntries(
  Object.entries(DARK).filter(([name, value]) => LIGHT[name] !== value),
);

// "Light" / "Dark", the names the Kit-Handbuch shows: kit-gen copies them
// into kit-contrast.json, and Foundations/Color filters its two tables by them.
export const MODES: Array<[string, Tokens, boolean]> = [
  ["Light", LIGHT, false],
  ["Dark", DARK, true],
];

/** Both modes under every set of status tones: what a status pair must hold. */
export const TONE_MODES: Array<[string, Tokens, boolean]> =
  LOOK_AXES.tones.presets.flatMap((tones): typeof MODES => {
    if (tones === LOOK_AXES.tones.default) return MODES;
    const maps = tokenMaps(TOKENS, tones);
    return [
      [`Light, ${tones}`, maps.light, false],
      [`Dark, ${tones}`, maps.dark, true],
    ];
  });

/**
 * Resolves a value down to a hex: var() chains, and color-mix() in both
 * spaces and with the arguments in either order. Throws instead of quietly
 * passing `undefined` on: a guard that cannot find a colour and still goes
 * green is worse than none.
 */
export function resolveValue(raw: string, mode: Tokens, seen = 0): string {
  if (seen > 12) throw new Error(`var()-Zyklus bei ${raw}`);
  // The mix space of a status tint is a token of its own.
  const value = raw
    .trim()
    .replace(/\bin var\((--[\w-]+)\)/, (_, name) => `in ${mode[name]}`);

  const varOnly = value.match(/^var\(\s*(--[\w-]+)\s*\)$/);
  if (varOnly) return px(varOnly[1]!, mode, seen + 1);
  const orElse = value.match(/^var\(\s*(--[\w-]+)\s*,(.*)\)$/);
  if (orElse)
    return resolveValue(mode[orElse[1]!] ?? orElse[2]!, mode, seen + 1);

  // oklch(L C H): the token layer writes perceptual values directly.
  const lch = value.match(/^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)$/);
  if (lch) {
    return oklchToHex({
      L: Number(lch[1]),
      C: Number(lch[2]),
      H: Number(lch[3]),
    });
  }

  // color-mix(in <space>, <A> N%, <B>), or the share on <B>. N may be a var()
  // holding a percentage (the tint formula reads --tint-mix, which the Nacht
  // block retunes); either part may be a mix of its own.
  const mix = value.match(/^color-mix\(\s*in (oklch|oklab|srgb)\s*,(.*)\)$/);
  if (mix) {
    const parts = topLevel(mix[2]!).map((part) => {
      const m = part.match(
        /^(.+?)\s+([\d.]+%|var\(--[\w-]+\)|calc\(var\(--[\w-]+\) \* [\d.]+\))$/,
      );
      return m && closes(m[1]!)
        ? { color: m[1]!, share: percent(m[2]!, mode) }
        : { color: part, share: undefined };
    });
    if (parts.length === 2) {
      const [a, b] = parts as [(typeof parts)[0], (typeof parts)[0]];
      const [first, share, second] =
        a.share === undefined && b.share !== undefined
          ? [b.color, b.share, a.color]
          : [a.color, a.share ?? 50, b.color];
      // The whole of one colour is that colour: a look that is switched off
      // may stand on a layer, which has no hex of its own.
      if (share >= 100) return resolveValue(first, mode, seen + 1);
      if (share <= 0) return resolveValue(second, mode, seen + 1);
      return MIX[mix[1]!]!(
        resolveValue(first, mode, seen + 1),
        share,
        resolveValue(second, mode, seen + 1),
      );
    }
  }

  if (/^#[0-9a-f]{3,8}$/i.test(value)) return value;
  if (/^rgb\(/.test(value)) return value; // only resolvable over a surface

  throw new Error(`Value cannot be resolved: ${raw}`);
}

/** Every bracket that opens in it closes in it. */
const closes = (text: string) =>
  text.split("(").length === text.split(")").length;

/** The arguments of a function, split at the commas outside any bracket. */
function topLevel(args: string): string[] {
  const out: string[] = [];
  for (const piece of args.split(",")) {
    if (out.length > 0 && !closes(out.at(-1)!))
      out[out.length - 1] += `,${piece}`;
    else out.push(piece);
  }
  return out.map((part) => part.trim());
}

const MIX: Record<string, (a: string, pct: number, b: string) => string> = {
  oklch: mixOklch,
  oklab: mixOklab,
  srgb: mixSrgb,
};

/** A mix percentage: a literal `14%` or a token that holds one. */
export function percent(raw: string, mode: Tokens): number {
  const share = raw.match(/^calc\((var\(--[\w-]+\)) \* ([\d.]+)\)$/);
  if (share) return percent(share[1]!, mode) * Number(share[2]);
  const v = raw.match(/^var\((--[\w-]+)\)$/);
  const literal = v ? mode[v[1]!] : raw;
  if (literal === undefined || !/^[\d.]+%$/.test(literal.trim())) {
    throw new Error(`Mix percentage not resolvable: ${raw}`);
  }
  return Number(literal.trim().slice(0, -1));
}

/** Resolve a token to its hex. */
export function px(name: string, mode: Tokens, seen = 0): string {
  const raw = mode[name];
  if (raw === undefined) throw new Error(`Token not declared: ${name}`);
  return resolveValue(raw, mode, seen);
}

/** The authored value of a token, with a deprecated name followed to its token. */
export function authored(name: string, mode: Tokens): string {
  let value = mode[name];
  for (let hops = 0; hops < 12 && value !== undefined; hops++) {
    const only = value.match(/^var\(\s*(--[\w-]+)\s*\)$/);
    if (!only) return value;
    value = mode[only[1]!];
  }
  if (value === undefined) throw new Error(`token not declared: ${name}`);
  return value;
}

/** The colour stops of the shell ground: the gradient itself is no colour. */
export const washStops = (mode: Tokens): string[] =>
  [...authored("--bg-wash", mode).matchAll(/#[0-9a-f]{6}/gi)].map((m) => m[0]);
