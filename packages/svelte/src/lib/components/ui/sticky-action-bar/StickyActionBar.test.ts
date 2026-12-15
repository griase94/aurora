/**
 * StickyActionBar — the shell tokens have to survive the merge, not the file.
 *
 * The honest limit first: happy-dom computes no layout, so this file asserts
 * the RENDERED class attribute — the result of `cn()` — and never a pixel.
 *
 * That is still strictly more than the existing coverage.
 * tests/unit/shell-geometrie.test.ts searches the component's SOURCE TEXT for
 * `var(--fab-overhang)`, which stays green when the token survives only in a
 * comment while the padding has become a literal. Reading the attribute off
 * the element cannot be fooled that way — the inversion in this lane's PR body
 * is exactly that pair: one file changed, shell-geometrie green, this file red.
 *
 * What this file deliberately does NOT claim: that a caller cannot override the
 * geometry. `className` is merged last on purpose (shadcn convention) and the
 * three real callers pass layout-neutral classes. Pinning that down would be an
 * API decision, and this is a proof PR.
 */
import { render, cleanup } from "@testing-library/svelte";
import { describe, it, expect, afterEach } from "vitest";
import Harness from "./StickyActionBar.test.svelte";

afterEach(() => cleanup());

function barClasses(container: HTMLElement): string {
  return container.querySelector<HTMLElement>(
    '[data-slot="sticky-action-bar"]',
  )!.className;
}

describe("ui/sticky-action-bar — shell tokens and desktop modes", () => {
  it("renders the tab-bar offset and the FAB clearance as tokens", () => {
    const { container } = render(Harness, { props: {} });
    const classes = barClasses(container);
    expect(classes, "the bar sits on top of the tab bar").toContain(
      "var(--tabbar-h)",
    );
    expect(classes, "and pays the FAB clearance in bottom padding").toContain(
      "var(--fab-overhang)",
    );
  });

  it("hides on desktop by default", () => {
    const classes = barClasses(render(Harness, { props: {} }).container);
    expect(classes).toContain("md:hidden");
    expect(classes).not.toContain("md:bottom-0");
  });

  it("clears the sidebar instead of hiding when desktop='inset'", () => {
    const classes = barClasses(
      render(Harness, { props: { desktop: "inset" as const } }).container,
    );
    expect(classes).toContain("md:bottom-0");
    expect(classes).toContain("md:ps-[calc(var(--sidebar-w-collapsed)+1px+1rem)]");
    expect(classes).toContain("lg:ps-[calc(var(--sidebar-w)+1px+1rem)]");
    expect(classes, "inset means visible on desktop").not.toContain(
      "md:hidden",
    );
  });

  it("marks the slot and passes a testid through", () => {
    const { container } = render(Harness, {
      props: { testId: "bericht-actions" },
    });
    const bar = container.querySelector<HTMLElement>(
      '[data-slot="sticky-action-bar"]',
    )!;
    expect(bar).toBeTruthy();
    expect(bar.getAttribute("data-testid")).toBe("bericht-actions");
  });

  it("is pinned chrome: opaque, no blur, no line, no shadow, the fade above", () => {
    for (const desktop of ["hidden", "inset"] as const) {
      const classes = barClasses(
        render(Harness, { props: { desktop } }).container,
      );
      expect(classes).toContain("chrome-pinned");
      expect(classes).toContain("pinned-fade-above");
      expect(classes).not.toMatch(/backdrop-blur|color-mix|shadow-elev|border-hairline/);
      cleanup();
    }
  });
});
