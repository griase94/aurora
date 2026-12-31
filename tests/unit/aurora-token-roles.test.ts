/**
 * The role contracts that a pair table cannot express: every tone part in
 * both themes, edge hues, the field edge, the one green and the elevation
 * ladder. Each guard here was a round-1 review finding that slipped past the
 * pair table (a Nacht edge mixed in oklch turned plum, a field edge at 1.5:1,
 * a Nacht elevation ladder whose five levels measured the same).
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { readStripped } from "./helpers/source";
import { MODES, px, TONE_MODES, type Tokens } from "./helpers/aurora-tokens";
import {
  deltaEok,
  deltaHue,
  hexToOklch,
  hexToRgb,
  overSurface,
  rgbToOklab,
  wcag,
} from "./helpers/color";
import { TONES, toneTokens } from "@aurora/svelte/tone";
import { REPO, sourceRootsAbs } from "./helpers/scan-roots";

const ratio = (fg: string, bg: string) => Number(wcag(fg, bg).toFixed(2));

describe.each(TONE_MODES)("tone parts (%s)", (mode, tokens) => {
  const card = px("--card", tokens);

  it.each(TONES)("%s: every part is a declared token", (tone) => {
    for (const name of Object.values(toneTokens[tone])) {
      expect(() => px(name, tokens), `${mode} ${tone} ${name}`).not.toThrow();
    }
  });

  it.each(TONES)("%s: dot >= 3:1 and text >= 4.5:1 on the card", (tone) => {
    const t = toneTokens[tone];
    expect(
      ratio(px(t.dot, tokens), card),
      `${mode} ${tone} dot`,
    ).toBeGreaterThanOrEqual(3);
    expect(
      ratio(px(t.text, tokens), card),
      `${mode} ${tone} text`,
    ).toBeGreaterThanOrEqual(4.5);
  });

  it.each(TONES)("%s: on-tint text >= 4.5:1 on its tint", (tone) => {
    const t = toneTokens[tone];
    expect(
      ratio(px(t.onTint, tokens), px(t.tint, tokens)),
      `${mode} ${tone} on-tint`,
    ).toBeGreaterThanOrEqual(4.5);
  });

  // Critical in Dark measured 1.5:1 and warn in Light 1.4:1, so the tones that
  // want a person had the weakest edges.
  it.each(["info", "success", "warn", "critical"] as const)(
    "%s: the edge is seen on the card",
    (tone) => {
      expect(
        ratio(px(toneTokens[tone].edge, tokens), card),
        `${mode} ${tone} edge`,
      ).toBeGreaterThanOrEqual(mode.startsWith("Light") ? 1.5 : 2.1);
    },
  );

  it.each(TONES)(
    "%s: dot, text and edge share one hue (within 25 degrees)",
    (tone) => {
      const t = toneTokens[tone];
      const dot = hexToOklch(px(t.dot, tokens));
      // A grey has no hue worth guarding.
      if (dot.C < 0.03) return;
      for (const part of [t.text, t.edge, t.tint] as const) {
        const h = hexToOklch(px(part, tokens));
        if (h.C < 0.02) continue;
        expect(
          Math.abs(deltaHue(dot.H, h.H)),
          `${mode} ${tone}: ${part} sits at hue ${h.H.toFixed(0)}, the dot at ${dot.H.toFixed(0)}`,
        ).toBeLessThanOrEqual(25);
      }
    },
  );
});

describe.each(MODES)(
  "every -edge token keeps its mark's hue (%s)",
  (mode, tokens) => {
    const EDGES: Array<[string, string]> = [
      ["--au-critical-edge", "--au-critical-mark"],
      ["--au-warn-edge", "--au-warn-fill"],
      ["--au-info-edge", "--au-info-mark"],
      ["--au-success-edge", "--au-success-mark"],
      ["--au-primary-edge", "--au-identity"],
      ["--au-selected-edge", "--au-selected"],
    ];
    it("covers every declared -edge token with a hue", () => {
      // The --au-* names; each old name is the same token again.
      const declared = Object.keys(tokens).filter(
        (k) =>
          /^--au-[\w-]+-edge$/.test(k) &&
          // The quiet one is a share of its own source, and none by default.
          !/^--au-(neutral|quiet|field|button|pill|pinned|disabled|control|tones-\w+)-edge$/.test(
            k,
          ) &&
          // A look axis's knob is a share of an edge, not a colour.
          !/^\d+%$/.test(tokens[k]!),
      );
      expect(declared.sort()).toEqual(EDGES.map(([e]) => e).sort());
    });
    it.each(EDGES)("%s stays within 25 degrees of %s", (edge, mark) => {
      const e = hexToOklch(px(edge, tokens));
      const m = hexToOklch(px(mark, tokens));
      if (m.C < 0.03) return;
      expect(
        Math.abs(deltaHue(m.H, e.H)),
        `${mode}: ${edge} at hue ${e.H.toFixed(0)}, ${mark} at ${m.H.toFixed(0)}`,
      ).toBeLessThanOrEqual(25);
    });
  },
);

// The three slots a brand fills, at full strength. What a field wears is the
// share of them that data-aurora-edges picks: the generator's own tests
// (packages/tokens/src/lib/generate.test.ts) hold the presets' order.
describe.each(MODES)("field edge at full strength (%s)", (mode, tokens) => {
  const REST = "--au-field-edge-strong";
  const HOVER = "--au-field-edge-hover-strong";
  const READONLY = "--au-field-edge-readonly-strong";

  it("rest and hover are a 3:1 boundary on the card (1.4.11), hover stronger", () => {
    const card = px("--card", tokens);
    const rest = ratio(overSurface(tokens[REST]!, card), card);
    const hover = ratio(overSurface(tokens[HOVER]!, card), card);
    expect(rest, `${mode} ${REST}`).toBeGreaterThanOrEqual(3);
    expect(hover, `${mode} ${HOVER}`).toBeGreaterThan(rest);
  });

  it("the hover edge reads against the rest edge (>= 1.25:1)", () => {
    const card = px("--card", tokens);
    const rest = overSurface(tokens[REST]!, card);
    const hover = overSurface(tokens[HOVER]!, card);
    expect(
      ratio(hover, rest),
      `${mode} hover against rest`,
    ).toBeGreaterThanOrEqual(1.25);
  });

  it("the read-only edge sits between the hairline and the field edge", () => {
    const card = px("--card", tokens);
    const edge = (t: string) => ratio(overSurface(tokens[t]!, card), card);
    const readonly = edge(READONLY);
    // Visible on the card (the hairline is ~1.1:1 and read as no edge at
    // all), and clearly quieter than an editable field's 3:1.
    expect(readonly, `${mode} ${READONLY}`).toBeGreaterThan(
      edge("--hairline") + 0.25,
    );
    expect(readonly, `${mode} ${READONLY}`).toBeLessThan(edge(REST) - 1);
  });
});

describe("field-style presets carry the read-only edge with them", () => {
  // `flat` and `crisp` moved --field-edge but not the
  // read-only edge, so under `flat` a read-only field (0.20 alpha) wore a
  // FIRMER edge than an editable one (the hairline), inverting the ladder.
  it("every preset that sets --field-edge sets --field-edge-readonly too", () => {
    const css = readFileSync(
      resolve(
        __dirname,
        "..",
        "..",
        "packages",
        "svelte",
        "src",
        "lib",
        "styles",
        "form-fields.css",
      ),
      "utf8",
    );
    const blocks = [
      ...css.matchAll(/\[data-field-style="(\w+)"\]\s*\{([^}]*)\}/g),
    ];
    expect(blocks.length).toBeGreaterThanOrEqual(2);
    for (const [, name, body] of blocks) {
      if (!/--field-edge:/.test(body!)) continue;
      expect(body, `${name} preset`).toMatch(/--field-edge-readonly:/);
    }
  });
});

describe.each(MODES)("the one green (%s)", (mode, tokens) => {
  it("the success mark, green text and the safe-action fill share one hue", () => {
    const hues = [
      "--sev-success",
      "--positive-text",
      "--positive",
      "--cta-success",
    ].map((n) => [n, hexToOklch(px(n, tokens)).H] as const);
    for (const [name, h] of hues) {
      expect(
        Math.abs(deltaHue(hues[0]![1], h)),
        `${mode} ${name}`,
      ).toBeLessThanOrEqual(6);
    }
  });
  it("white holds 4.5:1 on the safe-action fill and its hover", () => {
    for (const n of ["--cta-success", "--cta-success-hover", "--positive"]) {
      expect(
        ratio("#ffffff", px(n, tokens)),
        `${mode} ${n}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});

/** Split a shadow list on its top-level commas (color-mix nests them). */
function splitTop(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of value) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/** The numbers of each outset shadow layer: [x, y, blur, spread?] in px. */
function layers(value: string): number[][] {
  return splitTop(value)
    .filter((l) => !l.startsWith("inset"))
    .map((l) =>
      l
        .split(/\s+(?=color-mix|rgb|#|var)/)[0]!
        .split(/\s+/)
        .map((n) => parseFloat(n)),
    );
}

describe("elevation ladder", () => {
  const [, LIGHT] = MODES[0]!;
  const [, DARK] = MODES[1]!;

  it("Tag: each level's key shadow is at least as far and as soft as the one below", () => {
    const key = (n: number) => layers(LIGHT[`--elev-${n}-drop`]!).at(-1)!;
    for (let n = 2; n <= 4; n++) {
      const [, y0, b0] = key(n - 1);
      const [, y1, b1] = key(n);
      expect(y1, `elev-${n} offset`).toBeGreaterThanOrEqual(y0!);
      expect(b1, `elev-${n} blur`).toBeGreaterThanOrEqual(b0!);
    }
  });

  // Level 4 is not a step over level 3: a dialog paints on the overlay surface,
  // which is a step already, and the scrim parts it from the page. A lighter
  // plane took muted text on it under 4.5:1.
  it("Nacht: levels 2 and 3 lift by >= 0.02 oklab L over the one below, level 4 stays with 3", () => {
    const card = px("--card", DARK);
    const L = (n: number) => {
      const raw = DARK[`--elev-${n}-surface`]!;
      const fill = raw.match(/rgb\([^)]*\)/)?.[0];
      const hex = fill ? overSurface(fill, card) : card;
      return rgbToOklab(hexToRgb(hex))[0];
    };
    for (let n = 2; n <= 3; n++) {
      expect(
        L(n) - L(n - 1),
        `elev-${n} over elev-${n - 1}`,
      ).toBeGreaterThanOrEqual(0.02);
    }
    expect(L(4)).toBeCloseTo(L(3), 5);
  });

  it("Nacht: the hover lift (elev-1 to elev-2) is the largest step, >= 0.03 L", () => {
    const card = px("--card", DARK);
    const fill = DARK["--elev-2-surface"]!.match(/rgb\([^)]*\)/)![0];
    const lift =
      rgbToOklab(hexToRgb(overSurface(fill, card)))[0] -
      rgbToOklab(hexToRgb(card))[0];
    expect(lift).toBeGreaterThanOrEqual(0.03);
  });

  /*
   * A lifted Nacht surface is a white wash over its ground, so every mark and
   * text on it loses contrast. The live combinations: a card at each level,
   * and the popover at elev-2, elev-3 (menus and popovers) and elev-4
   * (dialogs and sheets). Each tone dot (the neutral one is --ink-300) keeps 3:1,
   * each tone text and --ink-500 keep 4.5:1.
   */
  it("Nacht: marks and text keep their floors on every lifted surface", () => {
    const wash = (n: number, ground: string) => {
      const raw = DARK[`--elev-${n}-surface`];
      const fill = raw?.match(/rgb\([^)]*\)/)?.[0];
      return fill ? overSurface(fill, px(ground, DARK)) : px(ground, DARK);
    };
    const grounds = [
      ...[1, 2, 3, 4].map(
        (n) => [`card+elev-${n}`, wash(n, "--card")] as const,
      ),
      ["popover+elev-2", wash(2, "--popover")] as const,
      ["popover+elev-3", wash(3, "--popover")] as const,
      ["popover+elev-4", wash(4, "--popover")] as const,
    ];
    const marks = ["--ink-300", ...TONES.map((t) => toneTokens[t].dot)];
    const texts = ["--ink-500", ...TONES.map((t) => toneTokens[t].text)];
    const misses: string[] = [];
    for (const [label, bg] of grounds) {
      for (const m of new Set(marks)) {
        const r = ratio(px(m, DARK), bg);
        if (r < 3) misses.push(`${m} on ${label}: ${r}`);
      }
      for (const t of new Set(texts)) {
        const r = ratio(px(t, DARK), bg);
        if (r < 4.5) misses.push(`${t} on ${label}: ${r}`);
      }
    }
    expect(misses).toEqual([]);
  });

  it("every level has the same shadow shape in both themes, so hover animates", () => {
    const shape = (m: Tokens, n: number) =>
      splitTop(m[`--elev-${n}`]!).map((p) => p.replace(/-\d+-/, "-N-"));
    for (const m of [LIGHT, DARK]) {
      for (let n = 2; n <= 4; n++) expect(shape(m, n)).toEqual(shape(m, 1));
    }
  });
});

