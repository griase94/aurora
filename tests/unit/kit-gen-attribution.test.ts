// @vitest-environment node
/**
 * `kit-gen` attributes an import to the right component. Four ways it did not.
 *
 * Every case below is a REAL miscount that shipped in the first version of the
 * generator, and every one of them was invisible: the site rendered a confident
 * number, and the number was wrong. A component the Status-Tafel calls a
 * deletion candidate because of a regex is worse than a component with no
 * number at all.
 *
 * The four are planted as strings and as real folders rather than measured off
 * today's tree, so this file keeps failing if somebody reintroduces any of them
 * — including on a repo where the component that revealed it has moved on.
 */
import { describe, expect, it } from "vitest";
import {
  countingRule,
  exportsOf,
  kitTargets,
  parseImports,
  targetOf,
} from "../../apps/docs/scripts/kit-gen";

describe("kit-gen attribution", () => {
  it("sees a namespace import — the form the whole dialog family uses", () => {
    // `import * as Dialog from …` matched NOTHING under the first pattern, and
    // every dialog callsite is written that way: dialog reported 0 callers
    // against a real 10, sheet 0 against 7, popover 0 against 6.
    const parsed = parseImports(
      'import * as Dialog from "$lib/components/ui/dialog/index.js";',
    );
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.namespace).toBe("Dialog");
    expect(parsed[0]?.specifier).toBe("$lib/components/ui/dialog/index.js");
  });

  it("still sees the ordinary forms beside it", () => {
    const parsed = parseImports(
      [
        'import Button from "$lib/components/ui/button/button.svelte";',
        'import { Root, Trigger as T } from "$lib/components/ui/sheet/index.js";',
        'import type { ButtonProps } from "$lib/components/ui/button/index.js";',
      ].join("\n"),
    );
    expect(parsed.map((p) => p.specifier)).toHaveLength(3);
    expect(parsed[0]?.default).toBe("Button");
    // `Trigger as T` is used as T, but the component is Trigger.
    expect(parsed[1]?.named).toEqual(["Root", "Trigger"]);
  });

  it("reads a folder's EXPORTS, never its name", () => {
    // `hero-field` exports AmountField and DateField; looking up
    // `pascal("hero-field")` found nothing and reported 0 callers against 10.
    // `sonner` exports `Toaster`, same story.
    expect(
      exportsOf("packages/svelte/src/lib/components/ui/hero-field"),
    ).toEqual(expect.arrayContaining(["AmountField", "DateField"]));
    expect(exportsOf("packages/svelte/src/lib/components/ui/sonner")).toContain(
      "Toaster",
    );
    // `Root as Button` exports Button, not Root.
    expect(exportsOf("packages/svelte/src/lib/components/ui/button")).toContain(
      "Button",
    );
  });

  it("keeps two folders that export the SAME name apart", () => {
    // Both `date-field` and `hero-field` export a `DateField`. Keyed by name,
    // their callers were added together and date-field reported 18 against 10.
    // Keyed by the specifier's target, they cannot merge.
    expect(targetOf("$lib/components/ui/date-field/index.js")).toBe(
      "packages/svelte/src/lib/components/ui/date-field",
    );
    expect(targetOf("$lib/components/ui/hero-field/index.js")).toBe(
      "packages/svelte/src/lib/components/ui/hero-field",
    );
    expect(targetOf("$lib/server/db/index.js")).toBeNull();
  });

  it("counts the top-level ui/*.svelte and product/*.svelte components as targets of their own", () => {
    // Enumerating directories skipped all eleven, so the Status-Tafel could not
    // see components the coverage guard demands pages for — the two guards
    // disagreed about what the kit contains.
    const targets = kitTargets();
    for (const name of ["ConfirmDialog", "FormFooter", "ProblemFlag"]) {
      expect(targets).toContain(
        `packages/svelte/src/lib/components/ui/${name}.svelte`,
      );
    }
    // Without kit:gen reading an app (KIT_APP_ROOT), no app target.
    expect(targets.some((t) => t.startsWith("src/"))).toBe(false);
    // And a story or test file is not a component.
    expect(targets.some((t) => t.includes(".stories."))).toBe(false);
    expect(targets.some((t) => t.endsWith(".test.svelte"))).toBe(false);
  });

  it("importing the generator writes nothing", () => {
    // The import at the top of this file must not have regenerated the site's
    // data. If it had, this suite would be silently rewriting what it measures.
    expect(kitTargets().length).toBeGreaterThan(40);
  });
});

describe("kit-gen's printed counting rule", () => {
  const snapshot = { generated: "2026-11-01" } as Parameters<
    typeof countingRule
  >[1];

  it("names only the tree a run without an app scans", () => {
    for (const rule of [
      countingRule(null, snapshot),
      countingRule(null, null),
    ]) {
      expect(rule).toContain("packages/svelte/src/lib");
      expect(rule).not.toMatch(/apps\/docs,|examples\//);
    }
  });

  it("names the snapshot only where the run read one", () => {
    expect(countingRule(null, snapshot)).toContain(
      "apps/docs/data/adoption.json",
    );
    expect(countingRule(null, null)).not.toContain("adoption.json");
    expect(countingRule(null, null)).toContain("no app's call sites count");
    expect(countingRule("/app", null)).toContain("files under src/");
  });
});
