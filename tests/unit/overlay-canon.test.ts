/**
 * The overlay canon (I13 + Motion-Kanon): one scrim, one movement.
 *
 * Both rules exist because the drift was invisible to every other check. Six
 * hand-rolled backdrops and the Kit overlay each picked their own black alpha
 * (/10, /40, /50) — svelte-check, ESLint and the unit suite are all blind to a
 * class chain, and nobody notices that two modals dim the page differently
 * until they are opened back to back. Same for timing: dialog 100ms, sheet
 * 200ms `ease-in-out`, dropdown 100ms.
 *
 * So the rules get a 0-token guard (Lektion 9 „Lint vor Intelligenz") rather
 * than a paragraph in the guidelines nobody re-reads.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { OVERLAY_CURVES } from "@aurora/svelte/overlay-motion";
import { sourceDirs } from "./helpers/source-dirs";

const ROOT = process.cwd();
/** Aurora's components, since the move to packages/. */
const KIT = join(ROOT, "packages/svelte/src");

/**
 * A raw alpha-black/white fill on a full-viewport layer IS a scrim, whatever
 * it is called. `bg-ink-900/40` counted too — the tinted neutral was the
 * sheet's private answer to the same question.
 */
const RAW_SCRIM = /bg-(black|white|ink-900)\/\d+/;
const FULL_BLEED = /\bfixed\b[\s\S]*\binset-0\b|\binset-0\b[\s\S]*\bfixed\b/;

function classChains(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/class\s*=\s*"([^"]*)"/g)) out.push(m[1]!);
  for (const m of src.matchAll(/class\s*=\s*'([^']*)'/g)) out.push(m[1]!);
  for (const m of src.matchAll(/class\s*=\s*\{([\s\S]{0,900}?)\}/g))
    out.push(m[1]!);
  return out;
}

/** Full-bleed layers that fill themselves with a raw black/white alpha. */
export function offendingScrims(src: string): string[] {
  return [
    ...new Set(
      classChains(src).filter(
        (chain) => FULL_BLEED.test(chain) && RAW_SCRIM.test(chain),
      ),
    ),
  ];
}

function svelteFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const abs = join(dir, entry);
    if (statSync(abs).isDirectory()) out.push(...svelteFiles(abs));
    else if (entry.endsWith(".svelte")) out.push(abs);
  }
  return out;
}

describe("one KIT interlock", () => {
  /**
   * ConfirmCheck was the second KIT way to make a confirm hard to press: a
   * friction checkbox beside the typed phrase. Both of its consumers
   * (Festschreibung, the consequential Buchungs-Delete) now type instead, which
   * left the component with no callers — and dead Kit is worse than no Kit,
   * because the next agent finds it, assumes it is the sanctioned answer, and
   * builds a third confirm anatomy on top of it. Pre-launch the rule is delete,
   * not deprecate (Lead-Ruling 13.08).
   *
   * A hand can tick a box without a head; that is the whole argument, and it is
   * why the phrase won rather than the two coexisting.
   *
   * SCOPE, honestly: this guards the KIT. Two HAND-rolled interlocks are still
   * live and are open I3 items, not covered here —
   * `admin/customers/EditCustomerDialog.svelte` (an `archive-confirm-check`
   * checkbox gating the destructive button) and
   * `admin/projects/EditProjectDialog.svelte` (a `confirmDelete` arm-then-
   * confirm). Catching those needs a pattern guard, which is deliberately NOT
   * in this PR.
   */
  it("ConfirmCheck stays deleted", () => {
    expect(() =>
      statSync(
        join(KIT, "lib/components/ui/confirm-check/ConfirmCheck.svelte"),
      ),
    ).toThrow();
    const callers = sourceDirs(ROOT)
      .flatMap((d) => svelteFiles(d))
      .filter((abs) => /<ConfirmCheck\b/.test(readFileSync(abs, "utf-8")));
    expect(
      callers.map((abs) => relative(ROOT, abs)),
      "the Kit interlock is the typed phrase (ConfirmDialog typedConfirm) — a friction checkbox beside it is a second Kit mechanism for the same job",
    ).toEqual([]);
  });
});

