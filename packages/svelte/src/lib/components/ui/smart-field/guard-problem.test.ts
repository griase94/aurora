/**
 * The submit guard stops a form for its native controls too. Each one says why
 * in the field around it, and is described by that sentence.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { smartSubmitGuard } from "./submit-guard.js";
import GuardProblem from "./GuardProblem.test.svelte";

const announce = vi.hoisted(() => vi.fn());
vi.mock("../../../a11y/announce", () => ({ announce }));
afterEach(() => {
  cleanup();
  announce.mockClear();
});

const EMPTY = "We still need this.";

/** The sentences that describe a control, as a screen reader joins them. */
const described = (el: Element) =>
  (el.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
    .join(" ");

async function stopped(props: { serverError?: string } = {}) {
  const { container } = render(GuardProblem, { props });
  const form = container.querySelector("form")!;
  smartSubmitGuard(form);
  await fireEvent.submit(form);
  return { container, form };
}

describe("a native control the submit guard stops", () => {
  it("says it in its Field, instead of the description, and marks the control", async () => {
    await stopped();
    const street = screen.getByRole("textbox", { name: "Street" });
    expect(described(street)).toBe(EMPTY);
    expect(street.getAttribute("aria-invalid")).toBe("true");
    await fireEvent.input(street, { target: { value: "Main St 1" } });
    expect(described(street)).toBe("As on the letterbox");
    expect(street.getAttribute("aria-invalid")).toBeNull();
  });

  it("a CheckboxRow of its own says it under its label, until it is checked", async () => {
    await stopped();
    const agree = screen.getByRole("checkbox", { name: "I agree" });
    expect(described(agree)).toBe(EMPTY);
    expect(agree.getAttribute("aria-invalid")).toBe("true");
    await fireEvent.click(agree);
    expect(described(agree)).toBe("");
    expect(agree.getAttribute("aria-invalid")).toBeNull();
  });

  it("a CheckboxRow in a Field leaves the sentence to the Field: once, not twice", async () => {
    const { container } = await stopped();
    const read = screen.getByRole("checkbox", { name: /I have read it/ });
    const field = read.closest('[data-slot="field"]')!;
    expect(field.textContent!.split(EMPTY)).toHaveLength(2);
    expect(field.querySelector('[data-slot="checkbox-row-error"]')).toBeNull();
    expect(described(read)).toContain(EMPTY);
    expect(container.querySelectorAll('[data-slot="checkbox-row-error"]')).toHaveLength(1);
  });

  it("a RadioGroup of its own says it in its own words, until an answer is chosen", async () => {
    await stopped();
    const group = screen.getByRole("radiogroup", { name: "Paid by" });
    expect(described(group)).toBe("Choose one option.");
    expect(group.getAttribute("aria-invalid")).toBe("true");
    await fireEvent.click(screen.getByRole("radio", { name: "Cash" }));
    expect(described(group)).toBe("");
  });

  it("the guard speaks the first sentence once, and none of them stands in a live region", async () => {
    const { container } = await stopped();
    expect(announce).toHaveBeenCalledExactlyOnceWith(EMPTY, expect.anything());
    expect(container.querySelectorAll('[data-slot="field-problem"]')).toHaveLength(2);
    for (const region of container.querySelectorAll("[aria-live]"))
      expect(region.textContent!.trim()).toBe("");
  });

  it("the sentence stands in the room the form keeps, it does not add to it", async () => {
    // `data-line` is what the form's rhythm reads.
    const { form } = await stopped();
    const field = screen
      .getByRole("checkbox", { name: /I have read it/ })
      .closest('[data-slot="field"]')!;
    expect(field.getAttribute("data-line")).toBe("text");
    form.reset();
    await tick();
    expect(field.getAttribute("data-line")).toBe("empty");
  });

  it("the caller's own error goes first, and stands alone", async () => {
    await stopped({ serverError: "Unknown street" });
    const street = screen.getByRole("textbox", { name: "Street" });
    expect(described(street)).toBe("Unknown street");
    expect(street.closest('[data-slot="field"]')!.querySelector('[data-slot="field-problem"]')).toBeNull();
  });

  it("goes with a form reset, and with a submit that finds the control filled in", async () => {
    const { form } = await stopped();
    const street = screen.getByRole("textbox", { name: "Street" }) as HTMLInputElement;
    const agree = screen.getByRole("checkbox", { name: "I agree" });
    form.reset();
    await tick();
    expect(described(street)).toBe("As on the letterbox");
    expect(described(agree)).toBe("");

    await fireEvent.submit(form);
    expect(described(street)).toBe(EMPTY);
    // As an app does that fills the form from a profile: no input event.
    street.value = "Main St 1";
    await fireEvent.submit(form);
    expect(described(street)).toBe("As on the letterbox");
    expect(described(agree)).toBe(EMPTY);
  });

  it("a radio that is refused by its own check still stops the form", async () => {
    const { container } = await stopped();
    const [first, second] = screen.getAllByRole("radio") as HTMLInputElement[];
    await fireEvent.click(second!);
    second!.setCustomValidity("Not today");
    first!.setCustomValidity("");
    await fireEvent.submit(container.querySelector("form")!);
    expect(described(screen.getByRole("radiogroup", { name: "Paid by" }))).toBe("Not today");
  });
});
