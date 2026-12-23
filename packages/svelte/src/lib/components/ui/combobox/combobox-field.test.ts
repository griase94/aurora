/** The Combobox inside a Field: the wiring every other field control gets. */
import { cleanup, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it } from "vitest";
import Harness from "./ComboboxField.test.svelte";

afterEach(() => cleanup());

const trigger = (c: HTMLElement) =>
  c.querySelector<HTMLButtonElement>('[data-slot="combobox-trigger"]')!;

describe("Combobox in a Field", () => {
  it("the label names the trigger; the error and the name arrive", () => {
    const { container } = render(Harness, {
      props: { root: { name: "kind", error: "Pick a kind." } },
    });
    const button = trigger(container);
    expect(container.querySelector("label")!.htmlFor).toBe(button.id);
    // The name is the label plus the pick, never the label alone.
    expect(button.getAttribute("aria-labelledby")).toMatch(
      new RegExp(`^${button.id} `),
    );
    expect(button.getAttribute("aria-invalid")).toBe("true");
    const described = (button.getAttribute("aria-describedby") ?? "")
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent ?? "");
    expect(described.join(" ")).toContain("Pick a kind.");
    expect(
      container.querySelector<HTMLInputElement>('input[name="kind"]')!.value,
    ).toBe("a");
  });

  it("a disabled Field disables the trigger and what it submits", () => {
    const { container } = render(Harness, {
      props: { root: { name: "kind", disabled: true } },
    });
    expect(trigger(container).disabled).toBe(true);
    expect(
      container.querySelector<HTMLInputElement>('input[name="kind"]')!.disabled,
    ).toBe(true);
  });
});
