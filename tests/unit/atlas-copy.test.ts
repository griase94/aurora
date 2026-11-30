// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  namesSource,
  privateConfig,
} from "../../apps/docs/scripts/private-names.mjs";

// Read as text: the module imports the router, which needs a browser.
const SRC = readFileSync(
  resolve(__dirname, "../../apps/docs/src/lib/kit/showcase/i18n/strings.ts"),
  "utf8",
);
const STR = String.raw`"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'`;
const RE = new RegExp(
  String.raw`"([\w.@-]+)":\s*\{\s*en:\s*(?:${STR}),\s*de:\s*(?:${STR})`,
  "g",
);
const entries: [string, { en: string; de: string }][] = [
  ...SRC.matchAll(RE),
].map((m) => [m[1]!, { en: m[2] ?? m[3] ?? "", de: m[4] ?? m[5] ?? "" }]);
/** The maintainers' fold may name batches and dates; the reader's prose may not. */
const reader = entries.filter(([k]) => !k.endsWith(".doctrine"));

/** The maintainers' names: stand-ins, plus the repository's private list. */
const NAMES = namesSource(privateConfig().names);

describe("Atlas copy", () => {
  it("reads the string table", () => {
    expect(entries.length).toBeGreaterThan(400);
  });

  it("keeps a figure and its unit together (U+00A0, never a plain space)", () => {
    const bad = entries.flatMap(([k, v]) =>
      [v.en, v.de]
        .filter((x) => /(\d|\}) (?:[%€]|(?:ms|px|em|ct)\b)/.test(x))
        .map(() => k),
    );
    expect(bad).toEqual([]);
  });

  it("names no decision or campaign id in reader prose", () => {
    const bad = reader.flatMap(([k, v]) =>
      [v.en, v.de]
        .filter((x) =>
          /\bWS-\d+\b|\bW\d[A-Z]\b|\bC\d{2}\b|\bcampaign\b|Kampagne|\bruling [A-Z]\b/.test(
            x,
          ),
        )
        .map(() => k),
    );
    expect(bad).toEqual([]);
  });

  it("emphasises without capitals: no all-caps words in reader prose", () => {
    const bad = reader.flatMap(([k, v]) =>
      [v.en, v.de]
        .filter((x) =>
          /\b(?:ONE|PEER|TWO|ONLY|NOT|NEVER|EINE?N?|NUR|NIE)\b/.test(x),
        )
        .map(() => k),
    );
    expect(bad).toEqual([]);
  });

  it("never names the maintainer or an internal batch in reader prose", () => {
    const bad = reader.flatMap(([k, v]) =>
      [v.en, v.de]
        .filter((x) =>
          new RegExp(
            String.raw`${NAMES}|\bW2-[A-F]\b|\bB[1-6] (spaced|hat)|AUR-g\d|Proposed on \d|Decided on \d`,
          ).test(x),
        )
        .map(() => k),
    );
    expect(bad).toEqual([]);
  });

  it("says Handbook in English", () => {
    const bad = entries
      .filter(([, v]) => /Handbuch/.test(v.en))
      .map(([k]) => k);
    expect(bad).toEqual([]);
  });
});
