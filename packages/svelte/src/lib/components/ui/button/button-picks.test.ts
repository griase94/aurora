/**
 * The looks the Button wears (the chosen ones), read from the CSS that
 * ships them: each pick is one place in motion.css or button.css, so these
 * tests pin that place. The rendered look is proven in the browser
 * (tests/e2e/button-picks.spec.ts and the specimen pages).
 */
import { readFileSync } from "node:fs";
import { unlayer } from "../../../test-support/unlayer.test.helpers";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BUTTON_VARIANTS } from "./button.svelte";

// BUTTON_PICKS_ROOT points the reads at another tree's files (origin/main's,
// extracted with git show) to prove each test fails without its pick.
const ROOT = process.env["BUTTON_PICKS_ROOT"] ?? process.cwd();
const strip = (css: string) => unlayer(css).replace(/\/\*[\s\S]*?\*\//g, "");
const motion = strip(
  readFileSync(join(ROOT, "packages/svelte/src/lib/styles/motion.css"), "utf8"),
);
const button = strip(
  readFileSync(join(ROOT, "packages/svelte/src/lib/components/ui/button/button.css"), "utf8"),
);

/** Every block whose selector (whitespace-normalised) is exactly `selector`. */
function blocks(css: string, selector: string): string[] {
  const out: string[] = [];
  const norm = (s: string) => s.replace(/\s+/g, " ").trim();
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf("{", i);
    if (open < 0) break;
    const start =
      Math.max(css.lastIndexOf("}", open), css.lastIndexOf("{", open - 1)) + 1;
    const sel = norm(css.slice(start, open));
    let depth = 1;
    let j = open + 1;
    while (j < css.length && depth > 0) {
      if (css[j] === "{") depth++;
      else if (css[j] === "}") depth--;
      j++;
    }
    if (sel === norm(selector)) out.push(css.slice(open + 1, j - 1));
    // Step into at-rules so their inner rules are found too.
    i = sel.startsWith("@") ? open + 1 : j;
  }
  return out;
}

/** Every top-level rule outside at-rules: its selector and body. */
function rules(css: string): { sel: string; body: string }[] {
  const out: { sel: string; body: string }[] = [];
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf("{", i);
    if (open < 0) break;
    const sel = css.slice(i, open).replace(/\s+/g, " ").trim();
    let depth = 1;
    let j = open + 1;
    while (j < css.length && depth > 0) {
      if (css[j] === "{") depth++;
      else if (css[j] === "}") depth--;
      j++;
    }
    if (!sel.startsWith("@")) out.push({ sel, body: css.slice(open + 1, j - 1) });
    i = j;
  }
  return out;
}

/** The declarations of one block body, by property. */
function declsOf(body: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const d of body.split(";")) {
    const k = d.indexOf(":");
    if (k < 0 || d.includes("{")) continue;
    map[d.slice(0, k).trim()] = d.slice(k + 1).replace(/\s+/g, " ").trim();
  }
  return map;
}

/** The declarations of the one top-level rule with exactly this selector. */
function topDecls(css: string, selector: string): Record<string, string> {
  const found = rules(css).filter((r) => r.sel === selector.replace(/\s+/g, " ").trim());
  expect(found, `one top-level "${selector}" rule`).toHaveLength(1);
  return declsOf(found[0]!.body);
}

/** The declarations of the one block with exactly this selector. */
function decls(css: string, selector: string): Record<string, string> {
  const found = blocks(css, selector);
  expect(found, `one "${selector}" block`).toHaveLength(1);
  return declsOf(found[0]!);
}

/** The Dark switches the token sheet honours: the class or the attribute, and system-dark. */
const DARK = ':is(.dark, [data-aurora-mode="dark"])';
const SYSTEM = '[data-aurora-mode="system"]';

/** The declarations of the one rule with this selector inside the system-dark media query. */
function systemDecls(css: string, selector: string): Record<string, string> {
  const norm = selector.replace(/\s+/g, " ").trim();
  const found = blocks(css, "@media (prefers-color-scheme: dark)").flatMap((b) =>
    rules(b).filter((r) => r.sel === norm),
  );
  expect(found, `one system-dark "${norm}" rule`).toHaveLength(1);
  return declsOf(found[0]!.body);
}