describe("a dialog is never widened by its own content", () => {
  /**
   * `Dialog.Content` is a grid, and a grid item's default `min-width: auto`
   * lets the widest child size the track — which then beats `max-w-*`: the box
   * stays 460px while the children render 466px and paint straight through the
   * rounded edge. Found on the Pseudonymisierungs-Confirm, whose footer label
   * („Ja, unwiderruflich pseudonymisieren") has a 434px min-content — every
   * value on the right-hand ruler lost its last two characters. Nothing in the
   * suite could see it, because the markup was correct and only the TRACK was
   * wrong. So the class gets this 0-token guard, and the actual geometry gets
   * measured in tests/e2e/dsgvo-flow-g3.spec.ts.
   */
  it("Dialog.Content pins its column to the container", () => {
    const src = readFileSync(
      join(KIT, "lib/components/ui/dialog/dialog-content.svelte"),
      "utf-8",
    );
    expect(src).toContain("grid-cols-[minmax(0,1fr)]");
  });

  it("an open keyboard never stacks two bottom paddings under a footer", () => {
    // The keyboard padding is for a docked dialog without a footer only: a
    // footer adds its own, and both together left 40px of dead ground above
    // the iOS keyboard.
    const css = readFileSync(
      join(KIT, "lib/components/ui/dialog/dialog.css"),
      "utf-8",
    );
    expect(css).toContain(
      '[data-slot="dialog-content"][data-presentation="docked"][data-keyboard]:not(:has([data-slot="dialog-footer"])) {\n    padding-bottom: var(--dialog-pad);',
    );
    expect(css).not.toMatch(
      /\[data-presentation="docked"\]\[data-keyboard\] \{[^}]*padding-bottom/,
    );
  });

  it("the close X rides in a sticky anchor, so it never scrolls out of a tall dialog", () => {
    const src = readFileSync(
      join(KIT, "lib/components/ui/dialog/dialog-content.svelte"),
      "utf-8",
    );
    expect(src).toContain('data-slot="dialog-close-anchor"');
    expect(src).toContain("[.grid>&]:sticky");
  });

  it("the dialog footer wraps rather than running past the edge", () => {
    const css = readFileSync(
      join(KIT, "lib/components/ui/dialog/dialog.css"),
      "utf-8",
    );
    expect(css).toMatch(
      /\[data-slot="dialog-content"\] \[data-slot="dialog-footer"\] \{[^}]*flex-wrap: wrap;/,
    );
  });
});

describe("one scrim token, no hand-rolled backdrops", () => {
  const files = sourceDirs(ROOT).flatMap((d) => svelteFiles(d));

  it("no full-bleed layer fills itself with a raw black/white alpha", () => {
    const offenders = files.flatMap((abs) =>
      offendingScrims(readFileSync(abs, "utf-8")).map(
        (chain) => `${relative(ROOT, abs)}: ${chain.slice(0, 120)}`,
      ),
    );
    expect(
      offenders,
      "put `data-overlay-scrim` on it, the scrim of every modal (`bg-overlay-scrim` only for a viewer that shuts the page out): a private alpha is a second scrim system, and the Kit's own bg-black/10 measured 1.26:1 against the dialog it was separating",
    ).toEqual([]);
  });

  it("the scan reaches the tree and the detector fires in both directions", () => {
    expect(files.length).toBeGreaterThan(150);
    expect(
      offendingScrims('<div class="fixed inset-0 z-50 bg-black/40"></div>'),
    ).toHaveLength(1);
    expect(
      offendingScrims('<div class="bg-ink-900/40 fixed inset-0 z-50"></div>'),
    ).toHaveLength(1);
    // …and stays quiet on the sanctioned token and on non-overlay surfaces
    expect(
      offendingScrims('<div class="fixed inset-0 bg-overlay-scrim"></div>'),
    ).toEqual([]);
    expect(offendingScrims('<div class="bg-black/40 h-2 w-2"></div>')).toEqual(
      [],
    );
  });
});

