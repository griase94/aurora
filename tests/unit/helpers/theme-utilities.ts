/**
 * Which base tokens a Tailwind utility reaches, read from the CSS rather than
 * typed into a list.
 *
 * The Kit-Handbuch's token tables name the base tokens a component paints with
 * (`--ink-900`, `--card`). Most components never write those names: they write
 * `text-ink-900` and `bg-card`, and Tailwind turns the utility into
 * `var(--color-ink-900)`, which `@theme inline` in the tokens' Tailwind theme
 * (`packages/tokens/src/lib/tailwind.css`) points at
 * `var(--ink-900)`. A guard that only looks for the literal `--ink-900` calls
 * every such token stale — which is what `kit-parameters-staleness` did on the
 * L2/L3 heads, for dozens of correct entries.
 *
 * The mapping is PARSED, never listed: a hand-kept list would be the same kind
 * of claim the guard exists to check. Two sources, read in this order:
 *
 *  1. every `@theme inline { … }` block (`repoThemeCss`) — `--<ns>-<name>:
 *     <value>` makes the utility `<prefix>-<name>` reach every `var(--x)` in the
 *     value — and every hand-written `@utility <name> { … }` block there,
 *     which makes the class `<name>` reach every `var(--x)` in its body;
 *  2. `packages/tokens/src/lib/aurora.css`, but ONLY to follow a theme variable that
 *     the theme bridge leaves as a self-reference (`--color-severity-critical:
 *     var(--color-severity-critical)`, defined in aurora.css as
 *     `var(--sev-critical)`). Followed until it reaches a base token; a cycle
 *     stops it too.
 *
 * What it does not do: resolve arbitrary values (`bg-[var(--x)]` already names
 * `--x` literally), or guess at namespaces Tailwind does not have.
 */
import { DEPRECATED_ALIASES } from "@aurora/tokens/tokens";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Namespaces Tailwind turns into utilities, and the prefixes that use them. */
const NAMESPACE_PREFIXES: Record<string, string[]> = {
  color: [
    "bg",
    "text",
    "border",
    "border-x",
    "border-y",
    "border-t",
    "border-r",
    "border-b",
    "border-l",
    "border-s",
    "border-e",
    "ring",
    "ring-offset",
    "inset-ring",
    "outline",
    "fill",
    "stroke",
    "from",
    "via",
    "to",
    "divide",
    "placeholder",
    "caret",
    "accent",
    "decoration",
    "shadow",
    "inset-shadow",
  ],
  radius: [
    "rounded",
    "rounded-t",
    "rounded-r",
    "rounded-b",
    "rounded-l",
    "rounded-s",
    "rounded-e",
    "rounded-tl",
    "rounded-tr",
    "rounded-br",
    "rounded-bl",
    "rounded-ss",
    "rounded-se",
    "rounded-ee",
    "rounded-es",
  ],
  shadow: ["shadow"],
  font: ["font"],
};

function stripCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, " ");
}

/** The bodies of every `@theme inline { … }` block, brace-balanced. */
export function themeInlineBodies(css: string): string[] {
  const code = stripCssComments(css);
  const out: string[] = [];
  for (const m of code.matchAll(/@theme\s+inline\s*\{/g)) {
    let depth = 0;
    const start = m.index! + m[0].length - 1;
    for (let i = start; i < code.length; i += 1) {
      if (code[i] === "{") depth += 1;
      else if (code[i] === "}") {
        depth -= 1;
        if (depth === 0) {
          out.push(code.slice(start + 1, i));
          break;
        }
      }
    }
  }
  return out;
}

/** `--name: value;` pairs of one block of CSS. */
function declarations(body: string): Array<[string, string]> {
  return [...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [
    m[1]!,
    m[2]!.trim(),
  ]);
}

const varsIn = (value: string) =>
  [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]!);

export type UtilityRoute = {
  /** The theme variable Tailwind reads, e.g. `--color-ink-900`. */
  themeVar: string;
  /** Its namespace, e.g. `color`. */
  namespace: string;
  /** The utility's name part, e.g. `ink-900`. */
  name: string;
};

/**
 * base token → every route a utility takes to it.
 *
 * `appCss` holds the `@theme inline` and `@utility` blocks (`repoThemeCss`),
 * `themeCss` the theme file whose declarations the
 * self-references resolve through.
 */
