/**
 * CheckboxRow — the checkbox that owns its row: visible label, row as click
 * target, bindable value, the name from the label alone, the touch height.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { CheckboxRow } from "./index.js";

afterEach(() => cleanup());

describe("CheckboxRow", () => {
  it("shows the label as visible text", () => {
    render(CheckboxRow, { props: { label: "Weekly digest" } });
    expect(screen.getByText("Weekly digest")).toBeTruthy();
  });

  it("renders a children snippet in place of label", () => {
    const children = createRawSnippet(() => ({ render: () => "<em>Rich</em>" }));
    render(CheckboxRow, { props: { children } });
    expect(screen.getByRole("checkbox", { name: "Rich" })).toBeTruthy();
  });

  it("clicking the label text, the description and the row padding toggles", async () => {
    const onCheckedChange = vi.fn();
    const { container } = render(CheckboxRow, {
      props: { label: "Weekly digest", description: "Mondays", onCheckedChange },
    });
    const input = screen.getByRole("checkbox") as HTMLInputElement;
    await fireEvent.click(screen.getByText("Weekly digest"));
    expect(input.checked).toBe(true);
    await fireEvent.click(screen.getByText("Mondays"));
    expect(input.checked).toBe(false);
    await fireEvent.click(container.querySelector('[data-slot="checkbox"]')!);
    expect(input.checked).toBe(true);
    expect(onCheckedChange).toHaveBeenNthCalledWith(1, true);
    expect(onCheckedChange).toHaveBeenNthCalledWith(2, false);
    expect(onCheckedChange).toHaveBeenNthCalledWith(3, true);
  });

  it("writes checked back to the caller through bind:checked", async () => {
    let checked = false;
    render(CheckboxRow, {
      props: {
        label: "x",
        get checked() {
          return checked;
        },
        set checked(v: boolean) {
          checked = v;
        },
      },
    });
    await fireEvent.click(screen.getByText("x"));
    expect(checked).toBe(true);
  });

  it("disabled blocks the toggle", async () => {
    const onCheckedChange = vi.fn();
    render(CheckboxRow, { props: { label: "x", disabled: true, onCheckedChange } });
    const input = screen.getByRole("checkbox") as HTMLInputElement;
    await fireEvent.click(screen.getByText("x"));
    expect(input.checked).toBe(false);
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it("names the box by the label alone and describes it by the description", () => {
    render(CheckboxRow, { props: { label: "Weekly digest", description: "Mondays" } });
    const input = screen.getByRole("checkbox", { name: "Weekly digest" });
    expect(input.getAttribute("aria-describedby")).toBe(
      screen.getByText("Mondays").id,
    );
  });

  it("forwards name, value, required and indeterminate to the input", () => {
    render(CheckboxRow, {
      props: { label: "x", name: "news", value: "yes", required: true, indeterminate: true },
    });
    const input = screen.getByRole("checkbox") as HTMLInputElement;
    expect(input.name).toBe("news");
    expect(input.value).toBe("yes");
    expect(input.required).toBe(true);
    expect(input.indeterminate).toBe(true);
  });

  it("touchHeight: coarse (default) holds the control height only under a coarse pointer", () => {
    const { container } = render(CheckboxRow, { props: { label: "x" } });
    const root = container.querySelector('[data-slot="checkbox-row"]')!;
    expect(root.getAttribute("data-touch-height")).toBe("coarse");
    const cls = container.querySelector('[data-slot="checkbox"]')!.className;
    expect(cls).toContain("pointer-coarse:min-h-control-md");
    expect(cls).not.toMatch(/(^|\s)min-h-control-md/);
  });

  it("touchHeight: always holds the control height on every pointer", () => {
    const { container } = render(CheckboxRow, {
      props: { label: "x", touchHeight: "always" },
    });
    const root = container.querySelector('[data-slot="checkbox-row"]')!;
    expect(root.getAttribute("data-touch-height")).toBe("always");
    expect(container.querySelector('[data-slot="checkbox"]')!.className).toMatch(
      /(^|\s)min-h-control-md/,
    );
  });

  it("id, data-testid, form and aria attributes reach the native input", () => {
    render(CheckboxRow, {
      props: { label: "x", id: "digest", "data-testid": "digest-box", form: "f1" } as never,
    });
    const input = screen.getByRole("checkbox") as HTMLInputElement;
    expect(input.id).toBe("digest");
    expect(input.getAttribute("data-testid")).toBe("digest-box");
    expect(input.getAttribute("form")).toBe("f1");
    expect(input.getAttribute("data-slot")).toBe("checkbox-row-input");
  });

  it("an external label points at the input through its id", () => {
    const { container } = render(CheckboxRow, { props: { id: "digest", label: "x" } });
    const label = document.createElement("label");
    label.htmlFor = "digest";
    label.textContent = "Outside";
    container.appendChild(label);
    expect(container.querySelector("#digest")).toBe(screen.getByRole("checkbox"));
    expect((label as HTMLLabelElement).control).toBe(screen.getByRole("checkbox"));
  });

  it("merges the consumer's aria-describedby and aria-labelledby with the row's own ids", () => {
    render(CheckboxRow, {
      props: {
        label: "Weekly digest",
        description: "Mondays",
        "aria-describedby": "extra-hint",
        "aria-labelledby": "extra-name",
      },
    });
    const input = screen.getByRole("checkbox");
    const labelId = screen.getByText("Weekly digest").id;
    const descId = screen.getByText("Mondays").id;
    expect(input.getAttribute("aria-labelledby")).toBe(`${labelId} extra-name`);
    expect(input.getAttribute("aria-describedby")).toBe(`${descId} extra-hint`);
  });

  it("ref is the native input", async () => {
    let ref: HTMLInputElement | null = null;
    render(CheckboxRow, {
      props: {
        label: "x",
        get ref() {
          return ref;
        },
        set ref(v: HTMLInputElement | null) {
          ref = v;
        },
      },
    });
    await Promise.resolve();
    expect(ref).toBe(screen.getByRole("checkbox"));
    ref!.focus();
    expect(document.activeElement).toBe(ref);
  });

  it("class styles the frame, not the input", () => {
    const { container } = render(CheckboxRow, { props: { label: "x", class: "mt-4" } });
    expect(container.querySelector('[data-slot="checkbox-row"]')!.className).toContain("mt-4");
    expect(screen.getByRole("checkbox").className).not.toContain("mt-4");
  });

  it("a disabled row keeps its label in the disabled ink", () => {
    const { container } = render(CheckboxRow, { props: { label: "Managed", disabled: true } });
    // The ink follows the checkbox, so a row that its Field disables has it too.
    expect(container.querySelector('[data-slot="checkbox"]')!.hasAttribute("data-disabled")).toBe(true);
    expect(screen.getByText("Managed").className).toContain("group-data-disabled/checkbox:text-ink-500");
  });

  it("the row's label classes win deterministically over the checkbox's own", () => {
    const { container } = render(CheckboxRow, { props: { label: "x", description: "y" } });
    const cls = container.querySelector('[data-slot="checkbox"]')!.className;
    expect(cls).not.toContain("inline-grid");
    expect(cls).toContain("gap-3");
    expect(cls).not.toContain("gap-2");
    expect(cls).toContain("items-start");
  });

  it("keeps an aria-invalid the consumer passes", () => {
    render(CheckboxRow, {
      props: { label: "Terms", "aria-invalid": "true" } as never,
    });
    expect(screen.getByRole("checkbox").getAttribute("aria-invalid")).toBe(
      "true",
    );
  });
});