/**
 * A hand-rolled dismiss: the file labels a control „Schließen" and never
 * mentions the Kit's. Coarse on purpose — the point is to notice the eighth
 * copy being born, not to parse markup.
 */
export function hasHandRolledClose(src: string): boolean {
  return (
    /aria-label\s*=\s*["']Schließen["']/.test(src) && !/<CloseButton/.test(src)
  );
}

describe("one close affordance, 44px", () => {
  it("nobody hand-rolls a dismiss button beside the Kit's", () => {
    const offenders = sourceDirs(ROOT)
      .flatMap((d) => svelteFiles(d))
      .filter(
        (abs) =>
          !relative(ROOT, abs).endsWith("ui/close-button/CloseButton.svelte"),
      )
      .filter((abs) => hasHandRolledClose(readFileSync(abs, "utf-8")))
      .map((abs) => relative(ROOT, abs));
    expect(
      offenders,
      "use <CloseButton /> — the seven copies ranged 28px to 36px, all under the 44px touch floor, and one drew the glyph as a text × sitting on the baseline",
    ).toEqual([]);
  });

  it("the detector fires on a copy and stays quiet on the Kit (self-test)", () => {
    expect(
      hasHandRolledClose(
        '<button aria-label="Schließen" class="size-9"><XIcon /></button>',
      ),
    ).toBe(true);
    expect(hasHandRolledClose("<CloseButton onclick={close} />")).toBe(false);
  });

  it("the Kit close button clears the 44px touch floor (32 drawn, hit area under touch)", async () => {
    const src = readFileSync(
      join(
        ROOT,
        "packages/svelte/src/lib/components/ui/close-button/CloseButton.svelte",
      ),
      "utf-8",
    );
    expect(src).toContain('size="icon-sm"');
    const { buttonVariants } = await import("@aurora/svelte/button");
    expect(buttonVariants({ size: "icon-sm" })).toContain("hit-area");
  }, 30_000);
});

describe("Motion canon: anchored overlays fade on the ladder, modal surfaces run the overlay contract", () => {
  it("the anchored overlays carry the canon: --dur-fast in on --ease-out-expo, --dur-instant out", () => {
    // Ladder rungs, not literals; leaving never takes longer than arriving.
    expect(OVERLAY_CURVES.anchoredIn).toMatchObject({
      dur: "--dur-fast",
      token: "--ease-out-expo",
    });
    expect(OVERLAY_CURVES.anchoredOut).toMatchObject({
      dur: "--dur-instant",
      token: "--ease-exit",
    });
    expect(OVERLAY_CURVES.anchoredOut.ms).toBeLessThan(
      OVERLAY_CURVES.anchoredIn.ms,
    );
    const motion = readFileSync(
      join(process.cwd(), "packages/svelte/src/lib/styles/motion.css"),
      "utf-8",
    );
    for (const c of [OVERLAY_CURVES.anchoredIn, OVERLAY_CURVES.anchoredOut])
      expect(motion).toContain(`${c.dur}: ${c.ms}ms;`);
  });

  it("every exit names --ease-exit: the anchored fade and the modal contract", () => {
    const css = (f: string) => readFileSync(join(process.cwd(), f), "utf-8");
    const overlay = css(
      "packages/svelte/src/lib/components/ui/overlay-motion/overlay-motion.css",
    );
    expect(overlay).toContain("--ease-overlay-exit: var(--ease-exit);");
    expect(
      overlay.match(/transition-timing-function: var\(--ease-exit\);/g)?.length,
    ).toBeGreaterThanOrEqual(2);
  });

  it("overlay docs state the ladder's numbers, not the old 200ms close or enter", () => {
    // The overlay timings moved onto the ladder: modal close 150ms,
    // anchored fade 150 / 90ms. Captions that still say 200ms are stale.
    const docs = [
      "packages/svelte/src/lib/components/ui/overlay-motion/index.ts",
      "packages/svelte/src/lib/components/ui/overlay-motion/OverlayMotion.mdx",
      "packages/svelte/src/lib/components/ui/overlay-motion/OverlayMotion.stories.svelte",
      "packages/svelte/src/lib/components/ui/dialog/dialog.mdx",
      "packages/svelte/src/lib/components/ui/dialog/dialog.stories.svelte",
      "packages/svelte/src/lib/components/ui/dialog/dialog-content.svelte",
      "packages/svelte/src/lib/components/ui/sheet/sheet-content.svelte",
    ];
    for (const f of docs) {
      const text = readFileSync(join(process.cwd(), f), "utf-8");
      expect(
        text.match(
          /(?:close|exit|enter)[^.\n]{0,40}\b200 ?ms|\b200 ?ms[^.\n]{0,20}(?:close|exit)/gi,
        ) ?? [],
        f,
      ).toEqual([]);
    }
  });

  it("the modal overlay contract closes faster than the spring opens", () => {
    expect(OVERLAY_CURVES.exit.ms).toBeLessThan(OVERLAY_CURVES.spring.ms);
  });

  /**
   * Each family names its own contract. The anchored ones (popover, dropdown)
   * compose the fade canon; the modal surfaces (dialog, sheet, and the
   * BottomSheet on top of Sheet) compose `overlayMotion` / the scrim motion,
   * whose one curve is the spring (the overshoot is gone).
   */
  it("every Kit overlay family consumes its contract instead of its own timing", () => {
    const families: Array<[string, string]> = [
      [
        "packages/svelte/src/lib/components/ui/dialog/dialog-content.svelte",
        "overlayMotion(",
      ],
      [
        "packages/svelte/src/lib/components/ui/dialog/dialog-overlay.svelte",
        "OVERLAY_SCRIM_MOTION",
      ],
      [
        "packages/svelte/src/lib/components/ui/sheet/sheet-content.svelte",
        "overlayMotion(",
      ],
      [
        "packages/svelte/src/lib/components/ui/sheet/sheet-overlay.svelte",
        "OVERLAY_SCRIM_MOTION",
      ],
      [
        "packages/svelte/src/lib/components/ui/popover/popover-surface.svelte",
        "OVERLAY_ANCHORED",
      ],
      [
        "packages/svelte/src/lib/components/ui/dropdown-menu/dropdown-menu-content.svelte",
        "OVERLAY_ANCHORED",
      ],
    ];
    for (const [rel, contract] of families) {
      const src = readFileSync(join(ROOT, rel), "utf-8");
      expect(src, `${rel}: must compose ${contract}`).toContain(contract);
      // ease-in-out starts slowly — on a surface the user just asked for that
      // reads as lag, so it is banned on overlays specifically.
      expect(src, `${rel}: ease-in-out is banned on overlays`).not.toMatch(
        /\bease-in-out\b/,
      );
    }
    // The modal surfaces run transitions; a tw-animate keyframe beside them
    // would move the surface twice and could not be interrupted.
    for (const rel of [
      "packages/svelte/src/lib/components/ui/dialog/dialog-content.svelte",
      "packages/svelte/src/lib/components/ui/sheet/sheet-content.svelte",
      "packages/svelte/src/lib/components/ui/bottom-sheet/BottomSheet.svelte",
    ]) {
      const src = readFileSync(join(ROOT, rel), "utf-8");
      expect(src, rel).not.toMatch(
        /\b(animate-in|animate-out|fade-in-0|zoom-in-95|slide-in-from-[a-z]+-\d+)\b/,
      );
    }
  });
});
