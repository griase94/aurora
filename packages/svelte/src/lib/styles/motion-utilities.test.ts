/**
 * Guards for packages/svelte/src/lib/styles/motion.css (fast lane: it reads the file off disk).
 *
 * - every animated utility carries its own prefers-reduced-motion branch,
 * - hit-area only grows the target under a coarse pointer,
 * - no pixel radius and no raw hex (a brand theme must be able to retune it),
 * - --ease-spring / --dur-spring are exactly springCss(SPRING_SHEET).
 *
 * Plus the enterOnce action the enter-stagger utility pairs with.
 */
import { describe, it, expect, afterEach } from "vitest";
import { globSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { springCss, SPRING_SHEET } from "../motion/spring";
import { enterOnce, resetEnterOnce } from "../motion/enter-once";
import { bloom } from "../motion/bloom";

// The repo root (this file sits in packages/svelte/src/lib/styles).
const ROOT = resolve(__dirname, "../../../../..");

const css = readFileSync(join(__dirname, "motion.css"), "utf8");
const code = css.replace(/\/\*[\s\S]*?\*\//g, "");

/** The body of `@utility <name> { … }`, brace-matched. */
function utility(name: string): string {
  const start = code.indexOf(`@utility ${name} {`);
  if (start < 0) return "";
  let depth = 0;
  for (let i = code.indexOf("{", start); i < code.length; i++) {
    if (code[i] === "{") depth++;
    else if (code[i] === "}" && --depth === 0) return code.slice(start, i + 1);
  }
  return "";
}

const utilities = [...code.matchAll(/@utility ([a-z-]+) \{/g)].map(
  (m) => m[1]!,
);

describe("motion.css", () => {
  it("declares the family's utilities", () => {
    expect(utilities.sort()).toEqual(
      [
        "bloom",
        "enter-stagger",
        "hit-area",
        "lift",
        "press-scale",
        "press-sink",
        "pressable",
      ].sort(),
    );
  });

  it.each(
    utilities.filter((u) =>
      /\b(animation(-name)?|transition(-property)?)\s*:/.test(utility(u)),
    ),
  )("%s has a prefers-reduced-motion branch", (name) => {
    expect(utility(name)).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });

  it("hit-area grows the target only where a coarse pointer exists", () => {
    const body = utility("hit-area");
    const coarse = body.indexOf("@media (any-pointer: coarse)");
    expect(coarse).toBeGreaterThan(-1);
    // the only ::after outside the coarse block is the .hit-debug overlay
    const outside = body.slice(0, coarse);
    expect(outside).not.toMatch(/::after/);
    expect(body).toMatch(/width: max\(100%, var\(--hit-min\)\)/);
  });

  it("press-scale scales only under no-preference and never a gated, disabled or popup trigger", () => {
    const body = utility("press-scale");
    // The scale lives inside the no-preference block, so reduced motion never
    // sees it (a separate `reduce` branch would lose on specificity).
    const np = body.indexOf("@media (prefers-reduced-motion: no-preference)");
    expect(np).toBeGreaterThan(-1);
    expect(body.slice(0, np)).not.toMatch(/scale:/);
    const sel = body.slice(body.indexOf("&:active"), body.indexOf("scale:"));
    for (const excluded of [
      ":disabled",
      '[aria-disabled="true"]',
      "[data-gate]",
      '[aria-haspopup]:not([aria-haspopup="false"])',
    ])
      expect(sel).toContain(excluded);
  });

  it.each(["hit-area", "bloom"])(
    "%s makes its host relative at zero specificity, so a position utility wins",
    (name) => {
      const body = utility(name);
      expect(body).toMatch(/:where\(&\) \{\s*position: relative;/);
      // and nowhere at full specificity
      expect(body.replace(/:where\(&\) \{[^}]*\}/g, "")).not.toMatch(
        /^\s*position: relative;/m,
      );
    },
  );

  it("press-sink: the reduced-motion branch zeroes --press-y, which the pressed translate reads", () => {
    const body = utility("press-sink");
    const rm = body.slice(
      body.indexOf("@media (prefers-reduced-motion: reduce)"),
    );
    expect(rm).toMatch(/--press-y: 0px/);
    expect(body).toMatch(/translate: 0 var\(--press-y\)/);
    // no literal distance that the branch could not reach
    expect(body).not.toMatch(/translate: 0 \d/);
  });

  it("pressable is press-sink with its own knobs, not a second press anatomy", () => {
    const body = utility("pressable");
    expect(body).toMatch(/@apply press-sink;/);
    // it only retunes: the lighter amount, the legacy tint alias, the landing
    expect(body).toMatch(
      /--_press-amount: var\(--pressable-amount, var\(--press-amount, 5%\)\)/,
    );
    expect(body).toMatch(/--_press-tint: var\(--pressable-tint\)/);
    expect(body).not.toMatch(
      /background(-image|-color)?:|transition|translate/,
    );
    // the private knobs never leak into a nested press-sink
    for (const prop of ["--_press-amount", "--_press-tint", "--_rest-dur"]) {
      expect(code).toMatch(
        new RegExp(`@property ${prop} \\{[^}]*inherits: false`),
      );
    }
  });

  it("press-sink presses relative to the host: a state layer, never a new background-color", () => {
    const body = utility("press-sink");
    expect(body).not.toMatch(/background-color:\s*var/);
    expect(body).toMatch(
      /--press-layer: var\(\s*--_press-tint,\s*var\(\s*--press-tint,\s*color-mix\(\s*in oklch,\s*currentColor var\(--_press-amount, var\(--press-amount, 8%\)\)/,
    );
    // the layer is painted at zero specificity; the pressed branch only
    // recolours it, so it can never replace a host's own image fill
    const where = body.match(/:where\(&\) \{([^}]*)\}/)?.[1] ?? "";
    expect(where).toMatch(
      /linear-gradient\(var\(--press-layer\), var\(--press-layer\)\),\s*var\(--press-under, none\)/,
    );
    expect(body.replace(/:where\(&\) \{[^}]*\}/, "")).not.toMatch(
      /background(-image)?:/,
    );
  });

  /**
   * The declarations a utility makes on the host itself, at class
   * specificity: everything outside a nested block (:where, states, media).
   */
  function topLevel(body: string): string {
    const inner = body.slice(body.indexOf("{") + 1, body.lastIndexOf("}"));
    let depth = 0;
    let out = "";
    for (const ch of inner) {
      if (ch === "{") depth++;
      if (depth === 0) out += ch;
      if (ch === "}" && --depth === 0) out += ";";
    }
    // drop the selectors that opened the (now removed) nested blocks
    return out
      .split(";")
      .filter((d) => /^\s*[-a-z]+\s*:/.test(d) && !/[&@]/.test(d))
      .join(";");
  }

  it.each(["press-sink", "pressable", "lift", "hit-area", "enter-stagger"])(
    "%s sets no transition, animation or position at class specificity (the host's own utilities win)",
    (name) => {
      expect(topLevel(utility(name))).not.toMatch(
        /\b(transition|animation)(-[a-z]+)?\s*:|\bposition\s*:/,
      );
    },
  );

  it("topLevel sees class-specificity declarations (self-test against bloom, which must beat the stagger)", () => {
    expect(topLevel(utility("bloom"))).toMatch(/animation-name: aurora-bloom/);
    expect(
      topLevel(
        "@utility x { transition-property: color; :where(&) { position: relative; } }",
      ),
    ).toMatch(/transition-property/);
    expect(
      topLevel("@utility x { :where(&) { transition-property: color; } }"),
    ).toBe("");
  });

  it("the base transitions live in :where, so transition-colors on the host survives", () => {
    for (const name of ["press-sink", "lift"]) {
      const where = utility(name).match(/:where\(&\) \{([^}]*)\}/)?.[1] ?? "";
      expect(where, name).toMatch(/transition-property:/);
      expect(where, name).toMatch(/transition-duration:/);
    }
  });

  it("enter-stagger's entrance sits at zero specificity, so a bloom child keeps its own animation", () => {
    const body = utility("enter-stagger");
    const reset = body.slice(body.indexOf("& > * {"));
    const resetBlock = reset.slice(0, reset.indexOf("}"));
    expect(resetBlock).not.toMatch(/animation/);
    expect(body).toMatch(
      /:where\(&\) > \* \{[^}]*animation-name: aurora-enter/,
    );
    // bloom plays now even on a staggered child (no inherited slot delay)
    expect(utility("bloom")).toMatch(/animation-delay: 0s/);
  });

  it("lift and pressable rest at lift's timing through a private, non-inherited knob", () => {
    expect(utility("lift")).toMatch(
      /--_rest-dur: var\(--dur-lift, var\(--dur-fast\)\)/,
    );
    const where =
      utility("press-sink").match(/:where\(&\) \{([^}]*)\}/)?.[1] ?? "";
    expect(where).toMatch(
      /transition-duration: var\(--_rest-dur, var\(--dur-fast\)\)/,
    );
    const outside = utility("press-sink").replace(/:where\(&\) \{[^}]*\}/, "");
    // outside :where only the pressed branch retimes (the press itself)
    expect(outside.match(/transition-duration:/g)?.length).toBe(1);
    expect(outside).toMatch(
      /transition-duration: var\(--dur-press, var\(--dur-instant\)\)/,
    );
  });

  it("lift and reduced motion: the hover branch reaches translate", () => {
    const body = utility("lift");
    const rm = body.slice(
      body.indexOf("@media (prefers-reduced-motion: reduce)"),
    );
    expect(rm).toMatch(/translate: none/);
    expect(body).toMatch(/--chevron-nudge: 2px/);
  });

  it("enter-stagger resets the slot per child and never inherits it into a nested container", () => {
    const body = utility("enter-stagger");
    const first = body.indexOf("& > * {");
    const nth = body.indexOf("& > :nth-child(2)");
    expect(first).toBeGreaterThan(-1);
    expect(body.slice(first, nth)).toMatch(/--stagger-i: 0;/);
    for (const prop of ["--stagger-i", "--stagger-index"]) {
      expect(code).toMatch(
        new RegExp(`@property ${prop} \\{[^}]*inherits: false`),
      );
    }
    expect(body).toMatch(/var\(--stagger-index, var\(--stagger-i, 0\)\)/);
    expect(code).not.toMatch(/var\(--i\b/);
  });

  it("composes no colour or animation on :root (a themed island must not inherit :root's values)", () => {
    const root = code.slice(
      code.indexOf(":root {"),
      code.indexOf("}", code.indexOf(":root {")),
    );
    expect(root).not.toMatch(
      /color-mix|var\(--(foreground|card|sev-|c-elev|dur-base)/,
    );
    expect(root).not.toMatch(
      /--(bloom|bloom-glow|press-surface|card-press|flash-[a-z]+|dur-enter):/,
    );
    // bloom reads its own duration at the element
    expect(utility("bloom")).toMatch(
      /animation-duration: var\(--dur-bloom, var\(--dur-slow\)\)/,
    );
  });

  it("uses no pixel radius and no raw hex colour", () => {
    expect(code).not.toMatch(/rounded-\[\d+px\]/);
    expect(code).not.toMatch(/border-radius:\s*\d+px/);
    expect(code).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it("reads every duration and easing in a utility through a token", () => {
    const bodies = utilities.map(utility).join("\n");
    const timing = [
      ...bodies.matchAll(
        /(transition-(?:duration|timing-function)|animation(?:-duration|-timing-function)?):\s*([^;]+);/g,
      ),
    ];
    expect(timing.length).toBeGreaterThan(5);
    for (const [, prop, value] of timing) {
      if (value === "none") continue;
      expect(value!.replace(/\s+/g, ""), prop).toMatch(/^var\(--/);
    }
  });

  it("--ease-spring and --dur-spring equal springCss(SPRING_SHEET), the one spring", () => {
    const { easing, ms } = springCss(SPRING_SHEET);
    // prettier wraps the stops one per line; compare with whitespace squeezed
    const flat = code
      .replace(/\s+/g, " ")
      .replace(/\( /g, "(")
      .replace(/,? \)/g, ")");
    expect(flat).toContain(`--ease-spring: ${easing};`);
    expect(code).toContain(`--dur-overlay: ${ms}ms;`);
    expect(code).toContain("--dur-spring: var(--dur-overlay);");
  });
});

describe("the motion ladder", () => {
  // Aurora's document base: the kit's reduce branch. (An application's own
  // stylesheet is read by tests/unit/motion-utilities.app.test.ts.)
  const base = readFileSync(join(__dirname, "base.css"), "utf8").replace(
    /\/\*[\s\S]*?\*\//g,
    "",
  );
  const reduceBlocks = [
    ...base.matchAll(/@media \(prefers-reduced-motion: reduce\)\s*\{/g),
  ].map((m) => {
    let depth = 0;
    let i = m.index! + m[0].length - 1;
    const start = i;
    for (; i < base.length; i++) {
      if (base[i] === "{") depth++;
      else if (base[i] === "}" && --depth === 0) break;
    }
    return base.slice(start, i);
  });

  it("declares the five durations and three curves on :root", () => {
    for (const [name, value] of [
      ["--dur-instant", "90ms"],
      ["--dur-fast", "150ms"],
      ["--dur-base", "240ms"],
      ["--dur-slow", "320ms"],
      ["--dur-overlay", "380ms"],
      ["--ease-out", "cubic-bezier(0.2, 0, 0, 1)"],
      ["--ease-out-expo", "cubic-bezier(0.16, 1, 0.3, 1)"],
      ["--ease-exit", "cubic-bezier(0.4, 0, 1, 1)"],
    ]) {
      expect(code).toContain(`${name}: ${value};`);
    }
  });

  it("base.css has no global transition or animation kill under reduce", () => {
    expect(reduceBlocks.length).toBeGreaterThan(0);
    for (const b of reduceBlocks) {
      expect(b).not.toMatch(/transition-duration:[^;]*!important/);
      expect(b).not.toMatch(/animation-duration:[^;]*!important/);
      expect(b).not.toMatch(/(^|[\s{,])\*\s*,\s*\*::before/);
    }
  });

  it("base.css and motion.css carry no legacy transition token, fade keyframe or overshoot curve", () => {
    // The kit's half of what an application's stylesheet is also held to
    // (tests/unit/motion-utilities.app.test.ts reads src/app.css).
    for (const sheet of [base, code]) {
      expect(sheet).not.toMatch(/--transition-(base|slow):/);
      expect(sheet).not.toMatch(/@keyframes (fade-in|slide-up|slide-down)\b/);
      expect(sheet).not.toContain("cubic-bezier(0.34, 1.3, 0.64, 1)");
    }
  });

  it("no kit file writes a tw-animate-css class, so no reduce rule is owed for one", () => {
    // The core dropped tw-animate-css: an `animate-in` or `fade-in` class
    // left behind would generate nothing and open its surface without motion.
    // So are class strings kept in .ts/.js constants (the kit's *-class.ts
    // modules), which reach the markup the same way. Tests and specs
    // name the classes to forbid them, so they stay out. (The application's
    // own files: tests/unit/motion-utilities.app.test.ts.)
    const files = globSync(["packages/*/src/**/*.{svelte,ts,js}"], {
      cwd: ROOT,
    }).filter(
      (f) =>
        !/\.(stories|showcase|demo)\.svelte$/.test(f) &&
        !/\.(test|spec)\.[jt]s$/.test(f) &&
        !f.endsWith(".d.ts"),
    );
    expect(files).toContain(
      "packages/svelte/src/lib/components/ui/hero-field/hero-field-class.ts",
    );
    expect(files).not.toContain(
      "packages/svelte/src/lib/styles/motion-utilities.test.ts",
    );
    const writers = files.filter((f) =>
      /\b(animate-in|animate-out|fade-in-\d+|zoom-in-\d+|slide-in-from-[a-z]+)\b/.test(
        readFileSync(join(ROOT, f), "utf8"),
      ),
    );
    expect(writers).toEqual([]);
    expect(base).not.toContain("--tw-enter-translate-y");
  });

  it("a spinner under reduce breathes instead of turning", () => {
    const reduce = reduceBlocks.join("\n");
    expect(reduce).toMatch(/\.animate-spin \{\s*animation: au-reduce-breathe/);
  });
});

describe("enterOnce", () => {
  afterEach(() => resetEnterOnce());

  it("plays the first time and marks every later mount as entered", () => {
    const first = document.createElement("section");
    enterOnce(first, "landing");
    expect(first.getAttribute("data-once")).toBe("landing");
    expect(first.hasAttribute("data-entered")).toBe(false);

    const again = document.createElement("section");
    enterOnce(again, "landing");
    expect(again.hasAttribute("data-entered")).toBe(true);
  });

  it("lets an entrance that started before hydration finish instead of snapping it", () => {
    enterOnce(document.createElement("section"), "hydrate");
    const ssr = document.createElement("section");
    Object.defineProperty(ssr, "getAnimations", {
      value: () => [{ playState: "running", currentTime: 120 }],
    });
    enterOnce(ssr, "hydrate");
    expect(ssr.hasAttribute("data-entered")).toBe(false);

    const fresh = document.createElement("section");
    Object.defineProperty(fresh, "getAnimations", {
      value: () => [{ playState: "running", currentTime: 0 }],
    });
    enterOnce(fresh, "hydrate");
    expect(fresh.hasAttribute("data-entered")).toBe(true);
  });

  it("keys are independent, and reset forgets them", () => {
    enterOnce(document.createElement("div"), "a");
    const b = document.createElement("div");
    enterOnce(b, "b");
    expect(b.hasAttribute("data-entered")).toBe(false);
    resetEnterOnce();
    const a2 = document.createElement("div");
    enterOnce(a2, "a");
    expect(a2.hasAttribute("data-entered")).toBe(false);
  });
});

describe("bloom action (replay contract: a counter)", () => {
  it("0 is quiet, a mount above 0 plays once, every increase restarts", () => {
    const node = document.createElement("div");
    const flushes: number[] = [];
    Object.defineProperty(node, "offsetWidth", {
      get: () => (flushes.push(node.classList.contains("bloom") ? 1 : 0), 0),
    });
    const action = bloom(node, 0);
    expect(node.classList.contains("bloom")).toBe(false);
    action.update(1);
    expect(node.classList.contains("bloom")).toBe(true);
    action.update(1);
    expect(flushes).toEqual([0]); // unchanged count: no restart
    action.update(2);
    // the class was off while the style flushed, then back on
    expect(flushes).toEqual([0, 0]);
    expect(node.classList.contains("bloom")).toBe(true);
    action.update(0);
    expect(node.classList.contains("bloom")).toBe(false);
    action.destroy();
  });
});
