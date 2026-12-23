/**
 * The submit guard stops a form for its native controls too. Each one says why
 * in the field around it, and is described by that sentence.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { smartSubmitGuard } from "./submit-guard.js";
import GuardProblem from "./GuardProblem.test.svelte";

vi.mock("../../../a11y/announce", () => ({ announce: () => {} }));
afterEach(() => cleanup());

const EMPTY = "Fill this in.";
const UNTICKED = "Tick this box to go on.";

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
    expect(described(agree)).toBe(UNTICKED);
    expect(agree.getAttribute("aria-invalid")).toBe("true");
    await fireEvent.click(agree);
    expect(described(agree)).toBe("");
    expect(agree.getAttribute("aria-invalid")).toBeNull();
  });

  it("a CheckboxRow in a Field leaves the sentence to the Field: once, not twice", async () => {
    const { container } = await stopped();
    const read = screen.getByRole("checkbox", { name: /I have read it/ });
    const field = read.closest('[data-slot="field"]')!;
    expect(field.textContent!.split(UNTICKED)).toHaveLength(2);
    expect(field.querySelector('[data-slot="checkbox-row-error"]')).toBeNull();
    expect(described(read)).toContain(UNTICKED);
    expect(container.querySelectorAll('[data-slot="checkbox-row-error"]')).toHaveLength(1);
  });

  it("a RadioGroup of its own says it in its own words, until an answer is chosen", async () => {
    await stopped();
    const group = screen.getByRole("radiogroup", { name: "Paid by" });
    expect(described(group)).toBe("Choose one option");
    expect(group.getAttribute("aria-invalid")).toBe("true");
    await fireEvent.click(screen.getByRole("radio", { name: "Cash" }));
    expect(described(group)).toBe("");
  });

  it("stands outside the live regions: the guard speaks it", async () => {
    const { container } = await stopped();
    for (const region of container.querySelectorAll("[aria-live]"))
      expect(region.textContent!.trim()).toBe("");
  });

  it("the caller's own error goes first", async () => {
    await stopped({ serverError: "Unknown street" });
    expect(described(screen.getByRole("textbox", { name: "Street" }))).toBe("Unknown street");
  });
});
