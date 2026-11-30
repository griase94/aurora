// The heavy half of the meta, loaded only by the pages that show it (the
// colour chapter, a component page's token swatches): the aurora.css line of
// every token, the contrast pairs and the token table. The maintainer half
// (callers and git history) lives in maintainer.ts, which the public build
// swaps for an empty stand-in. All of it is kit:gen's output (apps/docs/src/lib/kit/generated), so the
// Handbuch and Atlas can never disagree about a number. Keeping it out
// of meta.ts keeps it out of the first load.

// kit:gen's output is gitignored, so a fresh checkout type-checks without
// it: eager globs, not imports (meta.ts says why, app#663). The build runs
// kit:gen first; a missing file still fails loudly.
const GENERATED = import.meta.glob(
  ["../generated/kit-contrast.json", "../generated/kit-tokens.json"],
  { eager: true, import: "default" },
);
function generated(name: string): unknown {
  const rows = GENERATED[`../generated/${name}.json`];
  if (rows === undefined)
    throw new Error(`${name}.json is missing: run \`pnpm kit:gen\` first`);
  return rows;
}
const contrastRows = generated("kit-contrast");
const tokenRows = generated("kit-tokens");

export const CONTRAST = contrastRows as {
  name: string;
  role: string;
  mode: string;
  fg: string;
  bg: string;
  floor: number;
  measured: number;
}[];
export const TOKENS = tokenRows as {
  name: string;
  light: string;
  dark: string;
  line: number;
  darkLine?: number;
}[];

/** token → its aurora.css line per theme (night only where the dark block overrides it). */
export const LINES: Record<string, { day?: number; night?: number }> =
  Object.fromEntries(
    TOKENS.map((t) => [
      t.name,
      { day: t.line, ...(t.darkLine ? { night: t.darkLine } : {}) },
    ]),
  );
