/**
 * The pins for TOOLBAR_CONTROL / TOOLBAR_BUTTON, moved here with the constants
 * themselves.
 *
 * They used to live in `list-toolbar.test.ts`, beside the tests for the
 * `<ListToolbar>` COMPONENT. That component is scheduled for deletion once
 * every list head has moved to the new one (PR B), and its test file goes with
 * it — which would have taken the geometry pins along, silently, on a PR whose
 * subject is "delete a component nobody renders any more". The constants
 * outlive it, so their guard has to as well.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { buttonVariants } from "../button/index.js";
import { TOOLBAR_CONTROL, TOOLBAR_BUTTON } from "./toolbar-class.js";
import * as listToolbarIndex from "./index.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

describe("toolbar-class — one control scale", () => {
  it("every exported geometry is 44px on mobile and 40px from md", () => {
    // …including the Kit row button the row's primary action wears
    // wears: the toolbar scale and the row geometry have to agree
    // or the row breaks.
    for (const cls of [
      TOOLBAR_CONTROL,
      TOOLBAR_BUTTON,
    ]) {
      // A height, or the Button's minimum height (it wraps at 200 % text).
      expect(cls).toMatch(/(^|\s)(min-)?h-11(\s|$)/);
      expect(cls).toMatch(/(^|\s)md:(min-)?h-10(\s|$)/);
      // One corner: the control radius, as the role or its 10px literal.
      expect(cls).toMatch(/rounded-(\[10px\]|control)(\s|$)/);
    }
  });

  it("pins the EFFECTIVE height at md — a min-height without an md variant wins", () => {
    // The bug this pins: `min-h-11` (44px) has no md counterpart, so it
    // outranked `md:h-10` (40px) and every CTA rendered 44px at desktop, 4px
    // taller than the controls beside it. A height class alone is not enough —
    // whatever sets a min-height at the mobile size must release it at md.
    for (const cls of [
      TOOLBAR_CONTROL,
      TOOLBAR_BUTTON,
    ]) {
      if (/\bmin-h-11\b/.test(cls)) {
        expect(cls, `"${cls}" raises min-height at md`).toMatch(
          /\bmd:min-h-10\b/,
        );
      }
    }
  });

  it("the Kit Button a row's primary action wears takes the row height from the scope", () => {
    // The Button no longer carries the 44/40 pair itself: at size md it
    // rides `--au-control-md`, which CONTROL_ROW_SCOPE re-points to the
    // row height (44 on touch, 40 from md). A fixed height here would
    // break the row again, so pin the token and the absence of one.
    const cls = buttonVariants({ size: "md" });
    expect(cls).toMatch(/(^|\s)min-h-control-md(\s|$)/);
    expect(cls).not.toMatch(/(^|\s)(md:)?(min-)?h-1[01](\s|$)/);
  });

  it("the list head's old icon-toolbar squares keep the row height, 40px on a fine pointer", () => {
    // ListHead, SortButton and ToolbarOverflow still pass `size="icon-toolbar"`.
    // On main that square was 44 on a phone and 40 from md, the row step; the
    // alias keeps it by re-pointing the md token to the row token on itself.
    for (const variant of ["ghost", "outline"] as const) {
      const cls = buttonVariants({ variant, size: "icon-toolbar" });
      expect(cls).toMatch(/(^|\s)size-control-md(\s|$)/);
      expect(cls).toContain("[--au-control-h-md:var(--au-control-h-row)]");
    }
  });

  it("uses the md breakpoint, never lg", () => {
    for (const cls of [TOOLBAR_CONTROL, TOOLBAR_BUTTON]) {
      expect(cls).not.toMatch(/\blg:h-/);
    }
  });

  it("the typed control wears the field edge; the button keeps the hairline", () => {
    // TOOLBAR_CONTROL is the Topbar search, the list search and the FilterBar
    // fields: a field whose boundary must reach 3:1 (WCAG 1.4.11). It kept the
    // 1.13:1 hairline after FIELD_CLASS moved.
    expect(TOOLBAR_CONTROL).toContain("border-field-edge");
    expect(TOOLBAR_CONTROL).toContain(
      "enabled:hover:not-aria-invalid:border-field-edge-hover",
    );
    expect(TOOLBAR_CONTROL).not.toContain("border-hairline");
    // The button's edge is the field edge at half strength: visible on
    // the card, a step quieter than a field.
    expect(TOOLBAR_BUTTON).toContain("border-[color-mix(in_oklab,var(--field-edge)_50%,transparent)]");
    expect(TOOLBAR_BUTTON).not.toContain("border-hairline");
    expect(TOOLBAR_BUTTON).not.toContain("border-field-edge ");
  });

  it("both focus with the focus-ring outline, never a box-shadow ring", () => {
    for (const cls of [TOOLBAR_CONTROL, TOOLBAR_BUTTON]) {
      expect(cls).toContain("focus-visible:focus-ring");
      expect(cls).not.toMatch(/focus-visible:(ring-|outline-none)/);
    }
  });

  it("stays reachable through the barrel every caller imports from", () => {
    // Eight callsites outside this folder — the Topbar search field, four route
    // pages, FilterBar, control-height-canon — import from `index.js`, not from
    // this file. Moving the constants out of ListToolbar.svelte without keeping
    // that path alive is a typecheck failure in files this PR never opened, so
    // the barrel is part of the contract, not an implementation detail.
    expect(listToolbarIndex.TOOLBAR_CONTROL).toBe(TOOLBAR_CONTROL);
    expect(listToolbarIndex.TOOLBAR_BUTTON).toBe(TOOLBAR_BUTTON);
  });
});
