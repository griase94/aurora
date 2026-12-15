/**
 * RadioGroup: native radios in a fieldset with role radiogroup, the value
 * contract (C-VALUE-2), item descriptions and disabled reasons, the required
 * message, read-only and joining a Field as a group control.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { RadioGroup } from "./index.js";
import Harness from "./RadioGroupHarness.test.svelte";

afterEach(() => cleanup());

const radio = (name: string) => screen.getByRole("radio", { name }) as HTMLInputElement;

describe("RadioGroup", () => {
  it("renders a named radiogroup of native radios sharing one name", () => {
    render(Harness);
    const group = screen.getByRole("radiogroup", { name: "Plan" });
    const radios = screen.getAllByRole("radio") as HTMLInputElement[];
    expect(group.tagName).toBe("FIELDSET");
    expect(new Set(radios.map((r) => r.name))).toEqual(new Set(["plan"]));
  });

  it("writes, reads back and fires once on a pick", async () => {
    const onValueChange = vi.fn();
    render(Harness, { props: { onValueChange } });
    await fireEvent.click(radio("Yearly"));
    expect(radio("Yearly").checked).toBe(true);
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("yearly");
  });

  it("a function binding that refuses leaves nothing checked and fires nothing", async () => {
    const onValueChange = vi.fn();
    render(Harness, { props: { refuse: true, onValueChange } });
    await fireEvent.click(radio("Yearly"));
    expect(radio("Yearly").checked).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("links item descriptions and disabled reasons to their radio", () => {
    render(Harness);
    expect(radio("Monthly").getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByRole("radio", { description: "Billed on the first." })).toBe(radio("Monthly"));
    expect(radio("Lifetime").disabled).toBe(true);
    expect(screen.getByRole("radio", { description: "Not offered this year" })).toBe(radio("Lifetime"));
  });

  it("says the required message until a pick, then clears it", async () => {
    render(Harness);
    flushSync();
    expect(radio("Monthly").validationMessage).toBe("Choose one option");
    await fireEvent.click(radio("Yearly"));
    expect(radio("Monthly").validationMessage).toBe("");
  });

  it("read-only keeps the answer and blocks a new pick", async () => {
    const items = [
      { value: "a", label: "A" },
      { value: "b", label: "B" },
    ];
    render(RadioGroup, { props: { label: "L", items, value: "a", readonly: true } });
    expect(screen.getByRole("radiogroup").getAttribute("aria-readonly")).toBe("true");
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    radio("B").dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
  });

  it("joins a Field as a group: named by aria-labelledby, required on the group", () => {
    render(Harness, { props: { inField: true } });
    const group = screen.getByRole("radiogroup", { name: "Plan" });
    expect(group.getAttribute("aria-labelledby")).toBeTruthy();
    expect(group.getAttribute("aria-required")).toBe("true");
    expect(screen.getByRole("radiogroup", { description: "You can change it later." })).toBe(group);
    expect(new Set((screen.getAllByRole("radio") as HTMLInputElement[]).map((r) => r.required))).toEqual(
      new Set([true]),
    );
  });

  it("puts cards and wide items on data attributes", () => {
    const items = [
      { value: "a", label: "A" },
      { value: "other", label: "Other" },
    ];
    const { container } = render(RadioGroup, {
      props: { label: "L", items, layout: "cards", getWide: (i: { value: string }) => i.value === "other" },
    });
    expect(container.querySelector('[data-slot="radio-group"]')!.getAttribute("data-layout")).toBe("cards");
    expect(container.querySelectorAll("[data-wide]")).toHaveLength(1);
  });
});
