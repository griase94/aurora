// @vitest-environment node
/**
 * Every reader-facing string a specimen entry carries (its summary, notes,
 * part notes, rule reasons, demo captions: each `en:` / `de:` value in a
 * `*.showcase.svelte`) stays free of internal plan codes. "until the next major version
 * removes it" on TogglePill, a board slug, a spec section and
 * "Handbuch's" in English copy. strings.ts has its own guard
 * (atlas-copy.test.ts); this one covers the entries.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { KIT_SRC } from "./helpers/source-dirs";
import { ifApp, hasApp } from "./helpers/scan-roots";

const REPO = resolve(__dirname, "../..");
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory()
      ? walk(p)
      : p.endsWith(".showcase.svelte")
        ? [p]
        : [];
  });
}
// The app's components and Aurora's, in its package.
const FILES = [
  ...ifApp(() => walk(join(REPO, "src/lib/components"))),
  ...walk(join(REPO, KIT_SRC, "lib/components")),
];
const STR = String.raw`"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|\x60([^\x60]*)\x60`;
const VALUE = new RegExp(String.raw`\b(en|de):\s*(?:${STR})`, "g");

function values(): { at: string; lang: string; text: string }[] {
  return FILES.flatMap((f) => {
    const src = readFileSync(f, "utf8");
    return [...src.matchAll(VALUE)].map((m) => ({
      at: relative(REPO, f),
      lang: m[1]!,
      text: m[2] ?? m[3] ?? m[4] ?? "",
    }));
  });
}

describe("specimen entry copy", () => {
  it("reads the entries", () => {
    // The kit's own specimens, plus an application's where the tree has one.
    expect(FILES.length).toBeGreaterThan(hasApp() ? 80 : 50);
    expect(values().length).toBeGreaterThan(hasApp() ? 500 : 300);
  });

  it("names no batch, lane, spec section or decision id", () => {
    const bad = values()
      .filter(({ text }) =>
        /\bB[1-6]\b|\bW2-?[A-F]\b|\bW-TF\b|\bTF-\d|\bWS-\d+\b|\(studio\b|\bstudio W|\bFINDINGS\b|§\s?\d+(?:\.\d+)*(?!\s*(?:AO|EStG|BGB|UStG|KStG))\b|#\d{3}\b/.test(
          text,
        ),
      )
      .map(({ at, text }) => `${at}: ${text.slice(0, 90)}`);
    expect(bad).toEqual([]);
  });

  it("says Handbook in English", () => {
    const bad = values()
      .filter(({ lang, text }) => lang === "en" && /Handbuch/.test(text))
      .map(({ at, text }) => `${at}: ${text.slice(0, 90)}`);
    expect(bad).toEqual([]);
  });
});
