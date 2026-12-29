/**
 * Responsive-visibility guard.
 *
 * Tailwind's `hidden` and `inline-flex` are BOTH display utilities of equal
 * specificity, so `class="inline-flex hidden md:inline-flex"` is decided by
 * stylesheet order, not by what the author meant — and `inline-flex` wins.
 * That bit twice in this PR: the CSV export and the "Neu erfassen" trigger both
 * stayed visible on a phone, where the spec puts them in the filter sheet and
 * on the ⊕ tab respectively.
 *
 * The rule: to hide something that a shared class already gives a display, use
 * the `max-md:` variant (variants sort after base utilities). This test reads
 * the sources so a future "hidden md:…" next to a TOOLBAR_* class fails here
 * rather than on someone's phone.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { TOOLBAR_CONTROL, TOOLBAR_BUTTON } from "@aurora/svelte/list-toolbar";

describe("responsive visibility of toolbar affordances", () => {
  it("a tiered ACTION is hidden by a variant on a bare wrapper", () => {
    // The tier classes go on a WRAPPER with no display utility of its own:
    // `TOOLBAR_BUTTON` sets `inline-flex`, and a bare `hidden` beside it loses.
    // (The application's CSV export is the case, in
    // responsive-visibility.app.test.ts.)
    const actions = readFileSync(
      resolve(
        __dirname,
        "..",
        "..",
        "packages/svelte/src/lib/components/ui/list-toolbar/ToolbarActions.svelte",
      ),
      "utf8",
    );
    expect(actions).toContain("rowInlineClass(action.inlineFrom)");
    expect(actions).not.toMatch(/class=\{\[TOOLBAR_BUTTON[^}]*hidden/);
  });

  it("no toolbar geometry class carries a display utility that a `hidden` could fight", () => {
    // Read the CONSTANT, not the file it happens to live in. This used to
    // regex `TOOLBAR_CONTROL =\s*'…'` out of ListToolbar.svelte's source with a
    // `?? ""` fallback — so moving the declaration into `toolbar-class.ts`
    // would have left the assertion measuring an empty string and
    // passing for the wrong reason, on a PR that never opened this file.
    // Importing it means the guard cannot be relocated out from under itself.
    expect(TOOLBAR_CONTROL).not.toMatch(/\b(inline-)?flex\b/);
    // Its counterpart really does set a display — which is exactly why callers
    // must hide it with `max-md:hidden` rather than a bare `hidden`. Without
    // this half, the test above would also pass on a TOOLBAR_BUTTON that had
    // quietly lost its `inline-flex`.
    expect(TOOLBAR_BUTTON).toMatch(/\binline-flex\b/);
  });
});
