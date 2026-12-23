/**
 * FormFooter: gaps that say where they are. A press leads to the first one,
 * whatever kind of field it is, and every gap shows its sentence.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import Demo from "./FormFooterGaps.demo.svelte";
import Harness from "./FormFooter.test.svelte";

vi.mock("../../a11y/announce", () => ({ announce: () => {} }));
afterEach(() => cleanup());

const REQUIRED = "We still need this.";

describe("FormFooter with targets", () => {
  it("names the gaps and leads a press to a smart field", async () => {
    const { container } = render(Demo);
    expect(screen.getByTestId("form-footer-missing").textContent).toContain(
      "Amount, Purpose, Paid on, IBAN, Receipts",
    );
    await fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(document.activeElement).toBe(container.querySelector('input[id$="-amount"]'));
  });

  it("shows what is open under every field, native ones too, and in one list", async () => {
    const { container } = render(Demo);
    await fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await tick();
    const purpose = container.querySelector('input[id$="-purpose"]')!;
    expect(purpose.closest('[data-slot="field"]')!.textContent).toContain(REQUIRED);
    expect(screen.getByRole("checkbox").getAttribute("aria-invalid")).toBe("true");
    const rows = [...container.querySelectorAll('[data-slot="error-summary-link"]')];
    expect(rows.map((row) => row.textContent!.split(":")[0])).toEqual([
      "Amount",
      "Purpose",
      "Paid on",
      "IBAN",
      "I have the receipts",
    ]);
    // Each row leads to its field.
    for (const row of rows)
      expect(document.getElementById(row.getAttribute("href")!.slice(1))).not.toBeNull();
  });

  it("takes a selector, and passes focus on to the first control of a group", async () => {
    render(Harness, {
      props: { missing: [{ label: "Betrag", target: '[data-testid="gap-group"]' }] },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    expect(document.activeElement).toBe(screen.getByTestId("gap-in-group"));
  });

  it("falls back to the marked field where the target is not on the page", async () => {
    render(Harness, { props: { missing: [{ label: "Betrag", target: "nowhere" }] } });
    await fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    expect(document.activeElement).toBe(screen.getByTestId("gap-field"));
  });
});