/** motion.css's :root block that holds the completion moment knobs. */
const knobs = () => {
  const found = blocks(motion, ":root").filter((b) => b.includes("--done-moment"));
  expect(found).toHaveLength(1);
  return declsOf(found[0]!);
};

const reducedMotion = () => {
  const m = blocks(button, "@media (prefers-reduced-motion: reduce)");
  expect(m).toHaveLength(1);
  return m[0]!;
};

describe("Completion moment: „Dawn bloom“", () => {
  it("the knobs on :root play the bloom on the host and the glow on its mark, 420 ms each", () => {
    const root = knobs();
    expect(root["--done-moment"]).toBe("done-bloom");
    expect(root["--done-moment-mark"]).toBe("done-glow");
    expect(root["--done-moment-dur"]).toBe("420ms");
    expect(root["--done-moment-mark-dur"]).toBe("420ms");
  });

  it("reduced motion: no swell, the glow as a --dur-fast (150 ms) flash", () => {
    const root = knobs();
    expect(root["--done-moment-reduced"]).toBe("none");
    expect(root["--done-moment-mark-reduced"]).toBe("done-glow");
    const rm = reducedMotion();
    const mark = decls(
      rm,
      "[data-button-size]:is([data-done], [data-charge-pop])::before",
    );
    expect(mark["animation-name"]).toBe(
      "var(--done-moment-mark-reduced, none)",
    );
    expect(mark["animation-duration"]).toBe("var(--dur-fast)");
    expect(motion).toMatch(/--dur-fast: 150ms;/);
  });

  it("the keyframes it names swell 2 % and flare the raised glow", () => {
    expect(blocks(motion, "@keyframes done-bloom")[0]).toMatch(/scale: 1\.02/);
    expect(blocks(motion, "@keyframes done-glow")[0]).toMatch(
      /var\(--bloom-shadow, var\(--c-elev-hi/,
    );
  });

  it("the glow is the variant's own: the primary keeps --c-elev-hi, every other variant flares its own hue", () => {
    // A primary with its own fill (the old `fill`) glows in that fill like the toned variants.
    const NOT_PRIMARY = '[data-button-size]:not([data-look="primary"]:not([style*="--au-button-fill"], [class*="--au-button-fill:"], .btn-fill))';
    for (const sel of [NOT_PRIMARY, `${DARK} ${NOT_PRIMARY}`])
      expect(topDecls(button, sel)["--bloom-shadow"], sel).toMatch(
        /color-mix\(in oklab, var\(--bloom-hue\) \d+%, transparent\)/,
      );
    expect(systemDecls(button, `${SYSTEM} ${NOT_PRIMARY}`)).toEqual(
      topDecls(button, `${DARK} ${NOT_PRIMARY}`),
    );
    const hue = (variant: string) => {
      let out: string | undefined;
      for (const r of rules(button)) {
        const names = [...r.sel.matchAll(/\[data-look="([\w-]+)"\]/g)].map((m) => m[1]);
        if (r.sel === NOT_PRIMARY) out = declsOf(r.body)["--bloom-hue"] ?? out;
        else if (variant === "fill" ? r.sel.includes(".btn-fill") && !r.sel.includes(":not(") : names.includes(variant) && !r.sel.includes(":not(") && !r.sel.includes(".btn-fill"))
          out = declsOf(r.body)["--bloom-hue"] ?? out;
      }
      return out;
    };
    expect(hue("critical")).toBe("var(--sev-critical)");
    expect(hue("critical-subtle")).toBe("var(--sev-critical)");
    expect(hue("warn-subtle")).toBe("var(--sev-warn-accent)");
    expect(hue("success")).toBe("var(--cta-success)");
    // `fill` glows in the fill its caller lends (BookingButton: the type's).
    expect(hue("fill")).toBe("var(--au-button-fill, var(--primary-strong))");
    for (const v of ["secondary", "ghost", "link"]) expect(hue(v), v).toBe("var(--ink-500)");
    const primaryOwn = rules(button).filter(
      (r) => r.sel.replace(/:not\([^)]*\)/g, "").includes('[data-look="primary"]') && "--bloom-shadow" in declsOf(r.body),
    );
    expect(primaryOwn, "the primary sets no --bloom-shadow of its own").toEqual([]);
  });
});

describe("a filled button waits in a hint of its own colour", () => {
  const GATED = "[data-button-size]:is([data-gate], .btn-gated)";
  /** The --gate-* tokens a look ends with, rule by rule in source order. */
  const gateTokens = (variant: string) => {
    const out: Record<string, string> = {};
    for (const r of rules(button)) {
      if (r.sel.includes("data-gate")) continue;
      const names = [...r.sel.matchAll(/\[data-look="([\w-]+)"\]/g)].map((m) => m[1]);
      if (!names.includes(variant) || r.sel.includes(".btn-fill")) continue;
      for (const [k, v] of Object.entries(declsOf(r.body))) if (/^--(gate-|_act)/.test(k)) out[k] = v;
    }
    return out;
  };

  it("the gated surface is the look's four gate tokens, without glow, hover or press", () => {
    const g = topDecls(button, GATED);
    expect(g["background-image"]).toBe("none");
    expect(g["background-color"]).toBe("var(--gate-ground)");
    expect(g["color"]).toBe("var(--gate-ink)");
    expect(g["border-color"]).toBe("var(--gate-edge)");
    expect(g["border-style"]).toBe("var(--gate-line, solid)");
    expect(g["opacity"]).toBe("1");
    expect(g["box-shadow"]).toBe("none");
    expect(g["cursor"]).toBe("default");
    expect(topDecls(button, `${GATED}:is(:hover, :active)`)["scale"]).toBe("none");
    expect(button).not.toMatch(/--gate-opacity/);
  });

  it.each([
    ["primary", "var(--au-button-fill, var(--primary-strong))"],
    ["success", "var(--cta-success)"],
    ["critical", "var(--sev-critical)"],
  ])("%s waits in its own colour by the one recipe, ground and edge at the axis's shares", (look, act) => {
    const { "--_act": own, ...rest } = gateTokens(look);
    expect(own).toBe(act);
    expect(rest).toEqual({
      "--gate-ground": "color-mix(in srgb, var(--_gate-tint) var(--au-gated-ground, 100%), transparent)",
      "--gate-ink":
        "light-dark( color-mix(in oklab, var(--_act) 70%, var(--ink-900)), color-mix(in oklab, var(--_act) 45%, var(--ink-900)) )",
      "--gate-edge": "color-mix(in srgb, var(--_gate-dash) var(--au-gated-edge, 0%), transparent)",
      "--gate-line": "dashed",
    });
  });

  it.each([
    ["critical-subtle", "critical"],
    ["warn-subtle", null],
  ])("%s waits as the neutral bordered button does, with its colour in the label alone", (look, act) => {
    const { "--gate-ground": ground, "--gate-edge": edge, "--gate-ink": ink, "--_act": own, ...rest } = gateTokens(look);
    const neutral = gateTokens("secondary");
    expect([ground, edge]).toEqual([neutral["--gate-ground"], neutral["--gate-edge"]]);
    expect(ink).toBe(gateTokens("primary")["--gate-ink"]);
    expect(own).toBe(act ? gateTokens(act)["--_act"] : "var(--sev-warn-accent)");
    expect(rest).toEqual({});
    expect(neutral["--gate-ink"]).toBe("var(--ink-500)");
  });

  it("a fill of the caller's changes no gate token of its own: the recipe reads its colour", () => {
    for (const r of rules(button)) if (r.sel.includes(".btn-fill")) expect(r.body, r.sel).not.toMatch(/--gate-/);
  });

  it("fill: no brand glow, a hover that brightens (the old fill's look), in the components layer", () => {
    // The raw file: `button` has its layers unwrapped. The primary's shadow
    // utilities read --c-elev / --c-elev-hi / --c-press, so emptying them here
    // drops the glow without an aurora-states rule (which only selects states).
    const flat = readFileSync(join(ROOT, "packages/svelte/src/lib/components/ui/button/button.css"), "utf8").replace(/\s+/g, " ");
    const sel = '[data-look="primary"]:is([style*="--au-button-fill"], [class*="--au-button-fill:"], .btn-fill) { --c-elev: 0 0 #0000;';
    const at = flat.indexOf(sel);
    expect(at).toBeGreaterThan(0);
    expect(flat.lastIndexOf("@layer aurora.components", at)).toBeGreaterThan(flat.lastIndexOf("@layer aurora-states", at));
    const body = flat.slice(at, at + 400);
    expect(body).toMatch(/--c-elev-hi: 0 0 #0000; --c-press: 0 0 #0000;/);
    expect(body).toMatch(/&:hover ?\{ ?filter: brightness\(1\.05\);/);
    expect(body).toMatch(/&:active ?\{ ?filter: brightness\(0\.95\);/);
  });

  it.each([...BUTTON_VARIANTS])("%s has a gated look of its own (no variant falls back to transparent)", (v) => {
    const t = gateTokens(v);
    expect(Object.keys(t)).toEqual(expect.arrayContaining(["--gate-ground", "--gate-ink", "--gate-edge"]));
  });

  it("the look the upgrade note keeps outweighs the recipe wherever the app's stylesheet stands", () => {
    // `aurora-upgrade` writes it into the same layer, often before button.css.
    const note = readFileSync(join(ROOT, "packages/svelte/upgrade-notes/waiting-button-look.md"), "utf8");
    const entry = JSON.parse(/```json aurora-entry\n([\s\S]*?)\n```/.exec(note)![1]!) as {
      changes: { keep?: { css?: string } }[];
    };
    const kept = rules(entry.changes.find((c) => c.keep?.css)!.keep!.css!);
    expect(kept.map((r) => /data-look="([\w-]+)"/.exec(r.sel)?.[1])).toEqual([
      "primary",
      "critical",
      "success",
      "critical-subtle",
      "warn-subtle",
    ]);
    const weight = (sel: string) => (sel.replace(/:is\((\[[^\]]+\])[^)]*\)/g, "$1").match(/\[|\.|:(?!:)/g) ?? []).length;
    const recipe = rules(button).filter((r) => /--gate-ground/.test(r.body) && !r.sel.includes("data-gate"));
    const heaviest = Math.max(...recipe.map((r) => weight(r.sel)));
    for (const r of kept) expect(weight(r.sel), r.sel).toBeGreaterThan(heaviest);
  });

  it("forced colours draw every waiting button dashed", () => {
    const fc = blocks(button, "@media (forced-colors: active)");
    expect(fc).toHaveLength(1);
    expect(declsOf(blocks(fc[0]!, GATED)[0]!)["border-style"]).toBe("dashed");
  });
});

describe("„Primary outline“ and the Dark wash", () => {
  const CHARGING = '[data-button-size][data-charge="charging"]';

  it("an empty bound button is the card behind a --primary-text edge and label", () => {
    const c = topDecls(button, CHARGING);
    expect(c["background-color"]).toBe("var(--charge-ground, var(--card))");
    expect(c["border-color"]).toBe("var(--charge-edge, var(--primary-text))");
    expect(c["background-image"]).toBe("none");
    expect(c["box-shadow"]).toBe("none");
  });

  it("Light's label leans 12 % toward ink-900 (4.5:1 over the wash), Dark's is --primary-text", () => {
    expect(topDecls(button, CHARGING)["color"]).toBe(
      "var( --charge-ink, color-mix(in oklch, var(--primary-text) 88%, var(--ink-900)) )",
    );
    const dark = topDecls(button, `${DARK} ${CHARGING}`);
    expect(dark).toEqual({ color: "var(--charge-ink, var(--primary-text))" });
    expect(systemDecls(button, `${SYSTEM} ${CHARGING}`)).toEqual(dark);
  });

  it("the Dark wash takes 0.42 (Light's pink, the label still 4.5:1), Light stays at 0.2", () => {
    expect(topDecls(button, "[data-button-size] .btn-charge-fill")["opacity"]).toBe("0.2");
    expect(topDecls(button, `${DARK} [data-button-size] .btn-charge-fill`)).toEqual({
      opacity: "0.42",
    });
    expect(systemDecls(button, `${SYSTEM} [data-button-size] .btn-charge-fill`)).toEqual({
      opacity: "0.42",
    });
  });
});
