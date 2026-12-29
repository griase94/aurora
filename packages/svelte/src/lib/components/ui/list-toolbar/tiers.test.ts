/**
 * Tier guards for the list head's action budget.
 *
 * The one invariant worth a test here is not „lg maps to max-lg:hidden" but
 * the COMPLEMENT: an action is inline or in the menu at every width, never
 * both and never neither. Two separate lists of classes would pass a
 * per-branch test and still drift; this asserts the pair.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Wallet from "@lucide/svelte/icons/wallet";
import {
  inlineClass,
  menuClass,
  hasOverflowAt,
  overflowClass,
  overflowCount,
  overflowDotClass,
  overflowLabel,
  markingActions,
  rowInlineClass,
  type ActionTier,
  type ToolbarAction,
} from "./tiers.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

const TIERS: ActionTier[] = ["md", "lg", "xl", "never"];

function action(
  id: string,
  inlineFrom: ActionTier,
  count?: number,
): ToolbarAction {
  return { id, label: id, icon: Wallet, inlineFrom, count };
}

/**
 * Does a Tailwind visibility class hide its element at a given width?
 *
 * The three forms in play are `hidden` (always), `max-lg:hidden` /
 * `max-xl:hidden` (below the breakpoint) and `lg:hidden` / `xl:hidden` (from
 * the breakpoint up). Modelling them here rather than eyeballing the strings
 * is what lets the complement assertion below be a real one.
 */
function hiddenAt(cls: string, width: "base" | "md" | "lg" | "xl"): boolean {
  if (cls === "") return false;
  if (cls === "hidden") return true;
  const order = { base: 0, md: 1, lg: 2, xl: 3 } as const;
  const m = /^(max-)?(md|lg|xl):hidden$/.exec(cls);
  if (!m) throw new Error(`unmodelled visibility class: ${cls}`);
  const bp = m[2] as "md" | "lg" | "xl";
  return m[1] ? order[width] < order[bp] : order[width] >= order[bp];
}

describe("action tiers", () => {
  it("inline and menu classes are exact complements at every width", () => {
    for (const tier of TIERS) {
      for (const width of ["base", "md", "lg", "xl"] as const) {
        const inlineHidden = hiddenAt(inlineClass(tier), width);
        const menuHidden = hiddenAt(menuClass(tier), width);
        expect(
          inlineHidden,
          `${tier} @${width}: inline and menu must not agree`,
        ).not.toBe(menuHidden);
      }
    }
  });

  it("hides an inline action below its own tier and shows it from it", () => {
    expect(hiddenAt(inlineClass("lg"), "base")).toBe(true);
    expect(hiddenAt(inlineClass("lg"), "lg")).toBe(false);
    expect(hiddenAt(inlineClass("xl"), "lg")).toBe(true);
    expect(hiddenAt(inlineClass("xl"), "xl")).toBe(false);
    expect(hiddenAt(inlineClass("never"), "xl")).toBe(true);
  });

  it("uses `max-*` variants rather than a bare `hidden` for the two real tiers", () => {
    // A bare `hidden` beside TOOLBAR_BUTTON's `inline-flex` is decided by
    // stylesheet order, not by intent (responsive-visibility.test.ts). Only
    // 'never' may use it, because it has no counterpart to lose against.
    expect(inlineClass("lg")).toBe("max-lg:hidden");
    expect(inlineClass("xl")).toBe("max-xl:hidden");
    expect(inlineClass("never")).toBe("hidden");
  });
});

describe("the exported pair and the head's own row", () => {
  // An app that builds its own row takes both, and its menu is portalled out of
  // any head: a head's width in one of them would show an action twice.
  it("asks the window at every tier, whatever stands around it", () => {
    for (const tier of TIERS)
      for (const cls of [inlineClass(tier), menuClass(tier)])
        expect(cls, tier).not.toContain("@");
  });

  it("adds the head's width to `md` in the head's row, and to nothing else", () => {
    expect(rowInlineClass("md")).toBe(
      `${inlineClass("md")} @min-[34rem]/list:block`,
    );
    for (const tier of ["lg", "xl", "never"] as const)
      expect(rowInlineClass(tier)).toBe(inlineClass(tier));
  });
});

