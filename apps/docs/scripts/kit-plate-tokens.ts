/**
 * The plate kit's token blocks, regenerated from the app's theme.
 *
 * docs/design/kit/aurora-kit.css is the one stylesheet design plates link. Its
 * token blocks used to be a hand copy of the comps' palette and drifted from
 * packages/tokens/src/lib/aurora.css (a plate showed a pink the app no longer ships).
 * `pnpm kit:gen` now writes every token of the token list (as two plain mode
 * blocks, `renderModeBlocks`) between two markers
 * in each block; tokens only plates use (layout rulers, plate shorthands) stay
 * hand-written below the markers. tests/unit/kit-plate-tokens.test.ts fails
 * when the file differs from what this function produces.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderModeBlocks } from "../../../packages/tokens/src/lib/generate.js";
import { TOKENS } from "../../../packages/tokens/src/lib/tokens/index.js";

const BEGIN = (mode: string) =>
  `/* kit:gen tokens ${mode} begin: generated from packages/tokens/src/lib/aurora.css by pnpm kit:gen. Edit the theme, not these lines. */`;
const END = (mode: string) => `/* kit:gen tokens ${mode} end */`;

// Indented: both blocks sit inside `@layer aurora.tokens` (app#654).
const LIGHT_SEL = /^\s*\[data-theme="aurora"\]\s*\{/m;
const DARK_SEL = /^\s*\[data-theme="aurora"\]\.dark\s*\{/m;

interface Decl {
  name: string;
  value: string;
}

/** Index range of the body of the first block whose selector matches. */
function blockRange(css: string, sel: RegExp): [number, number] | null {
  const m = sel.exec(css);
  if (!m) return null;
  const open = css.indexOf("{", m.index);
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    else if (css[i] === "}") {
      depth -= 1;
      if (depth === 0) return [open + 1, i];
    }
  }
  return null;
}

/** Custom-property declarations of a block body, comments ignored. */
function decls(body: string): Decl[] {
  const out: Decl[] = [];
  const seen = new Set<string>();
  const noComments = body.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of noComments.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]*);/gi)) {
    const name = m[1]!;
    if (seen.has(name)) continue;
    seen.add(name);
    // A value prettier wrapped over lines reads as one line, without the
    // space it leaves inside a bracket ("rgb(\n  36 …" is "rgb(36 …").
    const value = m[2]!
      .replace(/\s+/g, " ")
      .replace(/\( /g, "(")
      .replace(/ \)/g, ")")
      .trim();
    out.push({ name, value });
  }
  return out;
}

function render(mode: string, list: Decl[]): string {
  return [
    `  ${BEGIN(mode)}`,
    ...list.map((d) => `  ${d.name}: ${d.value};`),
    `  ${END(mode)}`,
  ].join("\n");
}

/**
 * The plate stylesheet with both token regions rewritten from `aurora`.
 *
 * First run (no markers yet): the block keeps its `color-scheme` line, gets
 * the generated region, and keeps every declaration the app does not declare
 * as a hand-written "plate-only" list. Later runs replace only the region.
 */
export function regeneratePlate(aurora: string, plate: string): string {
  let out = plate;
  for (const [mode, sel] of [
    ["light", LIGHT_SEL],
    ["dark", DARK_SEL],
  ] as const) {
    const appRange = blockRange(aurora, sel);
    if (!appRange) throw new Error(`aurora.css has no ${mode} block`);
    const app = decls(aurora.slice(appRange[0], appRange[1]));
    const region = render(mode, app);

    const begin = out.indexOf(BEGIN(mode));
    if (begin >= 0) {
      const endTag = END(mode);
      const end = out.indexOf(endTag, begin);
      if (end < 0) throw new Error(`plate ${mode} region has no end marker`);
      const lineStart = out.lastIndexOf("\n", begin) + 1;
      out = out.slice(0, lineStart) + region + out.slice(end + endTag.length);
      continue;
    }

    const range = blockRange(out, sel);
    if (!range) throw new Error(`aurora-kit.css has no ${mode} block`);
    // A name the app declares in EITHER block is the app's: in the dark block
    // an alias the app does not override inherits its light declaration.
    const appNames = new Set(
      [LIGHT_SEL, DARK_SEL].flatMap((s) => {
        const r = blockRange(aurora, s);
        return r ? decls(aurora.slice(r[0], r[1])).map((d) => d.name) : [];
      }),
    );
    const own = decls(out.slice(range[0], range[1])).filter(
      (d) => !appNames.has(d.name),
    );
    const body = [
      "",
      `  color-scheme: ${mode};`,
      region,
      "",
      "  /* Plate-only tokens: rulers, plate shorthands and comp-era aliases the",
      "     app does not declare. Hand-written; prefer the app name above. */",
      ...own.map((d) => `  ${d.name}: ${d.value};`),
      "",
    ].join("\n");
    out = out.slice(0, range[0]) + body + out.slice(range[1]);
  }
  return out;
}

/** The design plates' stylesheet: the app's file (it stays in the app), relative to the app's root. */
export const PLATE = "docs/design/kit/aurora-kit.css";
export const THEME = "packages/tokens/src/lib/aurora.css";

/**
 * What the app's plate file should read: the kit's token list written into
 * the plate of the app at `app` (the monorepo's root).
 */
export function expectedPlate(app: string): string {
  // A static plate cannot rely on `light-dark()` following a class it sets
  // by hand, so it takes the token list as two plain mode blocks.
  return regeneratePlate(
    renderModeBlocks(TOKENS),
    readFileSync(join(app, PLATE), "utf8"),
  );
}
