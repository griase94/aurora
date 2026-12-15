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

/** Source only: tests, stories, showcases and docs state widths on purpose. */
const SOURCE = /\.(svelte|ts)$/;
const NOT_SOURCE = /\.(test|stories|showcase|demo)\.(svelte|ts)$|\.test\.ts$/;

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

/** Comments are prose: a threshold named in one is not a threshold. */
function withoutComments(text: string): string {
  return text
    .replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/^[ \t]*\/\/.*$/gm, "");
}

export type Offender = { kind: "threshold" | "viewport"; text: string };

const VIEWPORT_VARIANT =
  /^(?:max-)?(?:sm|md|lg|xl|2xl)$|^(?:min|max)-\[[^\]\s]+\]$|^(?:min|max)-(?:3xs|2xs|xs|sm|md|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl)$/;

/** Splits a class token at the colons that are not inside brackets. */
function variantsOf(token: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of token) {
    if (ch === "[" || ch === "(") depth++;
    if (ch === "]" || ch === ")") depth--;
    if (ch === ":" && depth === 0) {
      parts.push(cur);
      cur = "";
    } else cur += ch;
  }
  parts.push(cur);
  return parts;
}

/** Every container threshold and viewport query in one file's text. */
export function offendersIn(source: string): Offender[] {
  const text = withoutComments(source);
  const out: Offender[] = [];

  // Tailwind container variants: `@[40rem]`, `@max-[28rem]/pg`, `@3xl`, `@min-md`.
  for (const m of text.matchAll(
    /(?<![\w@])@(?:(?:min|max)-)?(?:\[([^\]\s]+)\]|(3xs|2xs|xs|sm|md|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl))(?=[/:\s"'`)])/g,
  )) {
    const rem = m[1] !== undefined ? toRem(m[1]) : (NAMED_REM[m[2]!] ?? null);
    if (rem !== null && !onScale(rem))
      out.push({ kind: "threshold", text: m[0] });
  }

  // CSS container conditions: `@container (min-width: 40rem)`, `@container name (width >= 40rem)`.
  for (const m of text.matchAll(/@container\b([^{;]*)\{/g))
    for (const cond of m[1]!.matchAll(/\(([^()]*\bwidth\b[^()]*)\)/g))
      for (const len of cond[1]!.matchAll(/\d*\.?\d+(?:rem|em|px)/g)) {
        const rem = toRem(len[0]);
        if (rem !== null && !onScale(rem))
          out.push({ kind: "threshold", text: `@container (${cond[1]})` });
      }

  // Viewport variants in classes (`md:`, `max-md:`, `min-[40rem]:`, `class:md:x`).
  for (const m of text.matchAll(/[^\s"'`]+/g)) {
    const parts = variantsOf(m[0]);
    if (
      parts.length >= 2 &&
      /^!?-?[a-z[(@]/.test(parts.at(-1)!) &&
      parts.slice(0, -1).some((v) => VIEWPORT_VARIANT.test(v))
    )
      out.push({ kind: "viewport", text: m[0] });
  }

  // Viewport media queries in CSS and in script.
  for (const m of text.matchAll(/@media[^{;]*\bwidth\b[^{;]*/g))
    out.push({ kind: "viewport", text: m[0].trim() });
  for (const m of text.matchAll(
    /(?:matchMedia|MediaQuery)\s*\(\s*(["'`])((?:(?!\1).)*)\1/g,
  ))
    if (/\bwidth\b/.test(m[2]!)) out.push({ kind: "viewport", text: m[0] });

  return out;
}
