/**
 * TogglePill is a deprecated wrapper (FilterChips absorbs it) that stays
 * until the next major version so the transaction FilterBar compiles untouched. This pins the
 * promise that makes "untouched" true: the old props still render the chip
 * FilterChips draws, with its state, its refusal and its testid.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import TogglePill from "./TogglePill.svelte";

afterEach(() => cleanup());

describe("TogglePill (deprecated wrapper)", () => {
  it("renders FilterChips' toggle chip with the old props", async () => {
    const onToggle = vi.fn();
    render(TogglePill, {
      props: { label: "Offen", pressed: false, onToggle, "data-testid": "pill-offen" },
    });
    const chip = screen.getByTestId("pill-offen");
    expect(chip.getAttribute("data-slot")).toBe("filter-chip-toggle");
    expect(chip.getAttribute("aria-pressed")).toBe("false");
    await fireEvent.click(chip);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("a long label is cut inside the chip, and the button is described by nothing extra", () => {
    const label = "Aufwandsentschädigungsanträge";
    render(TogglePill, { props: { label, pressed: false, count: 1234, onToggle: vi.fn() } });
    const chip = screen.getByRole("button", { name: new RegExp(label) });
    expect(chip.hasAttribute("title")).toBe(false);
    expect(chip.classList).toContain("max-w-full");
    expect(screen.getByText(label).classList).toContain("truncate");
  });

  it("a disabled pill stays reachable, refuses, and shows a lock announced once", async () => {
    const onToggle = vi.fn();
    render(TogglePill, { props: { label: "Festgeschrieben", pressed: true, disabled: true, onToggle } });
    const chip = screen.getByRole("button", { name: /Festgeschrieben/ });
    expect(chip.getAttribute("aria-disabled")).toBe("true");
    expect(chip.hasAttribute("disabled")).toBe(false);
    // The lock glyph is the visible cue; aria-disabled is the one spoken cue.
    expect(chip.querySelector("svg")).toBeTruthy();
    expect(chip.textContent).not.toContain("gesperrt");
    await fireEvent.click(chip);
    expect(onToggle).not.toHaveBeenCalled();
  });
});
