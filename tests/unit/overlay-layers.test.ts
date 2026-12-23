/**
 * One layer ladder for the kit: sticky bars 40, overlays 50, toasts 60, read
 * from `--au-sticky-layer`, `--au-overlay-layer` and `--au-toast-layer`
 * (ui/overlay/overlay.css). No other z-index literal of 40 or more is allowed
 * under ui/**: a class `z-50` or `z-[60]`, or a CSS `z-index: 50`.
 *
 * BASELINE lists the literals that predate the ladder, per file and count.
 * It only shrinks: a file that moves to the tokens must leave it, and the
 * test fails until its line is gone.
 */
import { describe, expect, it } from "vitest";
import { globSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const REPO = resolve(__dirname, "..", "..");
const UI = join(REPO, "packages/svelte/src/lib/components/ui");

/** Where the ladder itself is defined. */
const TOKEN_DEFINITIONS = new Set(["overlay/overlay.css"]);

/**
 * Today's offenders, as found when the ladder landed: each moves to a layer
 * token when its own family is reworked.
 */
const BASELINE: Record<string, number> = {
  // the overlays themselves, moved by the Dialog, Sheet, Popover and menu work
  "popover/popover-content.svelte": 1,
  "dropdown-menu/dropdown-menu-content.svelte": 1,
  // an in-flow listbox above its field
  "list-query/SearchField.svelte": 1,
  // the sticky bar (its step on the ladder is 40)
  "sticky-action-bar/StickyActionBar.svelte": 1,
  // a refusal mark that sits on the toast step today
  "smart-field/refusable.css": 1,
  // a docs frame's inner edge in a story
  "sticky-action-bar/StickyActionBar.stories.svelte": 1,
};

/** A class `z-50`, `z-[60]` (any variant prefix) or a CSS `z-index: 50`. */
const LITERAL = /(?:^|[^\w-])z-\[?(\d+)\]?(?![\w-])|z-index\s*:\s*(\d+)/g;

function literalsAt40(text: string): number {
  let n = 0;
  for (const m of text.matchAll(LITERAL)) if (Number(m[1] ?? m[2]) >= 40) n++;
  return n;
}

function scan(): Record<string, number> {
  const found: Record<string, number> = {};
  for (const file of globSync("**/*.{svelte,ts,js,css}", { cwd: UI })) {
    if (/\.test\.|\.spec\./.test(file) || TOKEN_DEFINITIONS.has(file)) continue;
    const n = literalsAt40(readFileSync(join(UI, file), "utf8"));
    if (n) found[file] = n;
  }
  return found;
}

describe("the overlay layer ladder", () => {
  it("finds literals the way the guard means them", () => {
    expect(literalsAt40('class="fixed z-50"')).toBe(1);
    expect(literalsAt40('class="after:z-[60]"')).toBe(1);
    expect(literalsAt40("z-index: 40;")).toBe(1);
    expect(literalsAt40('class="z-10 relative z-[1]"')).toBe(0);
    expect(literalsAt40("z-index: var(--au-overlay-layer);")).toBe(0);
    expect(literalsAt40('class="max-z-50x"')).toBe(0);
  });

  it("allows no z-index literal of 40 or more outside the baseline", () => {
    const found = scan();
    const grown = Object.entries(found)
      .filter(([file, n]) => n > (BASELINE[file] ?? 0))
      .map(
        ([file, n]) =>
          `${relative(REPO, join(UI, file))}: ${n} (allowed ${BASELINE[file] ?? 0})`,
      );
    expect(
      grown,
      "use var(--au-sticky-layer|--au-overlay-layer|--au-toast-layer)",
    ).toEqual([]);
  });

  it("keeps the baseline shrink-only: a fixed file leaves it", () => {
    const found = scan();
    const stale = Object.entries(BASELINE)
      .filter(([file, n]) => (found[file] ?? 0) < n)
      .map(([file]) => `${file}: lower or delete its baseline line`);
    expect(stale).toEqual([]);
  });

  it("defines the ladder in the overlay entry's CSS", () => {
    const css = readFileSync(join(UI, "overlay/overlay.css"), "utf8");
    expect(css).toMatch(/--au-sticky-layer:\s*40;/);
    expect(css).toMatch(/--au-overlay-layer:\s*50;/);
    expect(css).toMatch(/--au-toast-layer:\s*60;/);
    expect(css).toMatch(/--au-overlay-scrim-blur:/);
  });

  it("takes the scrim from the brand's --au-scrim in both themes, and lifts no page", () => {
    const css = readFileSync(join(UI, "overlay/overlay.css"), "utf8");
    expect(css).toMatch(
      /\[data-overlay-scrim\] \{[^}]*background: var\(--au-overlay-scrim, color-mix\(in oklab, var\(--au-scrim\) 55%, transparent\)\);/,
    );
    // No theme block names a colour of its own: Dark once mixed in light ink.
    expect(css).not.toMatch(/--au-overlay-scrim:/);
    expect(css).not.toMatch(/brightness\((?!var)/);
  });
});
