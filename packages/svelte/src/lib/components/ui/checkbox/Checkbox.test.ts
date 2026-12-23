/**
 * Checkbox — the Aurora selection checkbox (sr-only native input + styled
 * surrogate box). Asserts native semantics survive the surrogate: role,
 * checked reflection, click→toggle→onchange, the disabled gate, data-testid
 * forwarding, and the aria-label wrapper for label-less (icon-only) use.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import { Checkbox } from "./index.js";

afterEach(() => cleanup());

describe("Checkbox", () => {
  it("renders an accessible checkbox, unchecked by default (no tick)", () => {
    const { container } = render(Checkbox, {
      props: { label: "Zeile auswählen" },
    });
    const box = screen.getByRole("checkbox") as HTMLInputElement;
    expect(box.checked).toBe(false);
    // The surrogate tick (lucide Check <svg>) is absent when unchecked.
    expect(container.querySelector("svg")).toBeNull();
  });

  it("checked=true reflects on the input and shows the tick", () => {
    const { container } = render(Checkbox, {
      props: { checked: true, label: "x" },
    });
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(
      true,
    );
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("click toggles the input and fires onchange", async () => {
    const onchange = vi.fn();
    render(Checkbox, { props: { checked: false, label: "x", onchange } });
    const box = screen.getByRole("checkbox") as HTMLInputElement;
    await fireEvent.click(box);
    expect(box.checked).toBe(true);
    expect(onchange).toHaveBeenCalledTimes(1);
  });

  it("disabled blocks the toggle and suppresses onchange", async () => {
    const onchange = vi.fn();
    render(Checkbox, {
      props: { checked: false, disabled: true, label: "x", onchange },
    });
    const box = screen.getByRole("checkbox") as HTMLInputElement;
    expect(box.disabled).toBe(true);
    await fireEvent.click(box);
    expect(box.checked).toBe(false);
    expect(onchange).not.toHaveBeenCalled();
  });

  it("read-only shows its state, refuses the toggle and stays focusable", async () => {
    const onchange = vi.fn();
    const onCheckedChange = vi.fn();
    render(Checkbox, {
      props: { checked: true, readonly: true, label: "x", onchange, onCheckedChange },
    });
    const box = screen.getByRole("checkbox") as HTMLInputElement;
    expect(box.getAttribute("aria-readonly")).toBe("true");
    // The native attribute does nothing on a checkbox and must not pretend to.
    expect(box.hasAttribute("readonly")).toBe(false);
    expect(box.disabled).toBe(false);
    await fireEvent.click(box);
    expect(box.checked).toBe(true);
    expect(onchange).not.toHaveBeenCalled();
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it("read-only and unticked does not stop the form, though it is required", () => {
    render(Checkbox, { props: { checked: false, readonly: true, required: true, label: "x" } });
    expect((screen.getByRole("checkbox") as HTMLInputElement).checkValidity()).toBe(true);
    cleanup();
    render(Checkbox, { props: { checked: false, required: true, label: "x" } });
    expect((screen.getByRole("checkbox") as HTMLInputElement).checkValidity()).toBe(false);
  });

  it("read-only is submitted, and refuses where an ancestor stops the click", () => {
    const form = document.body.appendChild(document.createElement("form"));
    const target = form.appendChild(document.createElement("div"));
    target.addEventListener("click", (e) => e.stopPropagation());
    render(Checkbox, {
      target,
      props: { checked: true, readonly: true, name: "news", value: "yes", label: "x" },
    });
    const box = screen.getByRole("checkbox") as HTMLInputElement;
    box.click();
    expect(box.checked).toBe(true);
    expect(new FormData(form).get("news")).toBe("yes");
    form.remove();
  });

  it("forwards data-testid to the underlying input", () => {
    render(Checkbox, {
      props: { label: "x", "data-testid": "member-row-select" },
    });
    expect(screen.getByTestId("member-row-select").tagName).toBe("INPUT");
  });

  it("carries the `label` as the wrapper aria-label for icon-only selection", () => {
    const { container } = render(Checkbox, {
      props: { label: "Anna Fixture auswählen" },
    });
    expect(container.querySelector("label")?.getAttribute("aria-label")).toBe(
      "Anna Fixture auswählen",
    );
  });

  it("checked and unchecked differ in forced colours too", () => {
    // Round 1: both painted Canvas with a Canvas tick. The box opts out of
    // the forcing and names the system pair for each state.
    const { container, unmount } = render(Checkbox, { props: { label: "x", checked: true } });
    const on = container.querySelector('[data-slot="checkbox-box"]')!.className;
    expect(on).toContain("forced-colors:forced-color-adjust-none");
    expect(on).toContain("forced-colors:bg-[Highlight]");
    expect(container.querySelector("svg")!.getAttribute("class")).toContain(
      "forced-colors:text-[HighlightText]",
    );
    unmount();
    const off = render(Checkbox, { props: { label: "x", checked: false } });
    const offBox = off.container.querySelector('[data-slot="checkbox-box"]')!.className;
    expect(offBox).toContain("forced-colors:border-[CanvasText]");
    expect(offBox).toContain("forced-colors:bg-[Canvas]");
  });

  it("indeterminate: native mixed state and a dash while unchecked; checked wins", async () => {
    const { container, rerender } = render(Checkbox, {
      props: { indeterminate: true, label: "Alle offenen" },
    });
    const input = screen.getByRole("checkbox") as HTMLInputElement;
    expect(input.indeterminate).toBe(true);
    const box = container.querySelector('[data-slot="checkbox-box"]')!;
    expect(box.getAttribute("data-state")).toBe("indeterminate");
    expect(container.querySelector("svg")).not.toBeNull();
    await rerender({ indeterminate: true, checked: true, label: "Alle offenen" });
    expect(input.indeterminate).toBe(false);
    expect(box.getAttribute("data-state")).toBe("checked");
  });
});