describe("overflow menu", () => {
  it("reports what is folded away at each width", () => {
    const actions = [action("tuer", "lg"), action("csv", "xl")];
    expect(hasOverflowAt(actions, "base")).toBe(true);
    expect(hasOverflowAt(actions, "lg")).toBe(true); // csv is still folded
    expect(hasOverflowAt(actions, "xl")).toBe(false); // both inline
  });

  it("keeps a 'never' action folded at every width", () => {
    const actions = [action("auswaehlen", "never")];
    expect(hasOverflowAt(actions, "xl")).toBe(true);
    expect(overflowClass(actions)).toBe("");
  });

  it("renders no trigger for an empty action list", () => {
    expect(overflowClass([])).toBeNull();
    expect(overflowDotClass([])).toBeNull();
  });

  it("hides the trigger exactly where the menu would be empty", () => {
    for (const actions of [
      [action("a", "lg")],
      [action("a", "lg"), action("b", "xl")],
      [action("a", "xl"), action("b", "never")],
      [action("a", "md")],
      [action("a", "md"), action("b", "lg")],
    ]) {
      const cls = overflowClass(actions);
      expect(cls).not.toBeNull();
      for (const width of ["base", "md", "lg", "xl"] as const) {
        expect(
          hiddenAt(cls!, width),
          `trigger @${width} for ${actions.map((a) => a.inlineFrom).join("+")}`,
        ).toBe(!hasOverflowAt(actions, width));
      }
    }
  });
});

describe("overflow counter", () => {
  it("names what the trigger's figure counts", () => {
    const actions = [action("Werkstatt", "lg", 2), action("CSV", "xl")];
    expect(overflowLabel("Weitere Aktionen — Ausgaben", actions)).toBe(
      "Weitere Aktionen — Ausgaben (Werkstatt: 2)",
    );
    expect(overflowLabel("Weitere Aktionen", [action("CSV", "xl")])).toBe(
      "Weitere Aktionen",
    );
  });

  it("sums the pools the menu holds", () => {
    expect(overflowCount([action("tuer", "lg", 2), action("csv", "xl")])).toBe(
      2,
    );
    expect(overflowCount([action("csv", "xl")])).toBe(0);
  });

  it("raises the dot only where the counted action is folded away", () => {
    // The Werkstatt door is inline from lg and carries its own badge there —
    // a dot on ⋯ at 1280 would claim the same „2" twice in one row.
    const tuer = [action("tuer", "lg", 2), action("csv", "xl")];
    expect(overflowDotClass(tuer)).toBe("lg:hidden");
    expect(hiddenAt(overflowDotClass(tuer)!, "lg")).toBe(true);
    expect(hiddenAt(overflowDotClass(tuer)!, "base")).toBe(false);
  });

  it("raises no dot when nothing folded away carries a number", () => {
    expect(
      overflowDotClass([action("csv", "xl"), action("pick", "never")]),
    ).toBeNull();
  });

  it("raises no dot for a standing pool (`marksOverflow: false`) at any width", () => {
    // Erinnern's 1.701 is high most of the year: a mark that is always on
    // says nothing (tf2 finish review). The name still carries the count.
    const pool = [{ ...action("remind", "md", 1701), marksOverflow: false }];
    expect(overflowDotClass(pool)).toBeNull();
    expect(markingActions(pool)).toEqual([]);
    expect(overflowLabel("Weitere Aktionen", pool, "de-DE")).toContain("1.701");
    expect(overflowLabel("More actions", pool)).toContain("1,701");
    // A queue beside it still marks.
    const both = [...pool, action("tuer", "lg", 2)];
    expect(markingActions(both).map((a) => a.id)).toEqual(["tuer"]);
  });
});
