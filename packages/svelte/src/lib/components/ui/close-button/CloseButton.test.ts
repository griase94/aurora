/**
 * CloseButton: the one dismiss affordance, measured at the merge.
 *
 * 32px drawn (a square of its own), 44px to the touch through the Button's
 * `hit-area` under a coarse pointer, placed by CLOSE_PLACEMENT. The test pins
 * the rendered outcome of the class merge with a caller's placement classes.
 */
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import { describe, it, expect, afterEach, vi, beforeAll, afterAll } from "vitest";
import CloseButton, { closeSize } from "./CloseButton.svelte";
import {
  AURORA_CONTEXT_KEY,
  createAuroraContext,
  setAuroraFallback,
  type MessagePack,
} from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(() => cleanup());

/** The rendered class list of the one button this component draws. */
function renderedClasses(container: HTMLElement): string {
  return container.querySelector("button")!.className;
}

describe("ui/close-button — label and hit area", () => {
  it("labels itself, and lets the caller override the label", () => {
    const { container } = render(CloseButton);
    expect(container.querySelector("button")!.getAttribute("aria-label")).toBe(
      "Schließen",
    );

    cleanup();
    const withLabel = render(CloseButton, {
      props: { label: "Beleg schließen" },
    });
    expect(
      withLabel.container.querySelector("button")!.getAttribute("aria-label"),
    ).toBe("Beleg schließen");
  });

  it("speaks common.close; the deprecated overlay.close still wins where given", () => {
    const withPack = (messages: MessagePack) =>
      new Map([[AURORA_CONTEXT_KEY, createAuroraContext({ messages })]]);
    const name = (c: HTMLElement) => c.querySelector("button")!.getAttribute("aria-label");

    expect(name(render(CloseButton, { context: withPack({ common: { close: "Dismiss" } }) }).container)).toBe(
      "Dismiss",
    );
    cleanup();
    const alias = withPack({ common: { close: "Dismiss" }, overlay: { close: "Shut" } });
    expect(name(render(CloseButton, { context: alias }).container)).toBe("Shut");
    cleanup();
    const own = render(CloseButton, {
      props: { messages: { close: "Put away" } },
      context: withPack({ common: { close: "Dismiss" } }),
    });
    expect(name(own.container)).toBe("Put away");
  });

  it("draws 32px and keeps the 44px hit area after the merge with a placement", async () => {
    const { CLOSE_PLACEMENT } = await import("./CloseButton.svelte");
    const { container } = render(CloseButton, { props: { class: CLOSE_PLACEMENT } });
    const classes = renderedClasses(container);
    expect(classes).toContain("size-8");
    // The hit area grows the target to --hit-min (44px) under a coarse pointer.
    expect(classes).toContain("hit-area");
    // The caller's placement is additive and wins over the hit area's relative.
    for (const c of CLOSE_PLACEMENT.split(" ")) expect(classes).toContain(c);
    expect(container.querySelector("button")!.getAttribute("data-button-size")).toBe("sm");
  });

  it("carries exactly one accessible name", () => {
    const { container } = render(CloseButton);
    // getByRole throws on zero and on more than one match, which IS the
    // assertion: the glyph must not contribute a second name beside the label.
    expect(screen.getByRole("button", { name: "Schließen" })).toBeTruthy();
    // The rendered outcome, not the component's line. Measured: deleting
    // `aria-hidden="true"` from CloseButton.svelte does NOT turn this red,
    // because @lucide/svelte adds it itself for an icon with no a11y prop.
    // So the attribute in our file is belt-and-braces, and this line pins what
    // the accessibility tree sees rather than how it got there.
    expect(container.querySelector("svg")!.getAttribute("aria-hidden")).toBe(
      "true",
    );
  });

  it("passes rest props through to the button", () => {
    // Both shapes exist at real call sites: Dialog.Content passes `disabled`
    // while it is not dismissible, EntryFormShell passes `onclick`.
    const onclick = vi.fn();
    const { container } = render(CloseButton, { props: { onclick } });
    fireEvent.click(container.querySelector("button")!);
    expect(onclick).toHaveBeenCalledTimes(1);

    cleanup();
    const disabled = render(CloseButton, { props: { disabled: true } });
    expect(disabled.container.querySelector("button")!.disabled).toBe(true);
  });
});

describe("ui/close-button — size ladder", () => {
  it("draws xl as lg and routes the hit area through --au-hit-min", () => {
    const { container } = render(CloseButton, { props: { size: "xl" } });
    const classes = renderedClasses(container);
    expect(classes).toContain("size-10");
    expect(classes).toContain("[--hit-min:var(--au-hit-min,44px)]");
    expect(closeSize("xl").box).toBe("size-10");
    expect(closeSize(undefined).box).toBe("size-8");
    expect(closeSize("sm").box).toBe("size-6");
  });
});

describe("ui/close-button — deprecated props still map", () => {
  it("maps the old Button icon sizes by drawn size and warns", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const [old, now] of [
      ["icon-sm", "md"],
      ["icon", "lg"],
      ["icon-lg", "lg"],
    ] as const) {
      // Not in the type any more (C-SIZE-1); still mapped at run time.
      const { container } = render(CloseButton, { props: { size: old as never } });
      const button = container.querySelector("button")!;
      expect(button.dataset.closeSize).toBe(now);
      expect(button.className).toContain(closeSize(now).box);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining(`size="${old}" is deprecated`));
      cleanup();
    }
    warn.mockRestore();
  });

  it("ignores `variant` with a warning: always the ghost X", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { container } = render(CloseButton, { props: { variant: "critical" } });
    const button = container.querySelector("button")!;
    expect(button.getAttribute("data-variant")).toBe("ghost");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("CloseButton `variant` is deprecated"));
    warn.mockRestore();
  });
});

describe("ui/close-button — the square", () => {
  it.each(["sm", "md", "lg"] as const)("%s is its own square, with the icon press value", (size) => {
    const { container } = render(CloseButton, { props: { size } });
    const classes = renderedClasses(container).split(/\s+/);
    expect(classes).toContain(closeSize(size).box);
    expect(classes).toContain("p-0");
    expect(classes).toContain("[--press-scale:var(--press-scale-icon)]");
    expect(classes.filter((c) => /^(h-|px-|size-control)/.test(c))).toEqual([]);
  });
});

describe("ui/close-button — corner and off ink", () => {
  it("takes the inner radius at sm and md, the control radius at lg", () => {
    for (const [size, inner] of [["sm", true], ["md", true], ["lg", false], ["xl", false]] as const) {
      const { container } = render(CloseButton, { props: { size } });
      const classes = renderedClasses(container).split(/\s+/);
      expect(classes.filter((c) => /^rounded-/.test(c)), size).toEqual([inner ? "rounded-inner" : "rounded-control"]);
      cleanup();
    }
  });

  it("is ink-500 while off, like every other button", () => {
    const { container } = render(CloseButton, { props: { "aria-disabled": true } });
    expect(renderedClasses(container)).toContain("aria-disabled:text-ink-500");
    expect(renderedClasses(container)).not.toContain("ink-300");
  });
});
