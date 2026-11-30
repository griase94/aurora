// @vitest-environment node
/**
 * Every swatch the Farbe page has to explain carries a note.
 *
 * kit-gen reads a token's note from a comment on the declaration's own line,
 * or from a comment (one line or a block) that ends on the line directly above
 * it. Twice a multi-line comment silently lost its Handbuch note (--ink-300's
 * "non-text only", then --primary and the wave-2 --skeleton), so the rule
 * is pinned on fixtures and then checked over every declaration of aurora.css,
 * not over a list of names.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseTokens, tokens } from "../../apps/docs/scripts/kit-gen";

const wrap = (body: string) => `[data-theme="aurora"] {\n${body}\n}\n`;
const noteIn = (body: string, name: string) =>
  parseTokens(wrap(body)).find((r) => r.name === name)?.note;

describe("kit-gen note rule", () => {
  it("reads a same-line comment", () => {
    expect(noteIn("  --a: #fff; /* own note */", "--a")).toBe("own note");
  });

  it("reads a one-line comment directly above", () => {
    expect(noteIn("  /* above */\n  --a: #fff;", "--a")).toBe("above");
  });

  it("joins a block comment directly above into one note", () => {
    const body = "  /* first line\n     second line */\n  --a: #fff;";
    expect(noteIn(body, "--a")).toBe("first line second line");
  });

  it("keeps a comment above a blank line as the family's, not the row's", () => {
    expect(noteIn("  /* family */\n\n  --a: #fff;", "--a")).toBeUndefined();
  });

  it("never turns a section rule into a note", () => {
    expect(noteIn("  /* ── Brand ── */\n  --a: #fff;", "--a")).toBeUndefined();
  });

  it("gives the note to the first declaration only", () => {
    const rows = parseTokens(wrap("  /* note */\n  --a: #fff;\n  --b: #000;"));
    expect(rows.find((r) => r.name === "--b")?.note).toBeUndefined();
  });

  it("keeps a decision reference in one piece", () => {
    expect(noteIn("  --a: #fff; /* D" + "4 C: the fill */", "--a")).toBe(
      "D4\u00a0C: the fill",
    );
  });

  it("prints >= as ≥ held to its number", () => {
    expect(noteIn("  --a: #fff; /* (>= 3:1) */", "--a")).toBe("(≥ 3:1)");
  });
});

describe("aurora.css token notes", () => {
  const rows = tokens();
  const noteOf = (name: string) => rows.find((r) => r.name === name)?.note;

  it("every Tag declaration under a comment renders with a note", () => {
    const lines = readFileSync(
      "packages/tokens/src/lib/aurora.css",
      "utf8",
    ).split("\n");
    const darkAt = lines.findIndex((l) =>
      /^\s*\[data-theme="aurora"\]\.dark\s*\{/.test(l),
    );
    const commented = lines
      .slice(0, darkAt)
      .map((line, i) => {
        const above = (lines[i - 1] ?? "").trim();
        // Where the comment that ends above this line opens.
        let open = i - 1;
        while (open > 0 && !lines[open]!.includes("/*")) open -= 1;
        return { line, above, opening: (lines[open] ?? "").trim() };
      })
      .filter(
        ({ line, above, opening }) =>
          /^\s*--[a-z0-9-]+\s*:/i.test(line) &&
          (/\/\*.*\*\/\s*$/.test(line) ||
            (above.endsWith("*/") &&
              !/^--[a-z0-9-]+\s*:/i.test(above) &&
              !/^\/\*\s*──/.test(opening))),
      )
      .map(({ line }) => line.trim().split(":")[0]!);
    expect(commented.length).toBeGreaterThan(0);
    const bare = commented.filter((n) => !noteOf(n));
    expect(bare, "commented tokens rendered without a note").toEqual([]);
  });

  it.each([
    ["--ink-300", /non-text/],
    ["--primary", /white/],
    ["--skeleton", /bg-skeleton/],
    ["--sev-success-tint", /alias of --positive-tint/],
  ])("%s carries its rule", (name, rule) => {
    expect(noteOf(name)).toMatch(rule);
  });

  it("names the target of every deprecated alias", () => {
    const vague = rows.filter(
      (r) =>
        r.note?.includes("@deprecated alias") && !/alias of --/.test(r.note),
    );
    expect(vague.map((r) => r.name)).toEqual([]);
  });
});