describe.each(MODES)("brand and failure stay apart (%s)", (mode, tokens) => {
  // "Neu" and "Abgelehnt" sat on nearly one ground (ΔEok 0.015 in Tag). The
  // brand tint now mixes from a plum-leaning pink. At a 13 % tint every pale
  // ground sits close to every other, so the floor is what that mix allows,
  // not a full perceptual step; the chip's on-tint ink and icon carry the rest.
  it("the brand tint keeps >= 0.022 ΔEok from the critical tint", () => {
    expect(
      deltaEok(px("--brand-tint", tokens), px("--sev-critical-tint", tokens)),
      mode,
    ).toBeGreaterThanOrEqual(0.022);
  });
});

describe("--primary is a fill, never text", () => {
  // An owner decision made --primary the AA fill behind white (#d6116f in both themes).
  // As TEXT that fill measures 3.53:1 on the Dark card, so every bare
  // `text-primary` failed AA the day it landed. Text wears --primary-text
  // (the text role, AA in both themes); a bare `text-primary` class, with
  // or without a variant prefix, is a regression.
  // The application's src/ where there is one, and Aurora's package sources.
  const ROOTS = sourceRootsAbs();
  const BARE = /(^|[\s"'`{:])text-primary(?:\/\d+)?(?=[\s"'`}]|$)/m;
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(svelte|ts)$/.test(entry) && !/\.test\.ts$/.test(entry))
        files.push(full);
    }
  };
  for (const root of ROOTS) walk(root);

  it("no source file uses a bare text-primary class", () => {
    const hits = files
      .filter((f) => BARE.test(readStripped(f)))
      .map((f) => relative(REPO, f));
    expect(hits).toEqual([]);
  });

  it("… and the pattern would see one (counter-check)", () => {
    expect(BARE.test('class="text-sm hover:text-primary"')).toBe(true);
    expect(BARE.test('class="text-primary-text"')).toBe(false);
  });
});
