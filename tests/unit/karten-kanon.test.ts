/**
 * Karten-Kanon guard: one card surface, one edge, one inset.
 *
 * Rules that only a grep can hold, because they regress silently:
 *
 *  - Dark behaviour belongs to the card BASE. Seven surfaces used to carry a
 *    local `dark:bg-card/40` + `dark:border-border/60`, which is why exactly
 *    one of six cards on /einstellungen was translucent at night. `--card`
 *    already has a dark value; a callsite override is a second opinion about
 *    the same token.
 *  - The `ring-1` card dialect is abolished, not deprecated: the Card component
 *    draws the canon's surface.
 *  - The canon's edge is an INSET RING (an owner decision), and a ring plus a
 *    border is a 2px double edge — so nothing may carry both.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { isHandbuchFile } from "./helpers/kit-source";
import { join, sep } from "node:path";
import { describe, expect, it } from "vitest";
import {
  hasBorderUtility,
  readStripped,
  stringLiterals,
} from "./helpers/source";
import { sourceDirs } from "./helpers/source-dirs";
import { CARD_SURFACE_LIFT } from "../../packages/svelte/src/lib/components/ui/card-class";

/** Aurora's package sources, where ui/ and the tokens went. */
const KIT = join(process.cwd(), "packages/svelte/src");
const TOKENS = join(process.cwd(), "packages/tokens/src");

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(svelte|ts|css)$/.test(entry) && !isHandbuchFile(full))
      out.push(full);
  }
  return out;
}

const FILES = sourceDirs(process.cwd()).flatMap((d) => walk(d));
const rel = (f: string) => f.slice(process.cwd().length + 1);