export function tokenRoutes(
  appCss: string,
  themeCss: string,
): Map<string, UtilityRoute[]> {
  const aliases = new Map<string, string[]>();
  const declared = new Set<string>();
  for (const [name, value] of declarations(stripCssComments(themeCss))) {
    declared.add(name);
    const refs = varsIn(value);
    if (refs.length > 0) {
      aliases.set(name, [...(aliases.get(name) ?? []), ...refs]);
    }
  }

  const routes = new Map<string, UtilityRoute[]>();
  const add = (token: string, route: UtilityRoute) => {
    const list = routes.get(token) ?? [];
    if (!list.some((r) => r.themeVar === route.themeVar)) list.push(route);
    routes.set(token, list);
  };

  for (const body of themeInlineBodies(appCss)) {
    for (const [themeVar, value] of declarations(body)) {
      const ns = Object.keys(NAMESPACE_PREFIXES).find((n) =>
        themeVar.startsWith(`--${n}-`),
      );
      if (!ns) continue;
      const route: UtilityRoute = {
        themeVar,
        namespace: ns,
        name: themeVar.slice(`--${ns}-`.length),
      };
      // Walk the alias chain, but only through THEME variables: a var in a
      // Tailwind namespace (`--color-severity-critical`) is the self-reference
      // case and is followed into aurora.css. A base token (`--sphere-ideeller`)
      // is where the route ends, even when aurora.css defines it as another
      // var — `bg-sphere-ideeller` reaches `--sphere-ideeller`, and saying it
      // also "reaches" the dataviz series behind it would let a page list a
      // token the component never names.
      const isThemeVar = (v: string) =>
        Object.keys(NAMESPACE_PREFIXES).some((n) => v.startsWith(`--${n}-`));
      const seen = new Set<string>();
      const queue = varsIn(value);
      while (queue.length > 0) {
        const v = queue.shift()!;
        if (seen.has(v)) continue;
        seen.add(v);
        // A self-reference whose value lives in a theme or core file
        // (`--radius-stage: var(--radius-stage)`, declared in
        // styles/foundations.css) reaches that token by its own name.
        if (v !== themeVar || declared.has(v)) add(v, route);
        if (isThemeVar(v)) {
          for (const next of aliases.get(v) ?? []) queue.push(next);
        }
      }
    }
  }
  // `@utility bg-wash { background: var(--bg-wash); }` — a hand-written
  // utility is a route too: `bg-wash` reaches `--bg-wash` without the name
  // ever appearing in the component. The whole class name is the key.
  for (const [name, body] of utilityBlocks(appCss)) {
    for (const v of varsIn(body)) {
      add(v, { themeVar: `@utility ${name}`, namespace: "utility", name });
    }
  }
  return routes;
}

