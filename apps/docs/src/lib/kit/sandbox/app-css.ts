// The kit's CSS, as Atlas needs it.
//
// Atlas (apps/docs/src/lib/kit/showcase) is a Vite root outside SvelteKit
// that renders the real kit components with the real tokens. It styles itself
// the way any app of the kit does (examples/sveltekit/src/app.css): the
// package's CSS entry, the self-hosted fonts, Tailwind. No application's
// stylesheet is read: an app's own utilities are not the kit's, and the kit's
// repository has no app.
//
// The derived file lives in node_modules/.cache, so every path in it is
// absolute or a package specifier, and the scan is explicit (`source(none)`
// plus the sandbox's own globs).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export interface KitCssOptions {
  /** The repository the kit lives in (its packages/svelte holds the CSS entry). */
  repo: string;
  /** The explicit scan: absolute globs. */
  sources: string[];
  /** Names the sandbox in the comment above its sources. */
  label: string;
}

/** The kit's published CSS entry, as an app imports it. */
export const KIT_CSS_ENTRY = "@aurora/svelte/css";

/**
 * The fonts stylesheet the package exports (`@aurora/svelte/fonts.css`), as
 * an absolute path: Atlas's single-file build swaps exactly this line for a
 * latin-only subset.
 */
export function kitFontsCss(repo: string): string {
  const pkg = JSON.parse(
    readFileSync(join(repo, "packages/svelte/package.json"), "utf8"),
  ) as { exports: Record<string, unknown> };
  const target = pkg.exports["./fonts.css"];
  if (typeof target !== "string")
    throw new Error(
      "packages/svelte/package.json exports no ./fonts.css: the sandbox needs the kit's fonts",
    );
  return join(repo, "packages/svelte", target);
}

/** The sandbox stylesheet's text. Pure: the unit test drives it. */
export function kitCssText(o: KitCssOptions): string {
  return [
    `/* ${o.label}: the kit's stylesheet as an app imports it (apps/docs/src/lib/kit/sandbox/app-css.ts) */`,
    `@import "${KIT_CSS_ENTRY}";`,
    `@import "${kitFontsCss(o.repo)}";`,
    '@import "tailwindcss" source(none);',
    `/* ${o.label}: explicit sources */`,
    ...o.sources.map((s) => `@source "${s}";`),
    "",
  ].join("\n");
}

/**
 * Writes the sandbox stylesheet to `out` (only when its text changed, so
 * Vite's watcher does not reload for nothing) and returns `out`.
 */
export function writeKitCss(out: string, o: KitCssOptions): string {
  const css = kitCssText(o);
  mkdirSync(dirname(out), { recursive: true });
  if (!existsSync(out) || readFileSync(out, "utf8") !== css)
    writeFileSync(out, css);
  return out;
}

/** Where a sandbox's `$app/<name>` stand-in lives (rune-backed ones are `.svelte.ts`). */
export function appMock(repo: string, name: string): string {
  const ext = name === "state" || name === "stores" ? ".svelte.ts" : ".ts";
  return join(repo, "apps/docs/src/lib/kit/sandbox/mocks", `app-${name}${ext}`);
}

/** Every `$app/*` module a kit component may import; `$env/*` is deliberately absent. */
export const APP_MOCKS = [
  "environment",
  "state",
  "navigation",
  "forms",
  "stores",
  "paths",
] as const;

/**
 * The `$atlas/*` namespace a specimen (`*.showcase.svelte`) imports the Atlas
 * authoring contract and demo helpers through, instead of a 7-level `../`
 * path into the docs app: `$atlas/contract` and `$atlas/demo/<File>.svelte`.
 * One table, used by every config that compiles specimens (the Atlas, the
 * unit lane and the docs app's Vite config), so the prefix is rewritten in one
 * place.
 */
export function atlasAliases(
  repo: string,
): { find: RegExp; replacement: string }[] {
  const showcase = join(repo, "apps/docs/src/lib/kit/showcase");
  return [
    { find: /^\$atlas\/contract$/, replacement: join(showcase, "contract.ts") },
    { find: /^\$atlas\/demo(?=\/)/, replacement: join(showcase, "demo") },
  ];
}
