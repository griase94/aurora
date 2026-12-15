/**
 * What the list family's threshold guard reads: the family's source files and
 * the offenders in one file's text. Pure, so the guard's own cases can feed it
 * strings.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { LIST_SCALE_REM } from "../../lib/components/ui/list-query/layout.js";

/** `packages/svelte/src/lib/components/ui`. */
export const UI_DIR = join(import.meta.dirname, "../../lib/components/ui");

/** The component folders of the family; each has `allow/<folder>.json`. */
export const FAMILY_FOLDERS = [
  "list-query",
  "list-toolbar",
  "filter-chips",
  "entity-row",
  "pagination",
  "selection-bar",
  "sticky-action-bar",
  "tabs",
  "toggle-pill",
  "multiselect-chip",
] as const;

/** Family files that sit beside the folders, and the folder whose allowlist holds them. */
export const LOOSE_FILES: Readonly<Record<string, string>> = {
  "FilterChips.svelte": "filter-chips",
  "chip-row-class.ts": "filter-chips",
  "pill-class.ts": "toggle-pill",
};

/** Source only: tests, stories, showcases, demos and docs state widths on purpose (the package's `files` leaves them out too). */
const SOURCE = /\.(svelte|ts)$/;
const NOT_SOURCE =
  /\.(test|stories|showcase|demo|spec)\.(svelte|ts)$|\.test\.(fixtures|helpers)\.|-demo\.|(^|\/)demo-/;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/** The family's source files, as paths relative to the ui folder, with the folder that owns each. */
export function familyFiles(): { file: string; folder: string }[] {
  const out: { file: string; folder: string }[] = [];
  for (const folder of FAMILY_FOLDERS)
    for (const p of walk(join(UI_DIR, folder)))
      if (SOURCE.test(p) && !NOT_SOURCE.test(p))
        out.push({ file: relative(UI_DIR, p), folder });
  for (const [file, folder] of Object.entries(LOOSE_FILES))
    out.push({ file, folder });
  return out.sort((a, b) => a.file.localeCompare(b.file));
}

export function readFamilyFile(file: string): string {
  return readFileSync(join(UI_DIR, file), "utf8");
}

/** Tailwind's named container sizes, in rem. */
const NAMED_REM: Readonly<Record<string, number>> = {
  "3xs": 16,
  "2xs": 18,
  xs: 20,
  sm: 24,
  md: 28,
  lg: 32,
  xl: 36,
  "2xl": 42,
  "3xl": 48,
  "4xl": 56,
  "5xl": 64,
  "6xl": 72,
  "7xl": 80,
};

/** A length as rem, or null when it is not a plain number of rem, em or px. */
function toRem(value: string): number | null {
  const m = /^(\d*\.?\d+)(rem|em|px)$/.exec(value.trim());
  if (!m) return null;
  const n = Number(m[1]);
  return m[2] === "px" ? n / 16 : n;
}

export const onScale = (rem: number): boolean => LIST_SCALE_REM.includes(rem);

/** Blanks comments (keeping line breaks): a threshold named in prose is not one. */
function withoutComments(text: string): string {
  const blank = (m: string) => m.replace(/[^\n]/g, " ");
  return text
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/\/\*[\s\S]*?\*\//g, blank)
    .split("\n")
    .map((line) => {
      // A `//` that starts a comment: after whitespace or punctuation, outside quotes.
      for (let i = 0; i < line.length - 1; i++) {
        if (line[i] !== "/" || line[i + 1] !== "/") continue;
        if (i > 0 && !/[\s;,){}]/.test(line[i - 1]!)) continue;
        const before = line.slice(0, i).replace(/\\./g, "");
        const quotes = (q: string) => before.split(q).length - 1;
        if ([`"`, `'`, "`"].some((q) => quotes(q) % 2 === 1)) continue;
        return line.slice(0, i);
      }
      return line;
    })
    .join("\n");
}

/**
 * What an offender is: a viewport variant or width query in CSS or a class, a
 * container threshold off the scale (or one the scale cannot read), or a
 * viewport read in script.
 */
export type OffenderKind = "viewport" | "threshold" | "script";
export const KINDS: readonly OffenderKind[] = [
  "viewport",
  "threshold",
  "script",
];
export type Offender = { kind: OffenderKind; text: string };

const VIEWPORT_VARIANT =
  /^(?:max-)?(?:sm|md|lg|xl|2xl)$|^(?:min|max)-\[[^\]\s]+\]$|^(?:min|max)-(?:3xs|2xs|xs|sm|md|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl)$/;

/** Splits a class token at the colons that are not inside brackets or `${}`. */
function variantsOf(token: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of token) {
    if (ch === "[" || ch === "(" || ch === "{") depth++;
    if (ch === "]" || ch === ")" || ch === "}") depth--;
    if (ch === ":" && depth === 0) {
      parts.push(cur);
      cur = "";
    } else cur += ch;
  }
  parts.push(cur);
  return parts;
}

