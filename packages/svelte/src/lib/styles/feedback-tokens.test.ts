/**
 * Feedback family token discipline.
 *
 * 1. Motion: every `var(--dur…)` in the kit is either a step of the shared
 *    duration ladder or a named role (`--dur-swap`, `--dur-press`, …). A
 *    ladder-LOOKING name that is not on the ladder (`--dur`, `--dur-medium`,
 *    `--dur-mid`, …) is drift: when C28 / SYS-tokens retunes the ladder, that
 *    name keeps its inline fallback and nobody notices.
 * 2. Colour: the family's override points resolve at the element (no :root
 *    block) and the drain follows the on-critical role.
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * Aurora's lib (this package). The same rules over an application's lib are
 * in kit-canon-over-app-code.app.test.ts.
 */
const LIB = resolve(__dirname, "..");
const REPO = resolve(LIB, "../../../..");
const LIBS = [LIB];
const AURORA_CSS = join(REPO, "packages/tokens/src/lib/aurora.css");
/** The tokens as a Tailwind theme: the `@theme` bridge. */
const TAILWIND_CSS = join(REPO, "packages/tokens/src/lib/tailwind.css");
/** A file's path inside its lib folder (`components/…`, `styles/…`). */
const inLib = (file: string) => {
  const lib = LIBS.find((l) => file.startsWith(l + "/")) ?? LIB;
  return file.slice(lib.length + 1);
};
/** The shared duration ladder. Extend it here when the ladder grows a step. */
const LADDER = new Set([
  "--dur-instant",
  "--dur-fast",
  "--dur-base",
  "--dur-slow",
  "--dur-overlay",
]);
/** Names that read as a ladder step (size or speed words), not as a role. */
const LADDER_LIKE =
  /^--dur(?:-(?:slow|slower|slowest|mid|medium|normal|default|quick|quicker|short|long|xs|sm|md|lg|xl|2xl|\d+))?$/;

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(svelte|css|ts)$/.test(name) && !/\.test\.ts$/.test(name))
      out.push(p);
  }
  return out;
}

const FAMILY = [
  "components/ui/button/button.svelte",
  "components/ui/inline-confirm/InlineConfirm.svelte",
  "components/ui/connection-status/ConnectionStatus.svelte",
  "components/ui/toast/Toaster.svelte",
  "styles/feedback.css",
];

