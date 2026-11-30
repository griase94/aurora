// @vitest-environment node
/**
 * The public Handbook speaks to a reader, not to the maintainer (an owner
 * ruling): outside `<KitMaintainer>` (which the public build
 * does not render), no page names the owner, a decision code, a PR
 * number or a campaign wave. State the rule and its reason; the decision
 * history belongs in `parameters.kit.history` or inside `<KitMaintainer>`.
 *
 * BASELINE is shrink-only: the hits each page still carries. A page that
 * gains a hit is red; a page that loses its last hit must leave the list.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  publicHits,
  publicPages,
  publicStories,
  REPO,
  storyHits,
  storyStrings,
} from "./helpers/public-voice";

/**
 * Hits per page today, MDX prose outside `<KitMaintainer>`/`<KitInternalOnly>`
 * and code fences. Shrink only. Each is a running sentence that needs a
 * rewrite in the page's own words, not a deletion.
 */
const BASELINE: Record<string, number> = {
  "packages/svelte/src/lib/components/ui/connection-status/ConnectionStatus.mdx": 2,
  "packages/svelte/src/lib/components/ui/date-field/DateField.mdx": 2,
  "packages/svelte/src/lib/components/ui/icon-swap/IconSwap.mdx": 1,
  "packages/svelte/src/lib/components/ui/inline-confirm/InlineConfirm.mdx": 1,
  "packages/svelte/src/lib/components/ui/money/money.mdx": 1,
  "packages/svelte/src/lib/components/ui/selection-bar/SelectionBar.mdx": 1,
  "packages/svelte/src/lib/components/ui/skeleton/Skeleton.mdx": 1,
  "packages/svelte/src/lib/components/ui/smart-field/SmartField.mdx": 1,
  "packages/svelte/src/lib/components/ui/status-pill/StatusPill.mdx": 1,
};

/**
 * Hits in the strings the header and the agent files print (`purpose`,
 * `whenToUse`, story descriptions, each Known gap's `what` and the Canon
 * table's guard text), "the app" included. Shrink only; each one is rewritten
 * in the page's own words.
 */
const STORY_BASELINE: Record<string, number> = {
  "apps/docs/src/lib/kit/patterns/EntryPage.stories.svelte": 1,
  "packages/svelte/src/lib/components/ui/entity-row/EntityList.stories.svelte": 1,
  "packages/svelte/src/lib/components/ui/icon-swap/IconSwap.stories.svelte": 1,
  "packages/svelte/src/lib/components/ui/label/label.stories.svelte": 1,
  "packages/svelte/src/lib/components/ui/money/money.stories.svelte": 1,
  "packages/svelte/src/lib/components/ui/selection-bar/SelectionBar.stories.svelte": 1,
  "packages/svelte/src/lib/components/ui/sonner/sonner.stories.svelte": 1,
};

describe("the public Handbook's voice", () => {
  const read = (f: string) => readFileSync(resolve(REPO, f), "utf8");
  const pages = publicPages();
  const stories = publicStories();
  const counts: Record<string, number> = {
    ...Object.fromEntries(pages.map((f) => [f, publicHits(read(f)).length])),
    ...Object.fromEntries(stories.map((f) => [f, storyHits(read(f)).length])),
  };
  const hitsOf = (f: string) =>
    f.endsWith(".mdx") ? publicHits(read(f)) : storyHits(read(f));
  const baseline: Record<string, number> = { ...BASELINE, ...STORY_BASELINE };

  it("finds the pages and the stories", () => {
    expect(pages.length).toBeGreaterThan(80);
    expect(stories.length).toBeGreaterThan(80);
  });

  it("no page says more maintainer jargon than its baseline", () => {
    const grown = [...pages, ...stories]
      .filter((f) => counts[f]! > (baseline[f] ?? 0))
      .map(
        (f) =>
          `${f}: ${counts[f]} (baseline ${baseline[f] ?? 0}): ${hitsOf(f).join(", ")}`,
      );
    expect(grown).toEqual([]);
  });

  it("the baseline only shrinks: a page below it lowers its number", () => {
    const stale = Object.entries(baseline)
      .filter(([f, n]) => (counts[f] ?? 0) < n)
      .map(([f, n]) => `${f}: ${counts[f] ?? 0}, baseline ${n}`);
    expect(stale).toEqual([]);
  });

  it("catches what it is for and leaves the maintainer block alone", () => {
    expect(
      publicHits("Alex's pick (studio B5-gated, #999) in wave 3"),
    ).toHaveLength(5);
    expect(
      publicHits("<KitMaintainer>\n\nAlex, #999\n\n</KitMaintainer>"),
    ).toEqual([]);
    expect(publicHits('A 44 px target, `size="cta"`.')).toEqual([]);
    // What the first guard missed: a bare plan code, a ticket code, a PR
    // number, the product's name.
    expect(publicHits("Pink stands in four places only (D4), B5.")).toEqual([
      "decision code: D4",
      "decision code: B5",
    ]);
    const tf = (id: string) => "KIT-" + id;
    const app = "northwind";
    expect(publicHits(`${tf("5")} and ${tf("1b")}, PR 5, ${app}`)).toEqual([
      `decision code: ${tf("5")}`,
      `decision code: ${tf("1b")}`,
      "PR number: PR 5",
      `product: ${app}`,
    ]);
    // A4 is a paper size, not a decision.
    expect(publicHits("An A4 sheet, 12 px")).toEqual([]);
  });

  it("reads the strings the header prints, and 'the app' there", () => {
    const text = `meta: {
      parameters: { kit: {
        purpose:
          "Trigger an action. The app's only button: a bare <Button>.",
        whenToUse: ["A save ${"(D" + "4)"}"],
      } },
    }`;
    expect(storyStrings(text)).toEqual([
      "Trigger an action. The app's only button: a bare <Button>.",
      "A save (D" + "4)",
    ]);
    expect(storyHits(text)).toEqual([
      "decision code: D4",
      "the app: The app's",
    ]);
  });
});