/** Attributes whose strings are not class lists. */
const NOT_CLASS_ATTR =
  /(?:^|\s)(?:data-[\w-]+|aria-[\w-]+|id|name|value|type|role|href|for|title|placeholder|style)\s*=\s*\{?\s*$/;

/** Whether the width features of one media or container condition sit on the scale. */
function conditionIsOffScale(cond: string): boolean {
  const rest = cond
    .replace(/\b(?:min-|max-)?(?:width|inline-size)\b/g, " ")
    .replace(/[<>=:]+/g, " ")
    .split(/\s+/)
    .filter((t) => t && t !== "and");
  return rest.some((t) => {
    const rem = toRem(t);
    return rem === null || !onScale(rem);
  });
}

const WIDTH_FEATURE = /\b(?:min-|max-)?(?:width|inline-size)\b/;
const PAREN = String.raw`\(((?:[^()]|\([^()]*\))*)\)`;

/** Every container threshold and viewport query in one file's text. */
export function offendersIn(source: string): Offender[] {
  const text = withoutComments(source);
  const out: Offender[] = [];

  // Tailwind container variants: `@[40rem]`, `@max-[28rem]/pg`, `@3xl`, `@min-md`.
  // A bracket value that is not a plain rem, em or px length (`30ch`,
  // `var(--w)`, `calc(..)`) is off the scale: the guard cannot read it.
  for (const m of text.matchAll(
    /(?<![\w@])@(?:(?:min|max)-)?(?:\[([^\]\s]+)\]|(3xs|2xs|xs|sm|md|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl))(?=[/:\s"'`)])/g,
  )) {
    const rem = m[1] !== undefined ? toRem(m[1]) : (NAMED_REM[m[2]!] ?? null);
    if (rem === null || !onScale(rem))
      out.push({ kind: "threshold", text: m[0] });
  }

  // CSS container conditions: `@container (min-width: 40rem)`, `@container name (width >= 40rem)`.
  for (const m of text.matchAll(/@container\b([^{;]*)\{/g))
    for (const cond of m[1]!.matchAll(new RegExp(PAREN, "g")))
      if (WIDTH_FEATURE.test(cond[1]!) && conditionIsOffScale(cond[1]!))
        out.push({ kind: "threshold", text: `@container (${cond[1]})` });

  // Viewport variants in classes (`md:`, `max-md:`, `min-[40rem]:`, `class:md:x`, `md:${x}`).
  for (const m of text.matchAll(/[^\s"'`]+/g)) {
    const parts = variantsOf(m[0]);
    if (
      parts.length < 2 ||
      !/^!?-?[a-z[(@$]/.test(parts.at(-1)!) ||
      !parts.slice(0, -1).some((v) => VIEWPORT_VARIANT.test(v))
    )
      continue;
    // `data-x="lg:y"` is a value, not a class list.
    const lead = text.slice(Math.max(0, m.index! - 80), m.index!);
    const quote = Math.max(
      lead.lastIndexOf('"'),
      lead.lastIndexOf("'"),
      lead.lastIndexOf("`"),
    );
    if (
      quote >= 0 &&
      lead.slice(quote + 1).trim() === "" &&
      NOT_CLASS_ATTR.test(lead.slice(0, quote))
    )
      continue;
    out.push({ kind: "viewport", text: m[0] });
  }

  // Viewport media queries in CSS.
  for (const m of text.matchAll(/@media[^{;]*/g))
    if (WIDTH_FEATURE.test(m[0]))
      out.push({ kind: "viewport", text: m[0].trim() });

  // Viewport reads in script: a width query, a query the guard cannot read, the window's width.
  for (const m of text.matchAll(
    /(?<!function\s)\b(?:matchMedia|MediaQuery)\s*\(\s*(?:(["'`])((?:(?!\1).)*)\1|(?![)"'`]))/g,
  ))
    if (m[1] === undefined || WIDTH_FEATURE.test(m[2]!))
      out.push({ kind: "script", text: m[0] });
  for (const m of text.matchAll(
    /<svelte:window[^>]*\bbind:(?:inner|outer)Width\b/g,
  ))
    out.push({ kind: "script", text: m[0] });
  for (const m of text.matchAll(
    /import\s*\{[^}]*\b(?:innerWidth|outerWidth)\b[^}]*\}\s*from\s*["']svelte\/reactivity\/window["']/g,
  ))
    out.push({ kind: "script", text: m[0] });

  return out;
}

/** Offenders per kind; kinds with none are left out. */
export function countsIn(
  source: string,
): Partial<Record<OffenderKind, number>> {
  const counts: Partial<Record<OffenderKind, number>> = {};
  for (const o of offendersIn(source))
    counts[o.kind] = (counts[o.kind] ?? 0) + 1;
  return counts;
}