describe("duration ladder", () => {
  it("no kit file reads an off-ladder duration name", () => {
    const offenders: string[] = [];
    for (const file of LIBS.flatMap((lib) => walk(lib))) {
      const src = readFileSync(file, "utf8");
      for (const m of src.matchAll(/var\((--dur[a-z0-9-]*)/g)) {
        const name = m[1] ?? "";
        if (LADDER_LIKE.test(name) && !LADDER.has(name))
          offenders.push(`${inLib(file)}: ${name}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("the feedback family reads only the ladder and IconSwap's roles", () => {
    const allowed = new Set([...LADDER, "--dur-swap", "--dur-draw"]);
    for (const rel of FAMILY) {
      const src = readFileSync(join(LIB, rel), "utf8");
      for (const m of src.matchAll(/var\((--dur[a-z0-9-]*)/g))
        expect(allowed, `${rel}: ${m[1]}`).toContain(m[1]);
    }
  });
});

describe("feedback override points", () => {
  const css = readFileSync(join(LIB, "styles/feedback.css"), "utf8");

  it("declares nothing on :root, so every default resolves on the element", () => {
    expect(css).not.toMatch(/:root\s*\{/);
    expect(css).not.toMatch(/^\s*--[a-z-]+\s*:/m);
  });

  it("the drain follows the on-critical role, never a literal white", () => {
    const ic = readFileSync(
      join(LIB, "components/ui/inline-confirm/InlineConfirm.svelte"),
      "utf8",
    );
    expect(ic).toMatch(
      /--confirm-drain,\s*color-mix\(in oklch, var\(--sev-critical-foreground, #fff\) 85%, transparent\)/,
    );
    expect(ic).not.toMatch(/rgb\(255 255 255/);
    // The role is a token of its own (white through a primitive), and the
    // old name the component still spells is an alias of it.
    const aurora = readFileSync(AURORA_CSS, "utf8");
    expect(aurora).toMatch(/--au-critical-on-fill:\s*var\(--au-ref-white\);/);
    expect(aurora).toMatch(
      /--sev-critical-foreground:\s*var\(--au-critical-on-fill\);/,
    );
  });
});

describe("on-critical role adoption", () => {
  /** Filled critical surfaces that still pair with a literal `text-white`: none in the kit. */
  const KNOWN = new Set<string>();
  /** A FILLED critical background: not `/10` tints, not `-hover`/`-tint`/`-text`. */
  const FILLED = /(?<![\w:-])bg-severity-critical(?![\w/-])/;

  /** Class-bearing string literals: "…", '…' and `…` on one line. */
  function classStrings(src: string): string[] {
    return [...src.matchAll(/"([^"\n]*)"|'([^'\n]*)'|`([^`\n]*)`/g)].map(
      (m) => m[1] ?? m[2] ?? m[3] ?? "",
    );
  }

  it("the theme maps the role to a Tailwind colour, in aurora.css and in @theme", () => {
    const aurora = readFileSync(AURORA_CSS, "utf8");
    expect(aurora).toMatch(
      /--color-severity-critical-foreground:\s*var\(--au-critical-on-fill\);/,
    );
    const app = readFileSync(TAILWIND_CSS, "utf8");
    expect(app).toMatch(
      /--color-severity-critical-foreground:\s*var\(--au-critical-on-fill\);/,
    );
  });

  it("no filled critical surface in the kit pairs with text-white", () => {
    const offenders = new Set<string>();
    for (const file of LIBS.flatMap((lib) => walk(lib))) {
      if (!file.endsWith(".svelte") || /\.stories\.svelte$/.test(file))
        continue;
      const rel = inLib(file);
      for (const str of classStrings(readFileSync(file, "utf8")))
        if (FILLED.test(str) && /(?<![\w:-])text-white(?![\w/-])/.test(str))
          offenders.add(rel);
    }
    const unexpected = [...offenders].filter((f) => !KNOWN.has(f));
    expect(unexpected).toEqual([]);
    const stale = [...KNOWN].filter((f) => !offenders.has(f));
    expect(stale, "fixed? remove it from KNOWN").toEqual([]);
  });

  it("Button danger and the armed InlineConfirm read the role", () => {
    const button = readFileSync(
      join(LIB, "components/ui/button/button.svelte"),
      "utf8",
    );
    expect(button).toMatch(
      /critical:\s*"bg-severity-critical text-severity-critical-foreground hover:bg-severity-critical-hover/,
    );
    const ic = readFileSync(
      join(LIB, "components/ui/inline-confirm/InlineConfirm.svelte"),
      "utf8",
    );
    expect(ic).toContain(
      "bg-severity-critical text-severity-critical-foreground",
    );
    expect(ic).not.toContain("text-[color:var(--sev-critical-foreground");
  });
});

/*
 * 3. The status marks a chip, a callout and a timeline paint.
 *    Measured from aurora.css with the contrast gate's own helpers, through
 *    the same toneVar() values the components use. A mark is >= 3:1 on the
 *    card AND on its own tint (an open chip's ring sits on the open tint);
 *    the open edge (the mark 40 % into the card) is >= 1.5:1 against it, so it reads as a
 *    ring of its own, not as a stain (the tint measured 1.14:1).
 */
import { MODES, px } from "../test-support/aurora-tokens.test.helpers";
import {
  mixOklab,
  mixSrgb,
  overSurface,
  wcag,
} from "../test-support/color.test.helpers";
import { toneVar } from "./tone";

/** The hex a toneVar() value resolves to: a token, or the open mark's mix. */
function resolveTone(value: string, tokens: Record<string, string>): string {
  const plain = /^var\((--[\w-]+)\)$/.exec(value);
  if (plain) return px(plain[1]!, tokens);
  const mix =
    /^color-mix\(in oklab, var\((--[\w-]+)\) (\d+)%, var\((--[\w-]+)\)\)$/.exec(
      value,
    );
  if (!mix) throw new Error(`unresolvable tone value: ${value}`);
  return mixOklab(px(mix[1]!, tokens), Number(mix[2]), px(mix[3]!, tokens));
}

describe.each(MODES)("status marks (%s)", (mode, tokens) => {
  for (const tone of ["neutral", "open"] as const) {
    it(`the ${tone} mark holds 3:1 on the card and on its own tint`, () => {
      const mark = resolveTone(toneVar(tone, "dot"), tokens);
      const card = px("--card", tokens);
      const tint = px(toneVar(tone, "tint").slice(4, -1), tokens);
      expect(
        wcag(mark, card),
        `${mode}: ${tone} mark on card`,
      ).toBeGreaterThanOrEqual(3);
      expect(
        wcag(mark, tint),
        `${mode}: ${tone} mark on its tint`,
      ).toBeGreaterThanOrEqual(3);
    });
  }

  it("the open edge (the mark 40 % into the card) stands apart from the card (>= 1.5:1)", () => {
    const mark = resolveTone(toneVar("open", "dot"), tokens);
    const card = px("--card", tokens);
    const edge = mixOklab(mark, 40, card);
    expect(wcag(edge, card), `${mode}: open edge`).toBeGreaterThanOrEqual(1.5);
  });
});

/*
 * 4. Toast faces. Every toast type in every face keeps its
 *    title and description at >= 4.5:1 on its ground and its icon at >= 3:1,
 *    in both themes. The warn toast in Light measured 4.59:1: this guard is
 *    what keeps a token retune from dropping it under the floor unseen.
 *    The panel face's ground is the popover under the elevation step's own
 *    lift (--au-elev-3-surface, a white film in Dark), its icon's the panel.
 */
import {
  toastFaceStyle,
  TOAST_TYPE_TONE,
} from "../components/ui/toast/Toaster.svelte";
import type { ToastFace } from "../components/ui/toast/face";
import {
  percent,
  resolveValue,
} from "../test-support/aurora-tokens.test.helpers";

/** The face's custom properties as a map, with Tailwind's colour aliases mapped to the theme's tokens. */
function faceVars(face: ToastFace): Record<string, string> {
  return Object.fromEntries(
    toastFaceStyle(face)
      .split("; ")
      .map((d) => {
        const [k, v] = d.split(/:\s(.+)/) as [string, string];
        return [
          k,
          v.replace(/--color-(popover-foreground|popover|border)\b/g, "--$1"),
        ];
      }),
  );
}

/** The colour of an inset fill (`inset 0 0 0 100vmax rgb(…)`); none for a transparent one. */
const film = (fill: string) =>
  fill.match(/rgb\([^)]*\)/)?.[0] ?? "rgb(255 255 255 / 0)";

/** A tile is its tone thinned to a share of itself: the colour it makes on `ground`. */
function onGround(
  raw: string,
  tokens: Record<string, string>,
  ground: string,
): string {
  let value = raw.trim();
  for (let name; (name = value.match(/^var\(\s*(--[\w-]+)\s*\)$/)?.[1]); )
    value = tokens[name]!.trim();
  // The mix space of a status tile is a token of its own.
  value = value.replace(
    /\bin var\((--[\w-]+)\)/,
    (_, name) => `in ${tokens[name]}`,
  );
  const [, tone, share] =
    value.match(
      /^color-mix\(\s*in oklab\s*,\s*(.+?)\s+([\d.]+%|var\(--[\w-]+\))\s*,\s*transparent\s*\)$/,
    ) ?? [];
  if (!tone) return resolveValue(value, tokens);
  return mixSrgb(resolveValue(tone, tokens), percent(share!, tokens), ground);
}

describe.each(MODES)("toast faces (%s)", (mode, tokens) => {
  for (const face of ["panel", "tint", "quiet"] as const) {
    for (const type of Object.keys(TOAST_TYPE_TONE)) {
      it(`${face} ${type}: text and description >= 4.5:1, icon >= 3:1 on the toast`, () => {
        const vars = faceVars(face);
        const ground = resolveValue(vars[`--${type}-bg`]!, tokens);
        const bg =
          face === "panel"
            ? overSurface(film(tokens["--au-elev-3-surface"]!), ground)
            : ground;
        const tile =
          face === "panel" ? onGround(vars[`--${type}-tile`]!, tokens, bg) : bg;
        const text = resolveValue(vars[`--${type}-text`]!, tokens);
        const desc = resolveValue(vars[`--${type}-desc`]!, tokens);
        const mark = resolveValue(vars[`--${type}-mark`]!, tokens);
        expect(
          wcag(text, bg),
          `${mode} ${face} ${type} text`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          wcag(desc, bg),
          `${mode} ${face} ${type} description`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          wcag(mark, tile),
          `${mode} ${face} ${type} icon`,
        ).toBeGreaterThanOrEqual(3);
      });
    }
  }
});