/** `[name, body]` of every `@utility <name> { … }` block, brace-balanced. */
export function utilityBlocks(css: string): Array<[string, string]> {
  const code = stripCssComments(css);
  const out: Array<[string, string]> = [];
  for (const m of code.matchAll(/@utility\s+([\w-]+)\s*\{/g)) {
    let depth = 0;
    const start = m.index! + m[0].length - 1;
    for (let i = start; i < code.length; i += 1) {
      if (code[i] === "{") depth += 1;
      else if (code[i] === "}") {
        depth -= 1;
        if (depth === 0) {
          out.push([m[1]!, code.slice(start + 1, i)]);
          break;
        }
      }
    }
  }
  return out;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Does `source` reach `token` through a utility (or through the theme variable
 * written out, e.g. `var(--color-ink-900)` inside a `color-mix`)?
 *
 * A utility counts with any variant prefix (`hover:`, `md:`, `dark:`,
 * `group-hover:`), an optional `!` and an opacity modifier (`/40`). It must end
 * where the class ends: `text-ink-900` does not reach `--ink-90`.
 */
export function reachedByUtility(
  source: string,
  token: string,
  routes: Map<string, UtilityRoute[]>,
): boolean {
  for (const route of routes.get(token) ?? []) {
    if (route.namespace === "utility") {
      const re = new RegExp(
        `(?:^|[\\s"'\`{(:!])${escape(route.name)}(?=$|[\\s"'\`})])`,
        "m",
      );
      if (re.test(source)) return true;
      continue;
    }
    if (source.includes(route.themeVar)) return true;
    for (const prefix of NAMESPACE_PREFIXES[route.namespace] ?? []) {
      const re = new RegExp(
        `(?:^|[\\s"'\`{(:!])${escape(prefix)}-${escape(route.name)}(?:/[\\w.\\[\\]%-]+)?(?=$|[\\s"'\`})])`,
        "m",
      );
      if (re.test(source)) return true;
    }
  }
  return false;
}

/**
 * Where this repo writes its `@theme inline` blocks and `@utility` rules:
 * the tokens' Tailwind theme, the kit's utilities and, where the tree has an
 * application, its own stylesheet, read as one.
 */
export function repoThemeCss(repo: string): string {
  // The kit's two files are read unconditionally (a renamed one fails loudly);
  // only the application's stylesheet may be absent.
  const app = ["src", "app.css"];
  return [
    ["packages", "tokens", "src", "lib", "tailwind.css"],
    ["packages", "svelte", "src", "lib", "styles", "utilities.css"],
    ...(existsSync(join(repo, ...app)) ? [app] : []),
  ]
    .map((p) => readFileSync(join(repo, ...p), "utf8"))
    .join("\n");
}

/**
 * A deprecated name is the same token as its `--au-*` name: a utility that
 * reaches one reaches the other. `bg-secondary` maps to `--au-surface-sunken`
 * and so still reaches `--secondary`, the name a page may list.
 */
export function shareAliasRoutes(
  routes: Map<string, UtilityRoute[]>,
  aliases: Readonly<Record<string, string>>,
): Map<string, UtilityRoute[]> {
  const groups = new Map<string, string[]>();
  for (const [alias, token] of Object.entries(aliases)) {
    groups.set(`--${token}`, [
      ...(groups.get(`--${token}`) ?? [`--${token}`]),
      `--${alias}`,
    ]);
  }
  for (const names of groups.values()) {
    const shared: UtilityRoute[] = [];
    for (const name of names)
      for (const route of routes.get(name) ?? [])
        if (!shared.some((r) => r.themeVar === route.themeVar))
          shared.push(route);
    if (shared.length > 0) for (const name of names) routes.set(name, shared);
  }
  return routes;
}

/** The routes of this repo, read from its CSS files. */
export function repoTokenRoutes(repo: string): Map<string, UtilityRoute[]> {
  return shareAliasRoutes(repoRoutes(repo), DEPRECATED_ALIASES);
}

function repoRoutes(repo: string): Map<string, UtilityRoute[]> {
  return tokenRoutes(
    repoThemeCss(repo),
    readFileSync(
      join(repo, "packages", "tokens", "src", "lib", "aurora.css"),
      "utf8",
    ) +
      "\n" +
      readFileSync(
        join(
          repo,
          "packages",
          "svelte",
          "src",
          "lib",
          "styles",
          "foundations.css",
        ),
        "utf8",
      ),
  );
}

/**
 * Token tables: an exported object whose values are `var(--x)` strings, like
 * `TOKEN` and `SPHERE_VAR` in `charts/_shared/tokens.ts`. The charts paint
 * with SVG attributes, where a utility class cannot reach, so they read the
 * token through the table instead — and their pages list the base token.
 *
 * Deliberately narrower than "the table file mentions it": `--x` counts only
 * when the importing source uses THAT key (`TOKEN.einnahme`) or indexes the
 * table dynamically (`SPHERE_VAR[sphere]`, which can reach every entry).
 * Reading the whole table as reached would let a chart list every token the
 * table holds.
 */
export function tokenTables(
  moduleText: string,
): Map<string, Map<string, string[]>> {
  const tables = new Map<string, Map<string, string[]>>();
  const code = moduleText
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/.*$/gm, " ");
  for (const m of code.matchAll(/export\s+const\s+(\w+)[^=]*=\s*\{/g)) {
    let depth = 0;
    const start = m.index! + m[0].length - 1;
    let body = "";
    for (let i = start; i < code.length; i += 1) {
      if (code[i] === "{") depth += 1;
      else if (code[i] === "}") {
        depth -= 1;
        if (depth === 0) {
          body = code.slice(start + 1, i);
          break;
        }
      }
    }
    const entries = new Map<string, string[]>();
    for (const e of body.matchAll(/(\w+)\s*:\s*(["'`])([^"'`]*)\2/g)) {
      const vars = varsIn(e[3]!);
      if (vars.length > 0) entries.set(e[1]!, vars);
    }
    if (entries.size > 0) tables.set(m[1]!, entries);
  }
  return tables;
}

/** Does `source` read `token` out of one of `tables`? */
export function reachedByTable(
  source: string,
  token: string,
  tables: Map<string, Map<string, string[]>>,
): boolean {
  for (const [table, entries] of tables) {
    const dynamic = new RegExp(`\\b${table}\\s*\\[`).test(source);
    for (const [key, vars] of entries) {
      if (!vars.includes(token)) continue;
      if (dynamic) return true;
      if (new RegExp(`\\b${table}\\.${key}\\b`).test(source)) return true;
    }
  }
  return false;
}

// Fence sentinel for tests/unit/kit-app-css-leak.test.ts (the by-name
// "../tests/unit/helpers/theme-utilities.ts" fence in src/app.css — the file
// whose fixtures leaked first). This file is its only writer and the app's CSS
// must never contain it: rotate-[31deg]
