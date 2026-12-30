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
import type { ComponentProps } from "svelte";
import { describe, it, expect, afterEach, vi } from "vitest";
import Harness from "./StickyActionBar.test.svelte";

/** The gutter and the free room of the page's column, on both sides. */
const COLUMN =
  "px-[calc(var(--au-page-room-start,0px)_+_max(var(--au-page-pad,1rem),var(--au-app-shell-safe-start,0px))_-_var(--_pinned-edge,0px))_calc(var(--au-page-room-end,0px)_+_max(var(--au-page-pad,1rem),var(--au-app-shell-safe-end,0px))_-_var(--_pinned-edge,0px))]";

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

  it("starts beside the sidebar instead of hiding when desktop='inset'", () => {
    const classes = barClasses(
      render(Harness, { props: { desktop: "inset" as const } }).container,
    );
    expect(classes).toContain("md:bottom-0");
    // Where a shell names its edge the box starts there and the width cancels
    // out; without one the content clears the app's own sidebar.
    for (const [at, width] of [
      ["md", "--sidebar-w-collapsed"],
      ["lg", "--sidebar-w"],
    ])
      expect(classes.split(" ")).toContain(
        `${at}:ps-[calc(var(--au-app-shell-inset-start,calc(var(${width})+1px))_-_var(--au-app-shell-inset-start,0px)_+_var(--au-page-room-start,0px)_+_max(var(--au-page-pad,1rem),var(--au-app-shell-safe-start,0px))_-_var(--_pinned-edge,0px))]`,
      );
    expect(classes, "inset means visible on desktop").not.toContain(
      "md:hidden",
    );
  });

  it("starts where a shell's navigation ends in every mode, below md too", () => {
    for (const desktop of ["hidden", "inset", "static"] as const) {
      const classes = barClasses(
        render(Harness, { props: { desktop } }).container,
      ).split(" ");
      expect(classes, desktop).toContain(
        "start-[var(--au-app-shell-inset-start,0px)]",
      );
      expect(classes, "the page column's edges").toContain(COLUMN);
      cleanup();
    }
  });

  it("a caller's px-* replaces the column's edges, but not the start of a bar pinned from md", () => {
    const { container } = render(Harness, {
      props: { class: "px-6", desktop: "inset" },
    });
    const classes = barClasses(container).split(" ");
    expect(classes).toContain("px-6");
    expect(classes).not.toContain(COLUMN);
    expect(classes.filter((c) => c.startsWith("md:ps-["))).toHaveLength(1);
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

  it("leaves its content as it is without `actions`", () => {
    const { container } = render(Harness, { props: {} });
    const bar = container.querySelector('[data-slot="sticky-action-bar"]')!;
    expect(bar.firstElementChild?.tagName).toBe("BUTTON");
    expect(bar.querySelector('[data-slot="sticky-action-bar-row"]')).toBeNull();
  });

  it("puts what stands beside the actions before them, and no empty place for it", () => {
    const parts = (slots: "actions" | "both") =>
      [
        ...render(Harness, { props: { slots } }).container.querySelectorAll(
          '[data-slot="sticky-action-bar-row"] > *',
        ),
      ].map((el) => [el.getAttribute("data-slot"), el.textContent?.trim()]);
    expect(parts("both")).toEqual([
      ["sticky-action-bar-note", "3 selected"],
      ["sticky-action-bar-actions", "Save"],
    ]);
    expect(parts("actions")).toEqual([["sticky-action-bar-actions", "Save"]]);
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

describe("ui/sticky-action-bar: where `static` leaves the foot", () => {
  const LATER = ["@45rem", "@60rem", "@64rem"] as const;
  type Props = ComponentProps<typeof Harness>;
  const spacer = '[data-slot="sticky-action-bar-reserve"]';

  /** The class lists of the bar and its spacer (null: no spacer). */
  function classesOf(props: Props) {
    const { container } = render(Harness, { props: { reserve: true, ...props } });
    const out = {
      bar: barClasses(container).split(" "),
      reserve: container.querySelector(spacer)?.className.split(" ") ?? null,
    };
    cleanup();
    return out;
  }

  it("holds the plain `static`, class for class", () => {
    const was =
      "fixed end-0 start-[var(--au-app-shell-inset-start,0px)] print:start-0 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom,0px))] z-40 " +
      "chrome-pinned pinned-fade-above " +
      COLUMN +
      " pt-3 [&_[data-button-size]]:[overflow-wrap:anywhere] " +
      "pb-[calc(0.75rem+var(--fab-overhang))] data-keyboard:bottom-(--kb-inset) data-keyboard:pb-3 " +
      "md:static md:z-auto md:p-0 md:[--_pinned-edge:0px] md:[--au-pinned-fill:transparent]";
    for (const props of [{}, { staticFrom: "md" }] as Props[]) {
      const { bar, reserve } = classesOf({ desktop: "static", ...props });
      expect(bar.join(" ")).toBe(was);
      expect(reserve).toEqual(["shrink-0", "print:hidden", "md:hidden"]);
    }
  });

  for (const from of LATER)
    it(`${from}: pinned like inset from md, in the flow from ${from}, the spacer with it`, () => {
      const { bar, reserve } = classesOf({ desktop: "static", staticFrom: from });
      const inset = classesOf({ desktop: "inset" }).bar;
      const at = `@[${from.slice(1)}]`;
      const undone = ["static", "z-auto", "p-0", "[--_pinned-edge:0px]", "[--au-pinned-fill:transparent]"];
      expect(bar).toEqual([...inset, ...undone.map((c) => `${at}:${c}`)]);
      expect(reserve).toEqual(["shrink-0", "print:hidden", `${at}:hidden`]);
    });

  it("leaves a border of the caller alone, pinned or in the flow", () => {
    for (const desktop of ["hidden", "inset", "static"] as const) {
      const { bar } = classesOf({ desktop, class: "border-t" });
      expect(bar).toContain("border-t");
      expect(bar.filter((c) => c.includes("border")), desktop).toEqual(["border-t"]);
    }
  });

  it("inFlow wins over staticFrom, either way", () => {
    for (const staticFrom of [undefined, "md", ...LATER] as const) {
      const flows = classesOf({ desktop: "static", staticFrom, inFlow: true });
      expect(flows.bar, "a plain row at every width").toEqual([
        "[&_[data-button-size]]:[overflow-wrap:anywhere]",
      ]);
      expect(flows.reserve).toBeNull();
      expect(
        classesOf({ desktop: "static", staticFrom, inFlow: false }),
        "pinned at every width",
      ).toEqual(classesOf({ desktop: "inset" }));
    }
  });

  it("a hidden bar's spacer still goes at md, an inset one's stays", () => {
    expect(classesOf({}).reserve).toContain("md:hidden");
    expect(classesOf({ desktop: "inset" }).reserve).toEqual([
      "shrink-0",
      "print:hidden",
    ]);
  });

  it("ignores both without desktop='static', and says so once in development", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      for (const desktop of ["hidden", "inset"] as const) {
        const plain = classesOf({ desktop });
        const set = { desktop, staticFrom: "@64rem", inFlow: true } as const;
        expect(classesOf(set)).toEqual(plain);
        expect(classesOf(set)).toEqual(plain);
      }
      const said = warn.mock.calls.map(([m]) => String(m));
      expect(said).toHaveLength(4);
      for (const prop of ["staticFrom", "inFlow"])
        for (const desktop of ["hidden", "inset"])
          expect(
            said.filter((m) => m.includes(`\`${prop}\``) && m.includes(`desktop="${desktop}"`)),
          ).toHaveLength(1);
      classesOf({ desktop: "static", staticFrom: "@64rem", inFlow: true });
      expect(warn).toHaveBeenCalledTimes(4);
    } finally {
      warn.mockRestore();
    }
  });
});
