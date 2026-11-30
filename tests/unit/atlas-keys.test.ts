// @vitest-environment node
/**
 * Every keyboard table speaks one key vocabulary (↑ ↓ ← →, Enter, Space, Esc,
 * Tab …), and a chip holds keys only: review found "Tab (leaving the field)",
 * "Escape" beside "Esc" and "ArrowUp" beside "↑".
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { KIT_SRC } from "./helpers/source-dirs";
import {
  chipWords,
  KEY_WORDS,
  keyChip,
} from "../../apps/docs/src/lib/kit/showcase/stage/keys";
import { ifApp } from "./helpers/scan-roots";

const REPO = resolve(__dirname, "../..");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory()
      ? files(p)
      : /\.(svelte|ts)$/.test(n)
        ? [p]
        : [];
  });
}

const written = [
  ...new Set(
    // The application's src/lib (where there is one) and Aurora's package.
    [...ifApp(() => [join(REPO, "src/lib")]), join(REPO, KIT_SRC, "lib")]
      .flatMap(files)
      .flatMap((f) =>
        [
          // Any quote: a tab-indented file writes keys: '…'.
          ...readFileSync(f, "utf8")
            // A doc comment that says "keys: `null` when …" (the list-query
            // codec) is prose, not a keymap row.
            .split("\n")
            .filter((l) => !/^\s*(\*|\/\/)/.test(l))
            .join("\n")
            .matchAll(/["']?keys["']?\s*:\s*(["'`])((?:(?!\1).)+)\1/g),
        ]
          .map((m) => m[2]!)
          // A testing-library key descriptor in a play (`[MouseLeft]`), not a
          // keymap row.
          .filter((k) => !/^\[.*\]$/.test(k)),
      ),
  ),
];

describe("key chips", () => {
  it("finds the keymaps", () => {
    expect(written.length).toBeGreaterThan(15);
  });

  it("name only keys from the one vocabulary", () => {
    const allowed = new Set<string>(KEY_WORDS);
    const off = written.flatMap((raw) =>
      chipWords(keyChip(raw))
        .filter((w) => !allowed.has(w))
        .map((w) => `${raw} → ${w}`),
    );
    expect(off).toEqual([]);
  });

  it("moves a condition out of the chip", () => {
    expect(keyChip("Tab (leaving the field)")).toEqual({
      keys: "Tab",
      when: "leaving the field",
    });
    expect(keyChip("Enter / Space on the trigger")).toEqual({
      keys: "Enter / Space",
      when: "on the trigger",
    });
    expect(keyChip("Arrow Right / Down")).toEqual({ keys: "→ / ↓" });
    expect(keyChip("ArrowUp / ArrowDown")).toEqual({ keys: "↑ / ↓" });
    expect(keyChip("Escape")).toEqual({ keys: "Esc" });
    expect(keyChip("↑ / ↓ · Home / End")).toEqual({
      keys: "↑ / ↓ · Home / End",
    });
  });

  it("write Enter before Space, one order on every page", () => {
    expect(written.filter((k) => /\bSpace\s*\/\s*Enter\b/.test(k))).toEqual([]);
  });
});