describe("Karten-Kanon", () => {
  it("has no local dark card overrides", () => {
    const offenders = FILES.filter(
      (f) =>
        !f.endsWith("card-class.ts") &&
        /dark:bg-card\/\d+|dark:border-border\/\d+/.test(
          readFileSync(f, "utf-8"),
        ),
    ).map(rel);
    expect(
      offenders,
      "dark behaviour lives in the card base — the token already differs per theme",
    ).toEqual([]);
  });

  it("the Card component wears the canon, not a dialect of its own", () => {
    const cardKit = FILES.filter(
      (f) =>
        f.includes(join("components", "ui", "card") + sep) &&
        f.endsWith("Card.svelte"),
    );
    expect(cardKit).toHaveLength(1);
    const src = readStripped(cardKit[0]!);
    // Worn by the root, not only imported.
    expect(src).toMatch(/class=\{cn\(\s*"au-card",\s*CARD_SURFACE,/);
    // The lift is written out for Tailwind; it is the canon's all the same.
    expect(src).toContain(`hover:${CARD_SURFACE_LIFT}`);
    expect(src).not.toMatch(/\bring-1\b|\bborder: 1px|shadow-elev-[134]\b/);
  });
});

describe("Karten-Kanon — Inset-Ring", () => {
  it("the canon carries the ring, not a border", () => {
    const src = readFileSync(
      join(KIT, "lib", "components", "ui", "card-class.ts"),
      "utf-8",
    );
    // The canon wears the ladder's own name (`shadow-elev-1`); the
    // old `--shadow-card-edge` is its deprecated alias.
    expect(src).toContain("shadow-elev-1");
    expect(src, "the card edge is an inset ring, not a border").not.toMatch(
      /CARD_SURFACE\s*=\s*"[^"]*\bborder\b/,
    );
  });

  it("the ring token composes with the shadow and inherits the dark values", () => {
    const css = readFileSync(join(TOKENS, "lib", "aurora.css"), "utf-8");
    // The card edge is the elevation ladder's first rung; the alias
    // stays until a cleanup release.
    expect(css).toContain("--shadow-card-edge: var(--au-elev-1);");
    expect(css.replace(/\s+/g, " ")).toContain(
      "--au-elev-1: var(--au-elev-1-lip), inset 0 0 0 1px var(--au-edge-hairline), var(--au-elev-1-surface), var(--au-elev-1-drop);",
    );
    // Declared ONCE, on the theme root: it resolves --hairline and the drop at
    // use time, so `.dark` needs no second copy that could drift.
    expect((css.match(/--shadow-card-edge:/g) ?? []).length).toBe(1);
    expect((css.match(/--elev-1:/g) ?? []).length).toBe(1);
  });

  it("nothing wears the ring AND a border (that is a 2px double edge)", () => {
    // Three attempts, three blind spots; the story belongs here because each
    // attempt LOOKED like coverage:
    //  1. First the regex wanted the border AFTER the shadow; a card that
    //     wrote `border … shadow-(--shadow-card-edge)` passed.
    //  2. Then it covered the raised rung only:
    //     "shadow-(--shadow-card-edge-lift)" does NOT contain the substring
    //     "shadow-(--shadow-card-edge)", the bracket breaks it.
    //  3. And last it read through a `class=` regex, which fails on the cn()
    //     compositions of the four kit overlays: on sheet-content.svelte it
    //     returned two hits of length 124 and 22, and the 600-character class
    //     string with the ring AND four data-[side=*]:border classes was in
    //     neither. The guard was green while the double edge it removes
    //     appeared NEW in exactly four places.
    // So now: every string literal of the source, without comments.
    const offenders: string[] = [];
    for (const file of FILES) {
      for (const cls of stringLiterals(readStripped(file))) {
        if (
          !/shadow-\(--shadow-card-edge(-lift)?\)|\bshadow-elev-[12]\b/.test(
            cls,
          )
        )
          continue;
        if (hasBorderUtility(cls)) {
          offenders.push(`${rel(file)}: "${cls.slice(0, 120)}…"`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe("the elevation ladder: ONE shadow family", () => {
  /**
   * Aurora's shadows are tinted violet and have night overrides; Tailwind's
   * neutral black has neither and is all but invisible on a night surface.
   * Where a floating surface wore a Tailwind shadow, the ring-1 really
   * carried the whole layer hierarchy, and in the night theme it fell flat.
   *
   * The ladder has TWO rungs, not three: `--shadow-card-edge` (a resting
   * card) and `--shadow-card-edge-lift` (an overlay: dropdown, popover,
   * sheet, dialog, the top-bar search, a cell popover, the iOS hint). A third
   * "dragged" step is deliberately NOT built: the BottomSheet wears no shadow
   * today, its grab affordances are the handle and the overshoot. A token
   * without a consumer calibrates the next agent wrong; this change deleted
   * six of them.
   */
  it("no Tailwind overlay shadows left in the sources", () => {
    const offenders: string[] = [];
    for (const file of FILES) {
      // readStripped, not readFileSync: otherwise the guard fires on the
      // prose that explains it, exactly the trap the motion guard below
      // once fell into.
      for (const m of readStripped(file).matchAll(
        // (?<!-): app.css maps --shadow-md … onto the ladder; a theme
        // declaration is not a class.
        /(?<!-)\bshadow-(md|lg|xl|2xl)\b/g,
      )) {
        offenders.push(`${rel(file)}: shadow-${m[1]}`);
      }
    }
    expect(
      offenders,
      "floating surfaces wear --shadow-card-edge-lift, not Tailwind's neutral",
    ).toEqual([]);
  });

  it("the overlay family stands on the ladder as a whole", () => {
    // Pinned by name, because a plain ban does not notice a surface that
    // loses its shadow entirely instead of migrating it.
    // Anchored overlays on --elev-3, modal surfaces on --elev-4.
    for (const [f, level] of [
      [
        join(
          "lib",
          "components",
          "ui",
          "dropdown-menu",
          "dropdown-menu-content.svelte",
        ),
        "shadow-elev-3",
      ],
      [
        join("lib", "components", "ui", "popover", "popover-content.svelte"),
        "shadow-elev-3",
      ],
      // The dialog and the sheet lift in their layered CSS, not by a
      // utility, so the dialog's fullscreen presentation can drop the
      // shadow and the sheet's bottom side can add its bleed.
      [
        join("lib", "components", "ui", "sheet", "sheet.css"),
        "box-shadow: var(--elev-4);",
      ],
      [
        join("lib", "components", "ui", "dialog", "dialog.css"),
        "box-shadow: var(--elev-4);",
      ],
    ] as const) {
      expect(
        readFileSync(join(KIT, f), "utf-8"),
        `${f} must stand on the elevation ladder`,
      ).toContain(level);
    }
  });
});

describe("motion", () => {
  /**
   * `transition: all` also animates what nobody meant to animate: width,
   * height, padding. The concrete damage before this guard: the button's
   * loading spinner visibly dragged its width along, and the md: height
   * change animated on a window resize.
   */
  it("no transition-all or transition: all in the sources", () => {
    const offenders: string[] = [];
    for (const file of FILES) {
      if (file.endsWith(".test.ts")) continue;
      const src = readStripped(file);
      if (/\btransition-all\b/.test(src))
        offenders.push(`${rel(file)}: transition-all`);
      if (/transition:\s*all\b/.test(src))
        offenders.push(`${rel(file)}: transition: all`);
    }
    expect(offenders, "transition properties are named, never all").toEqual([]);
  });
});

describe("card edge census", () => {
  // Files outside the canon that hand-write the card-edge shadow. `.test.ts`
  // is excluded because a test that ASSERTS the chain is not a violation of
  // it, and card-class.ts is the canon itself.
  const filesCarryingTheChain = FILES.filter(
    (f) =>
      !f.endsWith(".test.ts") &&
      !f.endsWith(join("ui", "card-class.ts")) &&
      readStripped(f).includes("shadow-(--shadow-card-edge)"),
  ).map(rel);

  it("the scan reaches the source tree and finds the canon", () => {
    // "No offenders" must never be able to mean "no files read": pin that the
    // walker sees a realistic tree AND that the canon itself carries the
    // literal the census looks for.
    expect(FILES.length).toBeGreaterThan(100);
    // The canon wears the ladder's own name; the census still counts
    // the deprecated alias outside it, which only ever shrinks.
    expect(
      readStripped(join(KIT, "lib", "components", "ui", "card-class.ts")),
    ).toContain("shadow-elev-1");
  });

  it("the card edge chain stays inside the canon and its measured callsites", () => {
    // A ceiling, not an allowlist. Measured on this branch: the literal
    // `shadow-(--shadow-card-edge)` appears 23 times across 19 .svelte files
    // outside card-class.ts. Several of those are pills and digit circles, not
    // cards; repainting them is a separate pool, not this guard's job. The number
    // only ever has to shrink — migrating a file to CARD_SURFACE keeps this
    // green, a 20th hand-written shadow does not.
    //
    // Accepted blind spot: migrating one file and adding another in the same
    // commit stays green. For a 20-person club that is the right price for a
    // guard with zero maintenance.
    expect(
      filesCarryingTheChain.length,
      `files outside the canon carrying the card edge:\n  ${filesCarryingTheChain.join("\n  ")}`,
    ).toBeLessThanOrEqual(19);
  });
});
