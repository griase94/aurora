/**
 * The motion ladder is the only source of durations and curves in the kit's
 * motion files. A literal fallback beside a ladder name is dead code (the
 * ladder is always declared on :root) that drifts: one read
 * `var(--dur-base, 320ms)` while --dur-base was 240ms.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");

const motion = read("packages/svelte/src/lib/styles/motion.css");
const LADDER = [
  "--dur-instant",
  "--dur-fast",
  "--dur-base",
  "--dur-slow",
  "--dur-overlay",
];
const CURVES = [
  "--ease-out",
  "--ease-out-expo",
  "--ease-exit",
  "--ease-spring",
];

const FILES = [
  "packages/svelte/src/lib/styles/motion.css",
  "packages/svelte/src/lib/styles/rows-selection.css",
  "packages/svelte/src/lib/components/ui/overlay-motion/overlay-motion.css",
  "packages/svelte/src/lib/motion/flash.css",
  "packages/svelte/src/lib/motion/refuse.css",
  "packages/svelte/src/lib/components/ui/button/button.svelte",
];

const rung = (name: string): number => {
  const m = new RegExp(`${name}: (\\d+)ms;`).exec(motion);
  if (!m) throw new Error(`${name} is not a literal rung in motion.css`);
  return Number(m[1]);
};

describe("motion ladder", () => {
  it("the loop and the ambient rung sit past the ladder, in that order", () => {
    const overlay = rung("--dur-overlay");
    const loop = rung("--au-dur-loop");
    const ambient = rung("--au-dur-ambient");
    expect(loop).toBe(1400);
    expect(ambient).toBe(4000);
    expect(loop).toBeGreaterThan(overlay);
    expect(ambient).toBeGreaterThan(loop);
  });

  it("the five rungs rise", () => {
    const values = LADDER.map(rung);
    for (let i = 1; i < values.length; i++) {
      expect(values[i]).toBeGreaterThan(values[i - 1]!);
    }
  });

  it.each(FILES)("%s reads ladder names without literal fallbacks", (file) => {
    const src = read(file);
    const names = [...LADDER, ...CURVES]
      .map((n) => n.replace(/-/g, "\\-"))
      .join("|");
    // `var(--dur-fast, 120ms)` or `var(--ease-out,cubic-bezier(...))`
    expect(src).not.toMatch(new RegExp(`var\\((${names}),`));
  });

  it.each(FILES)(
    "%s has no private duration knob with a literal fallback",
    (file) => {
      const src = read(file);
      const literal = [...src.matchAll(/var\(--dur-[\w-]+,\s*(\d+)ms\)/g)].map(
        (m) => m[0],
      );
      // flash and refuse keep their own documented feedback timings
      const allowed = /--dur-(flash|flash-reduced|refuse-fade|refuse-shake)\b/;
      expect(literal.filter((l) => !allowed.test(l))).toEqual([]);
    },
  );

  /*
   * Raw timings in the CSS itself (a <style> block for .svelte): every
   * duration is a rung and every curve a ladder name. The exceptions are
   * named knobs, each with its reason; nothing else may hold a literal.
   */
  const KNOBS: Record<string, RegExp[]> = {
    // the ladder's own declarations, and the stagger step between list items
    "packages/svelte/src/lib/styles/motion.css": [
      /--dur-(instant|fast|base|slow|overlay): \d+ms;/g,
      /--au-dur-(loop|ambient): \d+ms;/g,
      /--stagger-step: \d+ms;/g,
      // the completion moment's bloom, the owner's pick as the design
      // review played it (between --dur-overlay and a focal entrance)
      /--done-moment(-mark)?-dur: 420ms;/g,
    ],
    // documented feedback timings with their own tokens (see the test above)
    "packages/svelte/src/lib/motion/flash.css": [
      /var\(--dur-flash(-reduced)?, \d+ms\)/g,
    ],
    "packages/svelte/src/lib/motion/refuse.css": [
      /var\(--dur-refuse-(fade|shake), \d+ms\)/g,
    ],
    // The charge choreography belongs to the Button (an owner decision): the 280ms
    // fill travel and the 560ms two-step spring keyframes are its knobs.
    "packages/svelte/src/lib/components/ui/button/button.svelte": [
      /transform 280ms var\(--ease-out\)/g,
      /btn-charge-spring 560ms linear/g,
    ],
  };
  it.each(FILES)(
    "%s: no raw ms or CSS easing keyword outside its named knobs",
    (file) => {
      let css = read(file);
      if (file.endsWith(".svelte")) css = css.slice(css.indexOf("<style"));
      css = css.replace(/\/\*[\s\S]*?\*\//g, "");
      for (const knob of KNOBS[file] ?? []) css = css.replace(knob, "");
      expect(css.match(/\b\d+ms\b/g) ?? [], `${file} durations`).toEqual([]);
      expect(
        css.match(/(?<![\w-])ease(-in|-out|-in-out)?(?![\w-])/g) ?? [],
        `${file} curves`,
      ).toEqual([]);
    },
  );

  it("the Button's class strings carry no Tailwind duration literal", () => {
    expect(
      read("packages/svelte/src/lib/components/ui/button/button.svelte"),
    ).not.toMatch(/(^|[\s":])duration-\d+/m);
  });

  it("every overlay duration token is a ladder rung", () => {
    const css = read(
      "packages/svelte/src/lib/components/ui/overlay-motion/overlay-motion.css",
    );
    const durs = [...css.matchAll(/(--dur-overlay-[\w-]+):\s*([^;]+);/g)];
    expect(durs.length).toBeGreaterThan(0);
    for (const [, name, value] of durs) {
      expect(value, name).toMatch(
        /^var\(--dur-(instant|fast|base|slow|overlay|spring)\)$/,
      );
    }
  });
});
