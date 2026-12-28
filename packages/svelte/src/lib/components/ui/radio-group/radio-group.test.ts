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
import ResetHarness from "./RadioGroupResetHarness.test.svelte";
import ItemsHarness from "./RadioGroupItemsHarness.test.svelte";

afterEach(() => cleanup());

const radio = (name: string) => screen.getByRole("radio", { name }) as HTMLInputElement;

/** The control writes in a timer, after the browser's own reset. */
async function reset(form: HTMLFormElement) {
  form.reset();
  await new Promise((r) => setTimeout(r));
  flushSync();
}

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
    expect(radio("Monthly").validationMessage).toBe("Choose one option.");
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

  it("a Field left at the default labelable still names the group by aria-labelledby", () => {
    render(Harness, { props: { inField: true, labelable: true } });
    const group = screen.getByRole("radiogroup", { name: "Plan" });
    expect(group.getAttribute("aria-labelledby")).toBeTruthy();
    expect(document.querySelector('label[data-slot="field-label"]')).toBeNull();
  });

  it("form reset brings the radios back to the initial value, even when it is already there", async () => {
    const form = document.body.appendChild(document.createElement("form"));
    const items = [
      { value: "a", label: "A" },
      { value: "b", label: "B" },
    ];
    render(RadioGroup, { props: { label: "L", items, value: "a" }, target: form });
    await reset(form);
    expect(radio("A").checked).toBe(true);
    await fireEvent.click(radio("B"));
    await reset(form);
    expect(radio("A").checked).toBe(true);
    expect(radio("B").checked).toBe(false);
    form.remove();
  });

  it("the required message sits on the first enabled radio only, after a reorder too", async () => {
    const a = { value: "a", label: "A", disabled: true };
    const b = { value: "b", label: "B" };
    const c = { value: "c", label: "C" };
    const custom = (n: string) => radio(n).validity.customError;
    const { rerender } = render(RadioGroup, { props: { label: "L", required: true, items: [a, b, c] } });
    flushSync();
    expect(custom("A")).toBe(false);
    expect(radio("B").validationMessage).toBe("Choose one option.");
    expect(custom("C")).toBe(false);
    await rerender({ items: [c, b, a] });
    flushSync();
    expect(radio("C").validationMessage).toBe("Choose one option.");
    expect(custom("B")).toBe(false);
  });

  it("a form with an ErrorSummary hears the error from the summary alone", () => {
    const form = document.body.appendChild(document.createElement("form"));
    form.innerHTML = '<div data-slot="error-summary-live"></div>';
    const target = form.appendChild(document.createElement("div"));
    render(RadioGroup, { target, props: { label: "L", items: [{ value: "a", label: "A" }], error: "Pick one" } });
    const live = form.querySelector('[data-slot="radio-group-error-live"]')!;
    expect(live.textContent).toContain("Pick one");
    expect(live.getAttribute("aria-live")).toBe("off");
    form.remove();
  });

  it("read-only and unanswered does not stop the form", () => {
    render(RadioGroup, { props: { label: "L", items: [{ value: "a", label: "A" }], required: true, readonly: true } });
    for (const r of screen.getAllByRole("radio") as HTMLInputElement[]) expect(r.checkValidity()).toBe(true);
    expect(screen.getByRole("radiogroup").getAttribute("aria-required")).toBe("true");
  });

  it("an error that comes later lands in a live region that was already there", async () => {
    const items = [{ value: "a", label: "A" }];
    const { container, rerender } = render(RadioGroup, { props: { label: "L", items } });
    const live = container.querySelector('[data-slot="radio-group-error-live"]')!;
    expect(live.getAttribute("aria-live")).toBe("polite");
    expect(live.textContent!.trim()).toBe("");
    await rerender({ label: "L", items, error: "Pick one" });
    expect(container.contains(live)).toBe(true);
    expect(live.textContent).toContain("Pick one");
  });

  it("an alert icon stands before the error, hidden from the name", () => {
    const items = [{ value: "a", label: "A" }];
    const { container } = render(RadioGroup, { props: { label: "L", items, error: "Pick one" } });
    const line = container.querySelector('[data-slot="radio-group-error"]')!;
    expect(line.firstElementChild!.tagName).toBe("svg");
    expect(line.firstElementChild!.getAttribute("aria-hidden")).toBe("true");
    expect(line.textContent!.trim()).toBe("Pick one");
  });

  it("the error is described on the group only, not again on each radio", () => {
    const items = [{ value: "a", label: "A", description: "First" }];
    render(RadioGroup, { props: { label: "L", items, error: "Pick one" } });
    expect(screen.getByRole("radiogroup", { description: "Pick one" })).toBeTruthy();
    expect(radio("A").getAttribute("aria-describedby")!.split(" ")).toHaveLength(1);
  });

  it("a caller that writes in its own reset listener keeps its value, and the radios show it", async () => {
    const { container } = render(ResetHarness);
    await reset(container.querySelector("form")!);
    expect(radio("B").checked).toBe(true);
    expect(radio("A").checked).toBe(false);
  });

  it("the required message moves when an item is disabled in place", () => {
    const { component } = render(ItemsHarness);
    flushSync();
    expect(radio("A").validity.customError).toBe(true);
    component.disableFirst();
    flushSync();
    expect(radio("A").validity.customError).toBe(false);
    expect(radio("B").validationMessage).toBe("Choose one option.");
  });
});
